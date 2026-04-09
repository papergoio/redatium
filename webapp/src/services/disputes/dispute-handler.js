/**
 * DisputeHandler -- Event-Driven Dispute Auto-Handler (Webapp)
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

import config from '../../config/env';

// =========================================================
// Minimal browser-compatible EventEmitter
// =========================================================

class EventEmitter {
  constructor() {
    this._listeners = {};
  }
  on(event, fn) {
    (this._listeners[event] || (this._listeners[event] = [])).push(fn);
    return this;
  }
  off(event, fn) {
    const list = this._listeners[event];
    if (list) this._listeners[event] = list.filter(f => f !== fn);
    return this;
  }
  emit(event, ...args) {
    for (const fn of (this._listeners[event] || [])) {
      try { fn(...args); } catch (e) { console.error('[DisputeHandler][EventEmitter]', e); }
    }
  }
  removeAllListeners(event) {
    if (event) delete this._listeners[event];
    else this._listeners = {};
    return this;
  }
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
};

// =========================================================
// DisputeHandler
// =========================================================

export class DisputeHandler extends EventEmitter {
  /**
   * @param {import('../chain/chain-adapter').ChainAdapter} chainAdapter
   * @param {import('../channel/channel-store').channelStore} channelStore
   * @param {import('@microsoft/signalr').HubConnection} signalrConnection
   */
  constructor(chainAdapter, channelStore, signalrConnection) {
    super();
    this.chainAdapter = chainAdapter;
    this.channelStore = channelStore;
    this.signalr = signalrConnection;

    /** @type {Map<string, { stateHistory: Array, config: object }>} */
    this.watchedChannels = new Map();

    /** @type {Map<string, { turnNum: number, expiry: number }>} */
    this.activeChallenges = new Map();

    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this.expiryTimers = new Map();

    this.pollInterval = null;
    this.reconnectTimer = null;
    this.running = false;
    this.signalrConnected = false;
    this.lastBlockNumber = 0;
    this._reconnectAttempt = 0;

    // Bound handlers for cleanup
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
   * @param {string} channelId
   * @param {Array<{state: object, signature: string}>} stateHistory - mutable reference
   * @param {object} channelConfig - { buyer, seller, channelNonce, totalPrice, totalChunks }
   */
  configure(channelId, stateHistory, channelConfig) {
    this.watchedChannels.set(channelId, { stateHistory, config: channelConfig });
    console.log('[DisputeHandler] Configured channel:', channelId);
  }

  /**
   * Add a channel to the watch list.
   * @param {string} channelId
   */
  watchChannel(channelId) {
    if (!this.watchedChannels.has(channelId)) {
      this.watchedChannels.set(channelId, { stateHistory: [], config: null });
    }
    // Join the SignalR group for this channel
    if (this.signalrConnected) {
      this.signalr.invoke('JoinChannel', channelId).catch(err =>
        console.warn('[DisputeHandler] Failed to join channel group:', err)
      );
    }
    console.log('[DisputeHandler] Watching channel:', channelId);
  }

  /**
   * Remove a channel from the watch list.
   * @param {string} channelId
   */
  unwatchChannel(channelId) {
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
  async start() {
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
  stop() {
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

  /** @private */
  _setupSignalRListeners() {
    this.signalr.on('ChallengeRaised', this._boundOnChallengeRaised);
    this.signalr.on('ChallengeResponded', this._boundOnChallengeResponded);
    this.signalr.on('ChannelFinalized', this._boundOnChannelFinalized);

    this.signalr.onclose(this._boundOnClose);
    this.signalr.onreconnected(this._boundOnReconnected);
  }

  /** @private */
  _removeSignalRListeners() {
    this.signalr.off('ChallengeRaised', this._boundOnChallengeRaised);
    this.signalr.off('ChallengeResponded', this._boundOnChallengeResponded);
    this.signalr.off('ChannelFinalized', this._boundOnChannelFinalized);
  }

  /** @private */
  async _connectSignalR() {
    try {
      // Only start if not already connected
      if (this.signalr.state === 'Disconnected') {
        await this.signalr.start();
      }
      this.signalrConnected = true;
      this._reconnectAttempt = 0;
      console.log('[DisputeHandler] SignalR connected');

      // Join all watched channel groups
      for (const channelId of this.watchedChannels.keys()) {
        await this.signalr.invoke('JoinChannel', channelId).catch(err =>
          console.warn('[DisputeHandler] JoinChannel failed:', err)
        );
      }
    } catch (err) {
      console.warn('[DisputeHandler] SignalR connection failed, falling back to polling:', err.message);
      this.signalrConnected = false;
      this._startPolling();
      this._scheduleReconnect();
    }
  }

  // =========================================================
  // SignalR Event Handlers
  // =========================================================

  /** @private */
  async _onChallengeRaised({ channelId, turnNum, expiry }) {
    if (!this.watchedChannels.has(channelId)) return;

    turnNum = Number(turnNum);
    expiry = Number(expiry);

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

  /** @private */
  _onChallengeResponded({ channelId, turnNum }) {
    if (!this.watchedChannels.has(channelId)) return;

    turnNum = Number(turnNum);
    console.log('[DisputeHandler] ChallengeResponded:', { channelId, turnNum });

    this.activeChallenges.delete(channelId);
    this._clearExpiryTimer(channelId);
    this.emit('challengeResponded', { channelId, turnNum });
  }

  /** @private */
  async _onChannelFinalized({ channelId, sellerBalance, buyerBalance }) {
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
    } catch (err) {
      console.warn('[DisputeHandler] Withdraw after finalization failed:', err.message);
      this.emit('withdrawFailed', { channelId, error: err.message });
    }
  }

  // =========================================================
  // SignalR Disconnect / Reconnect
  // =========================================================

  /** @private */
  _onSignalRClose() {
    if (!this.running) return;

    console.log('[DisputeHandler] SignalR disconnected, switching to polling fallback');
    this.signalrConnected = false;
    this._startPolling();
    this._scheduleReconnect();
  }

  /** @private */
  async _onSignalRReconnected() {
    console.log('[DisputeHandler] SignalR reconnected');
    this.signalrConnected = true;
    this._reconnectAttempt = 0;
    this._stopPolling();
    this._clearReconnectTimer();

    // Re-join all channel groups
    for (const channelId of this.watchedChannels.keys()) {
      await this.signalr.invoke('JoinChannel', channelId).catch(err =>
        console.warn('[DisputeHandler] Re-join failed:', err)
      );
    }

    // Catch up missed events
    await this._catchUpMissedEvents();
  }

  // =========================================================
  // Reconnection with Exponential Backoff + Jitter
  // =========================================================

  /** @private */
  _getReconnectDelay() {
    const baseDelay = Math.min(
      INITIAL_RECONNECT_DELAY * Math.pow(2, this._reconnectAttempt),
      MAX_RECONNECT_DELAY,
    );
    const jitter = Math.random() * baseDelay * 0.3; // up to 30% jitter
    this._reconnectAttempt++;
    return baseDelay + jitter;
  }

  /** @private */
  _scheduleReconnect() {
    if (!this.running || this.signalrConnected) return;
    this._clearReconnectTimer();

    const delay = this._getReconnectDelay();
    console.log(`[DisputeHandler] Scheduling reconnect in ${Math.round(delay)}ms (attempt ${this._reconnectAttempt})`);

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
      } catch (err) {
        console.warn('[DisputeHandler] Reconnect failed:', err.message);
        this._scheduleReconnect();
      }
    }, delay);
  }

  /** @private */
  _clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  // =========================================================
  // Catch-Up Missed Events
  // =========================================================

  /** @private */
  async _catchUpMissedEvents() {
    if (this.lastBlockNumber === 0) return;

    const baseUrl = config.API_BASE_URL;
    for (const channelId of this.watchedChannels.keys()) {
      try {
        const resp = await fetch(
          `${baseUrl}/channels/${channelId}/events?since=${this.lastBlockNumber}`,
        );
        if (!resp.ok) continue;

        const events = await resp.json();
        for (const evt of events) {
          this.lastBlockNumber = Math.max(this.lastBlockNumber, evt.blockNumber || 0);

          if (evt.eventType === 'ChallengeRaised') {
            await this._onChallengeRaised({
              channelId: evt.channelId,
              turnNum: evt.turnNum,
              expiry: evt.expiry,
            });
          } else if (evt.eventType === 'ChallengeResponded') {
            this._onChallengeResponded({
              channelId: evt.channelId,
              turnNum: evt.turnNum,
            });
          } else if (evt.eventType === 'ChannelFinalized') {
            await this._onChannelFinalized({
              channelId: evt.channelId,
              sellerBalance: evt.sellerBalance,
              buyerBalance: evt.buyerBalance,
            });
          }
        }
      } catch (err) {
        console.warn('[DisputeHandler] Catch-up failed for', channelId, ':', err.message);
      }
    }
  }

  // =========================================================
  // Polling Fallback
  // =========================================================

  /** @private */
  _startPolling() {
    if (this.pollInterval) return;

    console.log('[DisputeHandler] Starting polling fallback');
    this.pollInterval = setInterval(() => {
      this._pollForChallenges().catch(err =>
        console.error('[DisputeHandler] Poll error:', err)
      );
    }, POLL_INTERVAL);

    // Immediate first poll
    this._pollForChallenges().catch(err =>
      console.error('[DisputeHandler] Initial poll error:', err)
    );
  }

  /** @private */
  _stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
      console.log('[DisputeHandler] Stopped polling fallback');
    }
  }

  /** @private */
  async _pollForChallenges() {
    if (!this.running) return;

    for (const channelId of this.watchedChannels.keys()) {
      try {
        // Check for active challenges
        const challenge = await this.chainAdapter.getChallenge(channelId);
        if (challenge && challenge.expiry > 0) {
          // Only handle if we have not already processed this challenge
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
      } catch (err) {
        console.warn('[DisputeHandler] Poll error for', channelId, ':', err.message);
      }
    }
  }

  // =========================================================
  // Offline Recovery
  // =========================================================

  /**
   * Recover from missed events for a channel (called on startup/reconnect).
   * @param {string} channelId
   */
  async recoverFromOffline(channelId) {
    try {
      const channel = await this.chainAdapter.getChannel(channelId);
      if (!channel) return;

      // Already finalized -- just withdraw
      if (channel.finalized) {
        console.log('[DisputeHandler] Channel already finalized, withdrawing:', channelId);
        try {
          const txHash = await this.chainAdapter.withdraw(channelId);
          this.emit('withdrawSuccess', { channelId, txHash });
        } catch (err) {
          this.emit('withdrawFailed', { channelId, error: err.message });
        }
        return;
      }

      // Check for active challenge
      const challenge = await this.chainAdapter.getChallenge(channelId);
      if (!challenge) return; // No active challenge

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

        // Set expiry timer if challenge is still active
        if (this.activeChallenges.has(channelId)) {
          this._setExpiryTimer(channelId, challenge.expiry);
        }
      } else {
        // Challenge window expired -- auto-finalize and withdraw
        console.log('[DisputeHandler] Challenge expired during offline, finalizing:', channelId);
        try {
          const txHash = await this.chainAdapter.finalizeAndWithdraw(channelId);
          this.emit('disputeResolved', { channelId, txHash });
        } catch (err) {
          console.warn('[DisputeHandler] FinalizeAndWithdraw failed during recovery:', err.message);
          this.emit('finalizeFailed', { channelId, error: err.message });
        }
      }
    } catch (err) {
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
   * @private
   * @param {string} channelId
   * @param {number} challengeTurnNum
   */
  async _attemptResponse(channelId, challengeTurnNum) {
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
        console.log('[DisputeHandler] Attempting refute for', channelId, 'with turnNum:', refutationState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, strategy: 'refute' });

        const txHash = await this.chainAdapter.refute(refutationState);
        console.log('[DisputeHandler] Refute succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'refute', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err) {
        console.warn('[DisputeHandler] Refute failed:', err.message);
        this.emit('autoResponseFailed', { channelId, strategy: 'refute', error: err.message });
      }
    }

    // 2. Try respondWithMove
    const responseState = this._findResponseState(stateHistory, challengeTurnNum);
    if (responseState) {
      try {
        const challengeState = stateHistory.find(s => s.state.turnNum === challengeTurnNum);
        console.log('[DisputeHandler] Attempting respondWithMove for', channelId, 'with turnNum:', responseState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, strategy: 'respondWithMove' });

        const txHash = await this.chainAdapter.respondWithMove(
          challengeState?.state,
          responseState,
        );
        console.log('[DisputeHandler] RespondWithMove succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'respondWithMove', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err) {
        console.warn('[DisputeHandler] RespondWithMove failed:', err.message);
        this.emit('autoResponseFailed', { channelId, strategy: 'respondWithMove', error: err.message });
      }
    }

    // 3. Try conclude
    const conclusionProof = this._findConclusionProof(stateHistory);
    if (conclusionProof) {
      try {
        console.log('[DisputeHandler] Attempting conclude for', channelId);
        this.emit('autoResponseAttempt', { channelId, strategy: 'conclude' });

        const txHash = await this.chainAdapter.conclude(conclusionProof);
        console.log('[DisputeHandler] Conclude succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'conclude', txHash });
        this.activeChallenges.delete(channelId);
        this._clearExpiryTimer(channelId);
        return;
      } catch (err) {
        console.warn('[DisputeHandler] Conclude failed:', err.message);
        this.emit('autoResponseFailed', { channelId, strategy: 'conclude', error: err.message });
      }
    }

    // 4. No auto-response available -- let timeout expire
    console.log('[DisputeHandler] No auto-response available for', channelId, ', waiting for timeout');
    this.emit('autoResponseAttempt', { channelId, strategy: 'letTimeout' });
  }

  // =========================================================
  // Expiry Timer Management
  // =========================================================

  /** @private */
  _setExpiryTimer(channelId, expiry) {
    this._clearExpiryTimer(channelId);

    const now = Math.floor(Date.now() / 1000);
    const msUntilExpiry = (expiry - now) * 1000 + EXPIRY_GRACE_MS;

    if (msUntilExpiry <= 0) {
      // Already expired
      this._onChallengeExpired(channelId);
      return;
    }

    const timer = setTimeout(() => {
      this.expiryTimers.delete(channelId);
      this._onChallengeExpired(channelId);
    }, msUntilExpiry);

    this.expiryTimers.set(channelId, timer);
    console.log(`[DisputeHandler] Expiry timer set for ${channelId} in ${Math.round(msUntilExpiry / 1000)}s`);
  }

  /** @private */
  _clearExpiryTimer(channelId) {
    const timer = this.expiryTimers.get(channelId);
    if (timer) {
      clearTimeout(timer);
      this.expiryTimers.delete(channelId);
    }
  }

  /** @private */
  async _onChallengeExpired(channelId) {
    console.log('[DisputeHandler] Challenge expired for:', channelId);
    this.activeChallenges.delete(channelId);
    this.emit('challengeExpired', { channelId });

    // Auto-finalize and withdraw in a single transaction
    try {
      const txHash = await this.chainAdapter.finalizeAndWithdraw(channelId);
      console.log('[DisputeHandler] FinalizeAndWithdraw after expiry:', txHash);
      this.emit('disputeResolved', { channelId, txHash });
    } catch (err) {
      console.warn('[DisputeHandler] FinalizeAndWithdraw after expiry failed:', err.message);
      this.emit('finalizeFailed', { channelId, error: err.message });
    }
  }

  // =========================================================
  // State Search Helpers
  // =========================================================

  /**
   * Find a state signed by the challenger with a higher turnNum (for refute).
   * @private
   * @param {Array} history
   * @param {number} challengeTurnNum
   * @returns {object|null} { state, signature }
   */
  _findRefutationState(history, challengeTurnNum) {
    for (let i = history.length - 1; i >= 0; i--) {
      const signedState = history[i];
      if (
        signedState.signature && signedState.signature.length > 0 &&
        signedState.state.turnNum > challengeTurnNum
      ) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find the next valid state after the challenge (for respondWithMove).
   * @private
   * @param {Array} history
   * @param {number} challengeTurnNum
   * @returns {object|null} { state, signature }
   */
  _findResponseState(history, challengeTurnNum) {
    const expectedTurnNum = challengeTurnNum + 1;
    for (const signedState of history) {
      if (
        signedState.signature && signedState.signature.length > 0 &&
        signedState.state.turnNum === expectedTurnNum
      ) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find two consecutive CONCLUDE states (for conclude).
   * @private
   * @param {Array} history
   * @returns {Array|null} [signedState1, signedState2]
   */
  _findConclusionProof(history) {
    for (let i = history.length - 1; i >= 1; i--) {
      const state1 = history[i - 1];
      const state2 = history[i];

      if (
        state1.signature && state1.signature.length > 0 &&
        state2.signature && state2.signature.length > 0 &&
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
