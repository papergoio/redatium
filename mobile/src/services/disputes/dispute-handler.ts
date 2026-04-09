/**
 * DisputeHandler -- Event-Driven Dispute Auto-Handler (Mobile / TypeScript)
 *
 * Replaces the old polling-based ChainWatcher with a hybrid approach:
 *   1. Primary: SignalR push events from TransferHub (/hubs/transfer)
 *   2. Fallback: Chain polling every 15s when SignalR is disconnected
 *
 * Responsibilities:
 *   - Subscribe to ChallengeRaised, ChallengeResponded, ChannelFinalized via SignalR
 *   - Auto-respond to challenges: refute -> respondWithMove -> conclude -> let timeout
 *   - Offline recovery on startup/reconnect for missed events
 *   - Exponential backoff with jitter for SignalR reconnection
 */

import { EventEmitter } from 'events';
import { REACT_APP_API_BASE_URL } from '@env';
import type { HubConnection } from '@microsoft/signalr';
import type { ChainAdapter, SignedState, ChannelState } from '../chain/chain-adapter';

// =========================================================
// Types
// =========================================================

interface WatchedChannel {
  stateHistory: SignedState[];
  config: ChannelConfig | null;
}

interface ChannelConfig {
  buyer: string;
  seller: string;
  channelNonce: number;
  totalPrice: string;
  totalChunks: number;
}

interface ActiveChallenge {
  turnNum: number;
  expiry: number;
}

interface ChallengeRaisedEvent {
  channelId: string;
  turnNum: number | string;
  expiry: number | string;
}

interface ChallengeRespondedEvent {
  channelId: string;
  turnNum: number | string;
}

interface ChannelFinalizedEvent {
  channelId: string;
  sellerBalance: string;
  buyerBalance: string;
}

interface ChainEvent {
  eventType: string;
  channelId: string;
  turnNum?: number;
  expiry?: number;
  sellerBalance?: string;
  buyerBalance?: string;
  blockNumber?: number;
}

interface ChannelStoreInterface {
  save(channelId: string, data: any): Promise<void>;
  load(channelId: string): Promise<any | null>;
  delete(channelId: string): Promise<void>;
  listAll(): Promise<any[]>;
}

// =========================================================
// Configuration
// =========================================================

/** Polling interval when SignalR is disconnected (ms) */
const POLL_INTERVAL = 15_000;

/** Reconnect backoff parameters */
const INITIAL_RECONNECT_DELAY = 1_000;
const MAX_RECONNECT_DELAY = 30_000;

/** Extra ms to wait after challenge expiry before triggering withdraw */
const EXPIRY_GRACE_MS = 5_000;

/** State types matching the contract enum */
const StateType = {
  PRE_FUND_SETUP: 0,
  POST_FUND_SETUP: 1,
  GAME: 2,
  CONCLUDE: 3,
} as const;

// =========================================================
// DisputeHandler
// =========================================================

export class DisputeHandler extends EventEmitter {
  private chainAdapter: ChainAdapter;
  private channelStore: ChannelStoreInterface;
  private signalr: HubConnection;

  private watchedChannels: Map<string, WatchedChannel> = new Map();
  private activeChallenges: Map<string, ActiveChallenge> = new Map();
  private expiryTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private signalrConnected = false;
  private lastBlockNumber = 0;
  private _reconnectAttempt = 0;

  // Bound handlers for cleanup
  private _boundOnChallengeRaised: (data: ChallengeRaisedEvent) => void;
  private _boundOnChallengeResponded: (data: ChallengeRespondedEvent) => void;
  private _boundOnChannelFinalized: (data: ChannelFinalizedEvent) => void;
  private _boundOnClose: () => void;
  private _boundOnReconnected: () => void;

  constructor(
    chainAdapter: ChainAdapter,
    channelStore: ChannelStoreInterface,
    signalrConnection: HubConnection,
  ) {
    super();
    this.chainAdapter = chainAdapter;
    this.channelStore = channelStore;
    this.signalr = signalrConnection;

    this._boundOnChallengeRaised = (data) => this._onChallengeRaised(data);
    this._boundOnChallengeResponded = (data) => this._onChallengeResponded(data);
    this._boundOnChannelFinalized = (data) => this._onChannelFinalized(data);
    this._boundOnClose = () => this._onSignalRClose();
    this._boundOnReconnected = () => this._onSignalRReconnected();
  }

  // =========================================================
  // Configuration
  // =========================================================

  /**
   * Configure a channel with its state history and config.
   */
  configure(
    channelId: string,
    stateHistory: SignedState[],
    channelConfig: ChannelConfig,
  ): void {
    this.watchedChannels.set(channelId, { stateHistory, config: channelConfig });
    console.log('[DisputeHandler] Configured channel:', channelId);
  }

  /**
   * Add a channel to the watch list.
   */
  watchChannel(channelId: string): void {
    if (!this.watchedChannels.has(channelId)) {
      this.watchedChannels.set(channelId, { stateHistory: [], config: null });
    }
    if (this.signalrConnected) {
      this.signalr.invoke('JoinChannel', channelId).catch((err) =>
        console.warn('[DisputeHandler] Failed to join channel group:', err),
      );
    }
    console.log('[DisputeHandler] Watching channel:', channelId);
  }

  /**
   * Remove a channel from the watch list.
   */
  unwatchChannel(channelId: string): void {
    this.watchedChannels.delete(channelId);
    this.activeChallenges.delete(channelId);

    const timer = this.expiryTimers.get(channelId);
    if (timer) {
      clearTimeout(timer);
      this.expiryTimers.delete(channelId);
    }

    if (this.signalrConnected) {
      this.signalr.invoke('LeaveChannel', channelId).catch(() => {});
    }
    console.log('[DisputeHandler] Unwatched channel:', channelId);
  }

  // =========================================================
  // Lifecycle
  // =========================================================

  /**
   * Start the dispute handler. Connects SignalR, sets up listeners,
   * and performs offline recovery for all watched channels.
   */
  async start(): Promise<void> {
    if (this.running) {
      console.log('[DisputeHandler] Already running');
      return;
    }
    this.running = true;

    this._setupSignalRListeners();
    await this._connectSignalR();

    // Recover any channels that may have missed events while offline
    for (const channelId of this.watchedChannels.keys()) {
      await this.recoverFromOffline(channelId);
    }

    console.log('[DisputeHandler] Started');
  }

  /**
   * Stop the dispute handler. Removes listeners, stops polling, clears timers.
   */
  stop(): void {
    this.running = false;
    this._removeSignalRListeners();
    this._stopPolling();
    this._clearReconnectTimer();

    for (const timer of this.expiryTimers.values()) {
      clearTimeout(timer);
    }
    this.expiryTimers.clear();

    console.log('[DisputeHandler] Stopped');
  }

  // =========================================================
  // SignalR Setup
  // =========================================================

  private _setupSignalRListeners(): void {
    this.signalr.on('ChallengeRaised', this._boundOnChallengeRaised);
    this.signalr.on('ChallengeResponded', this._boundOnChallengeResponded);
    this.signalr.on('ChannelFinalized', this._boundOnChannelFinalized);

    this.signalr.onclose(this._boundOnClose);
    this.signalr.onreconnected(this._boundOnReconnected);
  }

  private _removeSignalRListeners(): void {
    this.signalr.off('ChallengeRaised', this._boundOnChallengeRaised);
    this.signalr.off('ChallengeResponded', this._boundOnChallengeResponded);
    this.signalr.off('ChannelFinalized', this._boundOnChannelFinalized);
  }

  private async _connectSignalR(): Promise<void> {
    try {
      if ((this.signalr as any).state === 'Disconnected') {
        await this.signalr.start();
      }
      this.signalrConnected = true;
      this._reconnectAttempt = 0;
      console.log('[DisputeHandler] SignalR connected');

      // Join all watched channel groups
      for (const channelId of this.watchedChannels.keys()) {
        await this.signalr.invoke('JoinChannel', channelId).catch((err) =>
          console.warn('[DisputeHandler] JoinChannel failed:', err),
        );
      }
    } catch (err: any) {
      console.warn(
        '[DisputeHandler] SignalR connection failed, falling back to polling:',
        err.message,
      );
      this.signalrConnected = false;
      this._startPolling();
      this._scheduleReconnect();
    }
  }

  // =========================================================
  // SignalR Event Handlers
  // =========================================================

  private async _onChallengeRaised(data: ChallengeRaisedEvent): Promise<void> {
    const { channelId } = data;
    if (!this.watchedChannels.has(channelId)) return;

    const turnNum = Number(data.turnNum);
    const expiry = Number(data.expiry);

    console.log('[DisputeHandler] ChallengeRaised:', { channelId, turnNum, expiry });

    this.activeChallenges.set(channelId, { turnNum, expiry });
    this.emit('challengeDetected', { channelId, turnNum, expiry });

    // Auto-respond
    await this._attemptResponse(channelId, turnNum);

    // Set expiry timer for withdraw if still active
    if (this.activeChallenges.has(channelId)) {
      this._setExpiryTimer(channelId, expiry);
    }
  }

  private _onChallengeResponded(data: ChallengeRespondedEvent): void {
    const { channelId } = data;
    if (!this.watchedChannels.has(channelId)) return;

    const turnNum = Number(data.turnNum);
    console.log('[DisputeHandler] ChallengeResponded:', { channelId, turnNum });

    this.activeChallenges.delete(channelId);
    this._clearExpiryTimer(channelId);
    this.emit('challengeResponded', { channelId, turnNum });
  }

  private async _onChannelFinalized(data: ChannelFinalizedEvent): Promise<void> {
    const { channelId, sellerBalance, buyerBalance } = data;
    if (!this.watchedChannels.has(channelId)) return;

    console.log('[DisputeHandler] ChannelFinalized:', { channelId, sellerBalance, buyerBalance });

    this.activeChallenges.delete(channelId);
    this._clearExpiryTimer(channelId);
    this.emit('channelFinalized', { channelId, sellerBalance, buyerBalance });

    // Auto-withdraw
    try {
      const txHash = await this.chainAdapter.withdraw(channelId);
      console.log('[DisputeHandler] Withdraw after finalization:', txHash);
      this.emit('withdrawSuccess', { channelId, txHash });
    } catch (err: any) {
      console.warn('[DisputeHandler] Withdraw after finalization failed:', err.message);
      this.emit('withdrawFailed', { channelId, error: err.message });
    }
  }

  // =========================================================
  // SignalR Disconnect / Reconnect
  // =========================================================

  private _onSignalRClose(): void {
    if (!this.running) return;

    console.log('[DisputeHandler] SignalR disconnected, switching to polling fallback');
    this.signalrConnected = false;
    this._startPolling();
    this._scheduleReconnect();
  }

  private async _onSignalRReconnected(): Promise<void> {
    console.log('[DisputeHandler] SignalR reconnected');
    this.signalrConnected = true;
    this._reconnectAttempt = 0;
    this._stopPolling();
    this._clearReconnectTimer();

    // Re-join all channel groups
    for (const channelId of this.watchedChannels.keys()) {
      await this.signalr.invoke('JoinChannel', channelId).catch((err) =>
        console.warn('[DisputeHandler] Re-join failed:', err),
      );
    }

    // Catch up missed events
    await this._catchUpMissedEvents();
  }

  // =========================================================
  // Reconnection with Exponential Backoff + Jitter
  // =========================================================

  private _getReconnectDelay(): number {
    const baseDelay = Math.min(
      INITIAL_RECONNECT_DELAY * Math.pow(2, this._reconnectAttempt),
      MAX_RECONNECT_DELAY,
    );
    const jitter = Math.random() * baseDelay * 0.3; // up to 30% jitter
    this._reconnectAttempt++;
    return baseDelay + jitter;
  }

  private _scheduleReconnect(): void {
    if (!this.running || this.signalrConnected) return;
    this._clearReconnectTimer();

    const delay = this._getReconnectDelay();
    console.log(
      `[DisputeHandler] Scheduling reconnect in ${Math.round(delay)}ms (attempt ${this._reconnectAttempt})`,
    );

    this.reconnectTimer = setTimeout(async () => {
      if (!this.running || this.signalrConnected) return;

      try {
        await this.signalr.start();
        this.signalrConnected = true;
        this._reconnectAttempt = 0;
        this._stopPolling();
        console.log('[DisputeHandler] Reconnected to SignalR');

        // Re-join channel groups
        for (const channelId of this.watchedChannels.keys()) {
          await this.signalr.invoke('JoinChannel', channelId).catch(() => {});
        }

        await this._catchUpMissedEvents();
      } catch (err: any) {
        console.warn('[DisputeHandler] Reconnect failed:', err.message);
        this._scheduleReconnect();
      }
    }, delay);
  }

  private _clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  // =========================================================
  // Catch-Up Missed Events
  // =========================================================

  private async _catchUpMissedEvents(): Promise<void> {
    if (this.lastBlockNumber === 0) return;

    const baseUrl = REACT_APP_API_BASE_URL;
    for (const channelId of this.watchedChannels.keys()) {
      try {
        const resp = await fetch(
          `${baseUrl}/channels/${channelId}/events?since=${this.lastBlockNumber}`,
        );
        if (!resp.ok) continue;

        const events: ChainEvent[] = await resp.json();
        for (const evt of events) {
          this.lastBlockNumber = Math.max(this.lastBlockNumber, evt.blockNumber || 0);

          if (evt.eventType === 'ChallengeRaised') {
            await this._onChallengeRaised({
              channelId: evt.channelId,
              turnNum: evt.turnNum!,
              expiry: evt.expiry!,
            });
          } else if (evt.eventType === 'ChallengeResponded') {
            this._onChallengeResponded({
              channelId: evt.channelId,
              turnNum: evt.turnNum!,
            });
          } else if (evt.eventType === 'ChannelFinalized') {
            await this._onChannelFinalized({
              channelId: evt.channelId,
              sellerBalance: evt.sellerBalance!,
              buyerBalance: evt.buyerBalance!,
            });
          }
        }
      } catch (err: any) {
        console.warn('[DisputeHandler] Catch-up failed for', channelId, ':', err.message);
      }
    }
  }

  // =========================================================
  // Polling Fallback
  // =========================================================

  private _startPolling(): void {
    if (this.pollInterval) return;

    console.log('[DisputeHandler] Starting polling fallback');
    this.pollInterval = setInterval(() => {
      this._pollForChallenges().catch((err) =>
        console.error('[DisputeHandler] Poll error:', err),
      );
    }, POLL_INTERVAL);

    // Immediate first poll
    this._pollForChallenges().catch((err) =>
      console.error('[DisputeHandler] Initial poll error:', err),
    );
  }

  private _stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
      console.log('[DisputeHandler] Stopped polling fallback');
    }
  }

  private async _pollForChallenges(): Promise<void> {
    if (!this.running) return;

    for (const channelId of this.watchedChannels.keys()) {
      try {
        // Check for active challenges
        const challenge = await this.chainAdapter.getChallenge(channelId);
        if (challenge && challenge.expiry > 0) {
          const existing = this.activeChallenges.get(channelId);
          if (!existing || existing.turnNum !== challenge.turnNum) {
            await this._onChallengeRaised({
              channelId,
              turnNum: challenge.turnNum,
              expiry: challenge.expiry,
            });
          }
        }

        // Check for finalized channels
        const channel = await this.chainAdapter.getChannel(channelId);
        if (channel && channel.finalized) {
          await this._onChannelFinalized({
            channelId,
            sellerBalance: channel.sellerBalance.toString(),
            buyerBalance: channel.buyerBalance.toString(),
          });
        }
      } catch (err: any) {
        console.warn('[DisputeHandler] Poll error for', channelId, ':', err.message);
      }
    }
  }

  // =========================================================
  // Offline Recovery
  // =========================================================

  /**
   * Recover from missed events for a channel (called on startup/reconnect).
   */
  async recoverFromOffline(channelId: string): Promise<void> {
    try {
      const channel = await this.chainAdapter.getChannel(channelId);
      if (!channel) return;

      // Already finalized -- just withdraw
      if (channel.finalized) {
        console.log('[DisputeHandler] Channel already finalized, withdrawing:', channelId);
        try {
          const txHash = await this.chainAdapter.withdraw(channelId);
          this.emit('withdrawSuccess', { channelId, txHash });
        } catch (err: any) {
          this.emit('withdrawFailed', { channelId, error: err.message });
        }
        return;
      }

      // Check for active challenge
      const challenge = await this.chainAdapter.getChallenge(channelId);
      if (!challenge) return;

      const now = Math.floor(Date.now() / 1000);

      if (challenge.expiry > now) {
        // Challenge window still open -- attempt response
        console.log('[DisputeHandler] Recovering active challenge for:', channelId);
        this.activeChallenges.set(channelId, {
          turnNum: challenge.turnNum,
          expiry: challenge.expiry,
        });
        this.emit('challengeDetected', {
          channelId,
          turnNum: challenge.turnNum,
          expiry: challenge.expiry,
        });

        await this._attemptResponse(channelId, challenge.turnNum);

        if (this.activeChallenges.has(channelId)) {
          this._setExpiryTimer(channelId, challenge.expiry);
        }
      } else {
        // Challenge window expired -- auto-finalize and withdraw
        console.log('[DisputeHandler] Challenge expired during offline, finalizing:', channelId);
        try {
          const txHash = await this.chainAdapter.finalizeAndWithdraw(channelId);
          this.emit('disputeResolved', { channelId, txHash });
        } catch (err: any) {
          console.warn('[DisputeHandler] FinalizeAndWithdraw failed during recovery:', err.message);
          this.emit('finalizeFailed', { channelId, error: err.message });
        }
      }
    } catch (err: any) {
      console.error('[DisputeHandler] Recovery failed for', channelId, ':', err.message);
      this.emit('error', { type: 'recovery', channelId, error: err.message });
    }
  }

  // =========================================================
  // Auto-Response Logic
  // =========================================================

  /**
   * Attempt to respond to a challenge in priority order:
   *   1. Refute (cheapest)
   *   2. RespondWithMove
   *   3. Conclude
   *   4. Let timeout expire, then withdraw
   */
  private async _attemptResponse(
    channelId: string,
    challengeTurnNum: number,
  ): Promise<void> {
    const watched = this.watchedChannels.get(channelId);
    if (!watched) return;

    const { stateHistory } = watched;
    if (!stateHistory || stateHistory.length === 0) {
      console.warn('[DisputeHandler] No state history for channel:', channelId);
      this.emit('autoResponseAttempt', { channelId, strategy: 'letTimeout' });
      return;
    }

    // 1. Try refute
    const refutationState = this._findRefutationState(stateHistory, challengeTurnNum);
    if (refutationState) {
      try {
        console.log(
          '[DisputeHandler] Attempting refute for',
          channelId,
          'with turnNum:',
          refutationState.state.turnNum,
        );
        this.emit('autoResponseAttempt', { channelId, strategy: 'refute' });

        const txHash = await this.chainAdapter.refute(refutationState);
        console.log('[DisputeHandler] Refute succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'refute', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err: any) {
        console.warn('[DisputeHandler] Refute failed:', err.message);
        this.emit('autoResponseFailed', { channelId, strategy: 'refute', error: err.message });
      }
    }

    // 2. Try respondWithMove
    const responseState = this._findResponseState(stateHistory, challengeTurnNum);
    if (responseState) {
      try {
        const challengeState = stateHistory.find(
          (s) => s.state.turnNum === challengeTurnNum,
        );
        console.log(
          '[DisputeHandler] Attempting respondWithMove for',
          channelId,
          'with turnNum:',
          responseState.state.turnNum,
        );
        this.emit('autoResponseAttempt', { channelId, strategy: 'respondWithMove' });

        const txHash = await this.chainAdapter.respondWithMove(
          challengeState?.state as ChannelState,
          responseState,
        );
        console.log('[DisputeHandler] RespondWithMove succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'respondWithMove', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err: any) {
        console.warn('[DisputeHandler] RespondWithMove failed:', err.message);
        this.emit('autoResponseFailed', {
          channelId,
          strategy: 'respondWithMove',
          error: err.message,
        });
      }
    }

    // 3. Try conclude
    const conclusionProof = this._findConclusionProof(stateHistory);
    if (conclusionProof) {
      try {
        console.log('[DisputeHandler] Attempting conclude for', channelId);
        this.emit('autoResponseAttempt', { channelId, strategy: 'conclude' });

        const txHash = await this.chainAdapter.conclude(
          conclusionProof as [SignedState, SignedState],
        );
        console.log('[DisputeHandler] Conclude succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'conclude', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err: any) {
        console.warn('[DisputeHandler] Conclude failed:', err.message);
        this.emit('autoResponseFailed', {
          channelId,
          strategy: 'conclude',
          error: err.message,
        });
      }
    }

    // 4. No auto-response available -- let timeout expire
    console.log(
      '[DisputeHandler] No auto-response available for',
      channelId,
      ', waiting for timeout',
    );
    this.emit('autoResponseAttempt', { channelId, strategy: 'letTimeout' });
  }

  // =========================================================
  // Expiry Timer Management
  // =========================================================

  private _setExpiryTimer(channelId: string, expiry: number): void {
    this._clearExpiryTimer(channelId);

    const now = Math.floor(Date.now() / 1000);
    const msUntilExpiry = (expiry - now) * 1000 + EXPIRY_GRACE_MS;

    if (msUntilExpiry <= 0) {
      this._onChallengeExpired(channelId);
      return;
    }

    const timer = setTimeout(() => {
      this.expiryTimers.delete(channelId);
      this._onChallengeExpired(channelId);
    }, msUntilExpiry);

    this.expiryTimers.set(channelId, timer);
    console.log(
      `[DisputeHandler] Expiry timer set for ${channelId} in ${Math.round(msUntilExpiry / 1000)}s`,
    );
  }

  private _clearExpiryTimer(channelId: string): void {
    const timer = this.expiryTimers.get(channelId);
    if (timer) {
      clearTimeout(timer);
      this.expiryTimers.delete(channelId);
    }
  }

  private async _onChallengeExpired(channelId: string): Promise<void> {
    console.log('[DisputeHandler] Challenge expired for:', channelId);
    this.activeChallenges.delete(channelId);
    this.emit('challengeExpired', { channelId });

    // Auto-finalize and withdraw in a single transaction
    try {
      const txHash = await this.chainAdapter.finalizeAndWithdraw(channelId);
      console.log('[DisputeHandler] FinalizeAndWithdraw after expiry:', txHash);
      this.emit('disputeResolved', { channelId, txHash });
    } catch (err: any) {
      console.warn('[DisputeHandler] FinalizeAndWithdraw after expiry failed:', err.message);
      this.emit('finalizeFailed', { channelId, error: err.message });
    }
  }

  // =========================================================
  // State Search Helpers
  // =========================================================

  /**
   * Find a state signed by the challenger with a higher turnNum (for refute).
   */
  private _findRefutationState(
    history: SignedState[],
    challengeTurnNum: number,
  ): SignedState | null {
    for (let i = history.length - 1; i >= 0; i--) {
      const signedState = history[i];
      if (
        signedState.signature &&
        signedState.signature.length > 0 &&
        signedState.state.turnNum > challengeTurnNum
      ) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find the next valid state after the challenge (for respondWithMove).
   */
  private _findResponseState(
    history: SignedState[],
    challengeTurnNum: number,
  ): SignedState | null {
    const expectedTurnNum = challengeTurnNum + 1;
    for (const signedState of history) {
      if (
        signedState.signature &&
        signedState.signature.length > 0 &&
        signedState.state.turnNum === expectedTurnNum
      ) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find two consecutive CONCLUDE states (for conclude).
   */
  private _findConclusionProof(
    history: SignedState[],
  ): [SignedState, SignedState] | null {
    for (let i = history.length - 1; i >= 1; i--) {
      const state1 = history[i - 1];
      const state2 = history[i];

      if (
        state1.signature &&
        state1.signature.length > 0 &&
        state2.signature &&
        state2.signature.length > 0 &&
        state1.state.stateType === StateType.CONCLUDE &&
        state2.state.stateType === StateType.CONCLUDE &&
        state2.state.turnNum === state1.state.turnNum + 1
      ) {
        return [state1, state2];
      }
    }
    return null;
  }
}

export default DisputeHandler;
