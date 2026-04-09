/**
 * ChainWatcher — Dispute Auto-Handler
 *
 * Monitors the DataTransferAdjudicator contract via polling for dispute-related
 * events and automatically responds to challenges. Replaces the backend's
 * ProcessExpiredChallengesAsync() with client-side dispute handling.
 *
 * Responsibilities:
 *   1. Poll blockchain for contract events (ChallengePlayed, ChallengeRefuted, etc.)
 *   2. Auto-respond to challenges: refute -> respondWithMove -> conclude -> let timeout
 *   3. Detect counterparty inactivity and trigger forceMove
 *   4. Monitor active challenges and trigger withdraw after expiry
 */

import { ethers } from 'ethers';
import { EventEmitter } from 'events';
import { ALCHEMY_API_KEY } from '@env';
import { STATE_CHANNEL_ADDRESS } from '../config/contracts';
import stateChannelEngine, {
  StateChannelEngine,
  ChannelState,
  SignedState,
  StateType,
} from './StateChannelEngine';

// =========================================================
// CONFIGURATION
// =========================================================

/** Blockchain polling interval in milliseconds */
const CHAIN_POLL_INTERVAL = 15_000;

/** Max time to wait for a chunk delivery before triggering forceMove (ms) */
const CHUNK_DELIVERY_TIMEOUT = 60_000;

/** Max time to wait for a payment acknowledgement before triggering forceMove (ms) */
const PAYMENT_ACK_TIMEOUT = 30_000;

/** Buffer before challenge expiry to trigger timeout+withdraw (ms) */
const EXPIRY_BUFFER = 30_000;

// =========================================================
// CONTRACT ABI (events + view functions only)
// =========================================================

const WATCHER_ABI = [
  'event ChallengePlayed(bytes32 indexed channelId, uint256 turnNum, uint256 endTime)',
  'event ChallengeRefuted(bytes32 indexed channelId, uint256 refutationTurnNum)',
  'event ChallengeResponded(bytes32 indexed channelId, uint256 responseTurnNum)',
  'event ChannelConcluded(bytes32 indexed channelId, uint256 buyerPayout, uint256 sellerPayout)',
  'event FundsWithdrawn(bytes32 indexed channelId, address indexed participant, uint256 amount)',
  'function challenges(bytes32) external view returns (tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) endState, uint256 endTime, bool exists)',
  'function concluded(bytes32) external view returns (bool)',
  'function hasWithdrawn(bytes32, address) external view returns (bool)',
];

// =========================================================
// TYPES
// =========================================================

export type ChainWatcherEvent =
  | 'challengeDetected'
  | 'challengeRefuted'
  | 'challengeResponded'
  | 'channelConcluded'
  | 'fundsWithdrawn'
  | 'autoResponseAttempt'
  | 'autoResponseSuccess'
  | 'autoResponseFailed'
  | 'inactivityDetected'
  | 'forceMoveTriggered'
  | 'timeoutTriggered'
  | 'withdrawTriggered'
  | 'error';

interface ActiveChallenge {
  channelId: string;
  turnNum: number;
  endTime: number;  // unix seconds
  responded: boolean;
}

interface InactivityTimer {
  channelId: string;
  type: 'chunkDelivery' | 'paymentAck';
  startedAt: number;  // Date.now()
  timeout: number;    // ms
  timer: ReturnType<typeof setTimeout>;
}

// =========================================================
// CHAIN WATCHER CLASS
// =========================================================

export class ChainWatcher extends EventEmitter {
  private provider: ethers.providers.JsonRpcProvider;
  private contract: ethers.Contract;
  private engine: StateChannelEngine;

  /** Block number from which to start polling (advances after each poll) */
  private lastPolledBlock: number = 0;

  /** Main polling interval handle */
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  /** Challenge expiry check interval handle */
  private expiryInterval: ReturnType<typeof setInterval> | null = null;

  /** Active challenges being tracked, keyed by channelId */
  private activeChallenges: Map<string, ActiveChallenge> = new Map();

  /** Inactivity timers, keyed by `${channelId}:${type}` */
  private inactivityTimers: Map<string, InactivityTimer> = new Map();

  /** Channel IDs we are watching */
  private watchedChannels: Set<string> = new Set();

  /** Whether the watcher is currently running */
  private running: boolean = false;

  constructor(engine?: StateChannelEngine) {
    super();
    this.provider = new ethers.providers.JsonRpcProvider(
      `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
    );
    this.contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, WATCHER_ABI, this.provider);
    this.engine = engine || stateChannelEngine;
  }

  // =========================================================
  // LIFECYCLE
  // =========================================================

  /**
   * Start watching the blockchain for events.
   * Automatically watches the engine's current channel if initialized.
   */
  async start(): Promise<void> {
    if (this.running) {
      console.log('[ChainWatcher] Already running');
      return;
    }

    this.running = true;

    // Get the current block to start polling from
    try {
      this.lastPolledBlock = await this.provider.getBlockNumber();
      console.log('[ChainWatcher] Starting from block:', this.lastPolledBlock);
    } catch (err) {
      console.warn('[ChainWatcher] Failed to get block number, starting from 0:', err);
      this.lastPolledBlock = 0;
    }

    // Auto-watch the engine's current channel
    const channelId = this.engine.getChannelId();
    if (channelId) {
      this.watchChannel(channelId);
    }

    // Start the event polling loop
    this.pollInterval = setInterval(() => {
      this._pollEvents().catch(err => {
        console.error('[ChainWatcher] Poll error:', err);
        this.emit('error', { type: 'poll', error: err.message });
      });
    }, CHAIN_POLL_INTERVAL);

    // Start the challenge expiry monitor
    this.expiryInterval = setInterval(() => {
      this._checkChallengeExpiries().catch(err => {
        console.error('[ChainWatcher] Expiry check error:', err);
        this.emit('error', { type: 'expiryCheck', error: err.message });
      });
    }, CHAIN_POLL_INTERVAL);

    // Do an immediate first poll
    this._pollEvents().catch(err => {
      console.error('[ChainWatcher] Initial poll error:', err);
    });

    console.log('[ChainWatcher] Started');
  }

  /**
   * Stop watching the blockchain. Clears all intervals and timers.
   */
  stop(): void {
    this.running = false;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    if (this.expiryInterval) {
      clearInterval(this.expiryInterval);
      this.expiryInterval = null;
    }

    // Clear all inactivity timers
    for (const timer of this.inactivityTimers.values()) {
      clearTimeout(timer.timer);
    }
    this.inactivityTimers.clear();

    console.log('[ChainWatcher] Stopped');
  }

  /**
   * Add a channel ID to the watch list.
   */
  watchChannel(channelId: string): void {
    this.watchedChannels.add(channelId);
    console.log('[ChainWatcher] Watching channel:', channelId);
  }

  /**
   * Remove a channel ID from the watch list and clear its timers.
   */
  unwatchChannel(channelId: string): void {
    this.watchedChannels.delete(channelId);
    this.activeChallenges.delete(channelId);

    // Clear any inactivity timers for this channel
    for (const [key, timer] of this.inactivityTimers.entries()) {
      if (timer.channelId === channelId) {
        clearTimeout(timer.timer);
        this.inactivityTimers.delete(key);
      }
    }

    console.log('[ChainWatcher] Unwatched channel:', channelId);
  }

  /**
   * Check if the watcher is currently running.
   */
  isRunning(): boolean {
    return this.running;
  }

  // =========================================================
  // INACTIVITY DETECTION
  // =========================================================

  /**
   * Start an inactivity timer for chunk delivery.
   * If the seller does not deliver a chunk within CHUNK_DELIVERY_TIMEOUT,
   * a forceMove is triggered.
   */
  startChunkDeliveryTimer(channelId: string): void {
    const key = `${channelId}:chunkDelivery`;

    // Clear existing timer if any
    this._clearInactivityTimer(key);

    const timer = setTimeout(() => {
      this._handleInactivityTimeout(channelId, 'chunkDelivery');
    }, CHUNK_DELIVERY_TIMEOUT);

    this.inactivityTimers.set(key, {
      channelId,
      type: 'chunkDelivery',
      startedAt: Date.now(),
      timeout: CHUNK_DELIVERY_TIMEOUT,
      timer,
    });

    console.log('[ChainWatcher] Chunk delivery timer started for:', channelId);
  }

  /**
   * Start an inactivity timer for payment acknowledgement.
   * If the buyer does not acknowledge payment within PAYMENT_ACK_TIMEOUT,
   * a forceMove is triggered.
   */
  startPaymentAckTimer(channelId: string): void {
    const key = `${channelId}:paymentAck`;

    // Clear existing timer if any
    this._clearInactivityTimer(key);

    const timer = setTimeout(() => {
      this._handleInactivityTimeout(channelId, 'paymentAck');
    }, PAYMENT_ACK_TIMEOUT);

    this.inactivityTimers.set(key, {
      channelId,
      type: 'paymentAck',
      startedAt: Date.now(),
      timeout: PAYMENT_ACK_TIMEOUT,
      timer,
    });

    console.log('[ChainWatcher] Payment ack timer started for:', channelId);
  }

  /**
   * Cancel an inactivity timer (e.g., when the expected action is received).
   */
  cancelChunkDeliveryTimer(channelId: string): void {
    this._clearInactivityTimer(`${channelId}:chunkDelivery`);
    console.log('[ChainWatcher] Chunk delivery timer cancelled for:', channelId);
  }

  /**
   * Cancel a payment ack timer.
   */
  cancelPaymentAckTimer(channelId: string): void {
    this._clearInactivityTimer(`${channelId}:paymentAck`);
    console.log('[ChainWatcher] Payment ack timer cancelled for:', channelId);
  }

  // =========================================================
  // ON-CHAIN QUERIES
  // =========================================================

  /**
   * Query the on-chain challenge state for a channel.
   */
  async getChallenge(channelId: string): Promise<ActiveChallenge | null> {
    try {
      const result = await this.contract.challenges(channelId);
      if (!result.exists) return null;

      return {
        channelId,
        turnNum: result.endState.turnNum.toNumber(),
        endTime: result.endTime.toNumber(),
        responded: false,
      };
    } catch (err) {
      console.error('[ChainWatcher] getChallenge error:', err);
      return null;
    }
  }

  /**
   * Check if a channel has been concluded on-chain.
   */
  async isChannelConcluded(channelId: string): Promise<boolean> {
    try {
      return await this.contract.concluded(channelId);
    } catch (err) {
      console.error('[ChainWatcher] isChannelConcluded error:', err);
      return false;
    }
  }

  // =========================================================
  // PRIVATE: EVENT POLLING
  // =========================================================

  /**
   * Poll for new contract events since the last polled block.
   */
  private async _pollEvents(): Promise<void> {
    if (!this.running) return;

    const currentBlock = await this.provider.getBlockNumber();
    if (currentBlock <= this.lastPolledBlock) return;

    const fromBlock = this.lastPolledBlock + 1;
    const toBlock = currentBlock;

    console.log(`[ChainWatcher] Polling blocks ${fromBlock}..${toBlock}`);

    await Promise.all([
      this._pollChallengePlayedEvents(fromBlock, toBlock),
      this._pollChallengeRefutedEvents(fromBlock, toBlock),
      this._pollChallengeRespondedEvents(fromBlock, toBlock),
      this._pollChannelConcludedEvents(fromBlock, toBlock),
      this._pollFundsWithdrawnEvents(fromBlock, toBlock),
    ]);

    this.lastPolledBlock = toBlock;
  }

  private async _pollChallengePlayedEvents(fromBlock: number, toBlock: number): Promise<void> {
    try {
      const filter = this.contract.filters.ChallengePlayed();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId as string;
        if (!this.watchedChannels.has(channelId)) continue;

        const turnNum = (event.args?.turnNum as ethers.BigNumber).toNumber();
        const endTime = (event.args?.endTime as ethers.BigNumber).toNumber();

        console.log('[ChainWatcher] ChallengePlayed detected:', {
          channelId,
          turnNum,
          endTime,
          block: event.blockNumber,
        });

        const challenge: ActiveChallenge = {
          channelId,
          turnNum,
          endTime,
          responded: false,
        };
        this.activeChallenges.set(channelId, challenge);

        this.emit('challengeDetected', { channelId, turnNum, endTime });

        // Auto-respond to the challenge
        await this._autoRespondToChallenge(challenge);
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChallengePlayed:', err);
    }
  }

  private async _pollChallengeRefutedEvents(fromBlock: number, toBlock: number): Promise<void> {
    try {
      const filter = this.contract.filters.ChallengeRefuted();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId as string;
        if (!this.watchedChannels.has(channelId)) continue;

        const refutationTurnNum = (event.args?.refutationTurnNum as ethers.BigNumber).toNumber();

        console.log('[ChainWatcher] ChallengeRefuted:', { channelId, refutationTurnNum });

        // Challenge is resolved, remove from active
        this.activeChallenges.delete(channelId);
        this.emit('challengeRefuted', { channelId, refutationTurnNum });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChallengeRefuted:', err);
    }
  }

  private async _pollChallengeRespondedEvents(fromBlock: number, toBlock: number): Promise<void> {
    try {
      const filter = this.contract.filters.ChallengeResponded();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId as string;
        if (!this.watchedChannels.has(channelId)) continue;

        const responseTurnNum = (event.args?.responseTurnNum as ethers.BigNumber).toNumber();

        console.log('[ChainWatcher] ChallengeResponded:', { channelId, responseTurnNum });

        // Challenge is resolved, remove from active
        this.activeChallenges.delete(channelId);
        this.emit('challengeResponded', { channelId, responseTurnNum });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChallengeResponded:', err);
    }
  }

  private async _pollChannelConcludedEvents(fromBlock: number, toBlock: number): Promise<void> {
    try {
      const filter = this.contract.filters.ChannelConcluded();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId as string;
        if (!this.watchedChannels.has(channelId)) continue;

        const buyerPayout = (event.args?.buyerPayout as ethers.BigNumber).toString();
        const sellerPayout = (event.args?.sellerPayout as ethers.BigNumber).toString();

        console.log('[ChainWatcher] ChannelConcluded:', { channelId, buyerPayout, sellerPayout });

        // Challenge is fully resolved
        this.activeChallenges.delete(channelId);
        this.emit('channelConcluded', { channelId, buyerPayout, sellerPayout });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChannelConcluded:', err);
    }
  }

  private async _pollFundsWithdrawnEvents(fromBlock: number, toBlock: number): Promise<void> {
    try {
      const filter = this.contract.filters.FundsWithdrawn();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId as string;
        if (!this.watchedChannels.has(channelId)) continue;

        const participant = event.args?.participant as string;
        const amount = (event.args?.amount as ethers.BigNumber).toString();

        console.log('[ChainWatcher] FundsWithdrawn:', { channelId, participant, amount });

        this.emit('fundsWithdrawn', { channelId, participant, amount });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling FundsWithdrawn:', err);
    }
  }

  // =========================================================
  // PRIVATE: AUTO-RESPONSE LOGIC
  // =========================================================

  /**
   * Attempt to auto-respond to a challenge in priority order:
   *   1. Refute — if we hold a challenger-signed state with higher turnNum
   *   2. Respond with move — if we can provide the valid next state
   *   3. Conclude — if we hold a conclusion proof
   *   4. Let timeout expire — if the challenge state is acceptable to us
   */
  private async _autoRespondToChallenge(challenge: ActiveChallenge): Promise<void> {
    const { channelId, turnNum } = challenge;

    this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'starting' });

    // 1. Try refute
    try {
      const refutationState = this._findRefutationState(turnNum);
      if (refutationState) {
        console.log('[ChainWatcher] Attempting refute with turnNum:', refutationState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'refute' });

        const txHash = await this.engine.refuteChallenge(refutationState);
        challenge.responded = true;

        console.log('[ChainWatcher] Refute succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'refute', txHash });
        return;
      }
    } catch (err: any) {
      console.warn('[ChainWatcher] Refute failed:', err.message);
      this.emit('autoResponseFailed', { channelId, strategy: 'refute', error: err.message });
    }

    // 2. Try respondWithMove
    try {
      const responseState = this._findResponseState(turnNum);
      if (responseState) {
        console.log('[ChainWatcher] Attempting respondWithMove with turnNum:', responseState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'respondWithMove' });

        const txHash = await this.engine.respondToForceMove(responseState);
        challenge.responded = true;

        console.log('[ChainWatcher] RespondWithMove succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'respondWithMove', txHash });
        return;
      }
    } catch (err: any) {
      console.warn('[ChainWatcher] RespondWithMove failed:', err.message);
      this.emit('autoResponseFailed', { channelId, strategy: 'respondWithMove', error: err.message });
    }

    // 3. Try conclude
    try {
      const conclusionProof = this._findConclusionProof();
      if (conclusionProof) {
        console.log('[ChainWatcher] Attempting conclude with conclusion proof');
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'conclude' });

        const txHash = await this.engine.concludeChannel(
          conclusionProof[0],
          conclusionProof[1],
        );
        challenge.responded = true;

        console.log('[ChainWatcher] Conclude succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'conclude', txHash });
        return;
      }
    } catch (err: any) {
      console.warn('[ChainWatcher] Conclude failed:', err.message);
      this.emit('autoResponseFailed', { channelId, strategy: 'conclude', error: err.message });
    }

    // 4. Let timeout expire — the challenge state is acceptable
    console.log('[ChainWatcher] No auto-response available, letting challenge timeout');
    this.emit('autoResponseAttempt', {
      channelId,
      turnNum,
      strategy: 'letTimeout',
      endTime: challenge.endTime,
    });
  }

  /**
   * Find a state signed by the challenger with a higher turn number than the challenge.
   * A refutation state must be signed by the same party that initiated the challenge
   * and have a turnNum > challenge turnNum.
   */
  private _findRefutationState(challengeTurnNum: number): SignedState | null {
    const history = this.engine.getStateHistory();

    // Look for a state with higher turnNum that was signed by the counterparty (challenger)
    // The challenger would have signed states where it was their turn.
    // We iterate in reverse to find the highest such state first.
    for (let i = history.length - 1; i >= 0; i--) {
      const signedState = history[i];
      if (signedState.state.turnNum > challengeTurnNum) {
        // This state has a higher turn number — it can serve as a refutation
        // if it was signed by the challenger. The contract verifies the signature,
        // so we can optimistically try the highest state we have.
        return signedState;
      }
    }

    return null;
  }

  /**
   * Find the next valid state after the challenge turnNum.
   * This must be a state we have signed that advances the game.
   */
  private _findResponseState(challengeTurnNum: number): SignedState | null {
    const history = this.engine.getStateHistory();
    const expectedTurnNum = challengeTurnNum + 1;

    for (const signedState of history) {
      if (signedState.state.turnNum === expectedTurnNum) {
        return signedState;
      }
    }

    return null;
  }

  /**
   * Find a conclusion proof (two consecutive CONCLUDE states signed by both parties).
   */
  private _findConclusionProof(): [SignedState, SignedState] | null {
    const history = this.engine.getStateHistory();

    // Look for two consecutive CONCLUDE states
    for (let i = history.length - 1; i >= 1; i--) {
      const state1 = history[i - 1];
      const state2 = history[i];

      if (
        state1.state.stateType === StateType.CONCLUDE &&
        state2.state.stateType === StateType.CONCLUDE &&
        state2.state.turnNum === state1.state.turnNum + 1
      ) {
        return [state1, state2];
      }
    }

    return null;
  }

  // =========================================================
  // PRIVATE: CHALLENGE EXPIRY MONITORING
  // =========================================================

  /**
   * Check all active challenges for expiry. If a challenge has expired,
   * trigger timeout() followed by withdraw().
   */
  private async _checkChallengeExpiries(): Promise<void> {
    if (!this.running) return;

    const nowSeconds = Math.floor(Date.now() / 1000);

    for (const [channelId, challenge] of this.activeChallenges.entries()) {
      // Check if the challenge has expired (with a small buffer)
      const expiryWithBuffer = challenge.endTime + Math.floor(EXPIRY_BUFFER / 1000);

      if (nowSeconds >= challenge.endTime && nowSeconds <= expiryWithBuffer + 60) {
        // Challenge period has expired — trigger timeout and withdraw
        console.log('[ChainWatcher] Challenge expired for channel:', channelId);

        try {
          // First call timeout() to finalize the channel
          console.log('[ChainWatcher] Calling timeout() for:', channelId);
          this.emit('timeoutTriggered', { channelId });

          const timeoutTxHash = await this.engine.timeout();
          console.log('[ChainWatcher] Timeout tx:', timeoutTxHash);

          // Then withdraw funds
          console.log('[ChainWatcher] Calling withdraw() for:', channelId);
          this.emit('withdrawTriggered', { channelId });

          const withdrawTxHash = await this.engine.withdraw();
          console.log('[ChainWatcher] Withdraw tx:', withdrawTxHash);

          // Remove from active challenges after successful processing
          this.activeChallenges.delete(channelId);
        } catch (err: any) {
          console.error('[ChainWatcher] Timeout/withdraw failed for', channelId, ':', err.message);
          this.emit('error', {
            type: 'timeoutWithdraw',
            channelId,
            error: err.message,
          });
        }
      }
    }
  }

  // =========================================================
  // PRIVATE: INACTIVITY HANDLING
  // =========================================================

  /**
   * Handle inactivity timeout by triggering a forceMove.
   */
  private async _handleInactivityTimeout(
    channelId: string,
    type: 'chunkDelivery' | 'paymentAck',
  ): Promise<void> {
    const key = `${channelId}:${type}`;
    this.inactivityTimers.delete(key);

    console.log(`[ChainWatcher] Inactivity timeout (${type}) for channel:`, channelId);
    this.emit('inactivityDetected', { channelId, type });

    // Only trigger forceMove if the engine's current channel matches
    if (this.engine.getChannelId() !== channelId) {
      console.warn('[ChainWatcher] Channel mismatch, skipping forceMove');
      return;
    }

    try {
      console.log('[ChainWatcher] Triggering forceMove due to', type, 'timeout');
      this.emit('forceMoveTriggered', { channelId, reason: type });

      const txHash = await this.engine.initiateForceMove();
      console.log('[ChainWatcher] ForceMove tx:', txHash);
    } catch (err: any) {
      console.error('[ChainWatcher] ForceMove failed:', err.message);
      this.emit('error', {
        type: 'forceMove',
        channelId,
        reason: type,
        error: err.message,
      });
    }
  }

  /**
   * Clear an inactivity timer by its key.
   */
  private _clearInactivityTimer(key: string): void {
    const existing = this.inactivityTimers.get(key);
    if (existing) {
      clearTimeout(existing.timer);
      this.inactivityTimers.delete(key);
    }
  }
}

// =========================================================
// SINGLETON EXPORT
// =========================================================

export default new ChainWatcher();
