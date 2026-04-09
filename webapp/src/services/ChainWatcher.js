// DEPRECATED: Replaced by DisputeHandler at ./disputes/dispute-handler.js
// The new handler uses SignalR push (primary) with polling fallback.
// This file remains functional for backward compatibility during migration.

/**
 * ChainWatcher — Buyer-Side Dispute Auto-Handler
 *
 * Monitors the DataTransferAdjudicator contract via polling for dispute-related
 * events and automatically responds to challenges. Browser-side port of the
 * mobile ChainWatcher adapted for ethers v6 and MetaMask provider.
 *
 * Responsibilities:
 *   1. Poll blockchain for contract events (ChallengePlayed, ChallengeRefuted, etc.)
 *   2. Auto-respond to challenges: refute -> respondWithMove -> conclude -> let timeout
 *   3. Detect seller inactivity (chunk delivery timeout) and trigger forceMove
 *   4. Monitor active challenges and trigger timeout + withdraw after expiry
 */

import { ethers } from 'ethers';
import config from '../config/env';

/**
 * Minimal browser-compatible EventEmitter.
 */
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
      try { fn(...args); } catch (e) { console.error('[EventEmitter]', e); }
    }
  }
  removeAllListeners(event) {
    if (event) delete this._listeners[event];
    else this._listeners = {};
    return this;
  }
}

// =========================================================
// CONFIGURATION
// =========================================================

/** Blockchain polling interval in milliseconds */
const CHAIN_POLL_INTERVAL = 15_000;

/** Max time to wait for a chunk delivery before triggering forceMove (ms) */
const CHUNK_DELIVERY_TIMEOUT = 60_000;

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
// STATE TYPES (matches contract enum)
// =========================================================

const StateType = {
  PRE_FUND_SETUP: 0,
  POST_FUND_SETUP: 1,
  GAME: 2,
  CONCLUDE: 3,
};

// =========================================================
// CHAIN WATCHER CLASS
// =========================================================

export class ChainWatcher extends EventEmitter {
  constructor() {
    super();

    /** @type {ethers.JsonRpcProvider | ethers.BrowserProvider | null} */
    this.provider = null;

    /** @type {ethers.Contract | null} */
    this.contract = null;

    /** Block number from which to start polling (advances after each poll) */
    this.lastPolledBlock = 0;

    /** Main polling interval handle */
    this.pollInterval = null;

    /** Challenge expiry check interval handle */
    this.expiryInterval = null;

    /** Active challenges being tracked, keyed by channelId */
    this.activeChallenges = new Map();

    /** Inactivity timers, keyed by `${channelId}:${type}` */
    this.inactivityTimers = new Map();

    /** Channel IDs we are watching */
    this.watchedChannels = new Set();

    /** Whether the watcher is currently running */
    this.running = false;

    // Per-channel configuration (set via configure())
    /** @type {Map<string, Array<{state: Object, signature: string}>>} */
    this.stateHistories = new Map();

    /** @type {Map<string, Object>} fmChannel objects keyed by channelId */
    this.fmChannels = new Map();

    /** @type {import('./ChannelService').default | null} */
    this.channelService = null;
  }

  // =========================================================
  // CONFIGURATION
  // =========================================================

  /**
   * Configure the watcher with channel-specific data needed for dispute actions.
   * @param {string} channelId
   * @param {Array<{state: Object, signature: string}>} stateHistory - mutable reference
   * @param {Object} fmChannel - { buyer, seller, channelNonce, totalPrice, totalChunks }
   * @param {Object} channelService - ChannelService instance
   */
  configure(channelId, stateHistory, fmChannel, channelService) {
    this.stateHistories.set(channelId, stateHistory);
    this.fmChannels.set(channelId, fmChannel);
    this.channelService = channelService;
    console.log('[ChainWatcher] Configured for channel:', channelId);
  }

  // =========================================================
  // LIFECYCLE
  // =========================================================

  /**
   * Start watching the blockchain for events.
   */
  async start() {
    if (this.running) {
      console.log('[ChainWatcher] Already running');
      return;
    }

    this.running = true;

    // Use MetaMask provider for read-only polling (no tx signing needed here)
    try {
      if (window.ethereum) {
        this.provider = new ethers.BrowserProvider(window.ethereum);
      } else {
        console.warn('[ChainWatcher] No window.ethereum, polling disabled');
        this.running = false;
        return;
      }
    } catch (err) {
      console.warn('[ChainWatcher] Failed to create provider:', err);
      this.running = false;
      return;
    }

    this.contract = new ethers.Contract(
      config.STATE_CHANNEL_ADDRESS,
      WATCHER_ABI,
      this.provider,
    );

    // Get the current block to start polling from
    try {
      this.lastPolledBlock = await this.provider.getBlockNumber();
      console.log('[ChainWatcher] Starting from block:', this.lastPolledBlock);
    } catch (err) {
      console.warn('[ChainWatcher] Failed to get block number, starting from 0:', err);
      this.lastPolledBlock = 0;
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
  stop() {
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
   * @param {string} channelId
   */
  watchChannel(channelId) {
    this.watchedChannels.add(channelId);
    console.log('[ChainWatcher] Watching channel:', channelId);
  }

  /**
   * Remove a channel ID from the watch list and clear its timers.
   * @param {string} channelId
   */
  unwatchChannel(channelId) {
    this.watchedChannels.delete(channelId);
    this.activeChallenges.delete(channelId);
    this.stateHistories.delete(channelId);
    this.fmChannels.delete(channelId);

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
   * @returns {boolean}
   */
  isRunning() {
    return this.running;
  }

  // =========================================================
  // INACTIVITY DETECTION
  // =========================================================

  /**
   * Start an inactivity timer for chunk delivery.
   * If the seller does not deliver a chunk within CHUNK_DELIVERY_TIMEOUT,
   * a forceMove is triggered.
   * @param {string} channelId
   */
  startChunkDeliveryTimer(channelId) {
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
   * Cancel an inactivity timer for chunk delivery.
   * @param {string} channelId
   */
  cancelChunkDeliveryTimer(channelId) {
    this._clearInactivityTimer(`${channelId}:chunkDelivery`);
    console.log('[ChainWatcher] Chunk delivery timer cancelled for:', channelId);
  }

  // =========================================================
  // ON-CHAIN QUERIES
  // =========================================================

  /**
   * Query the on-chain challenge state for a channel.
   * @param {string} channelId
   * @returns {Promise<Object|null>}
   */
  async getChallenge(channelId) {
    try {
      const result = await this.contract.challenges(channelId);
      if (!result.exists) return null;

      return {
        channelId,
        turnNum: Number(result.endState.turnNum),
        endTime: Number(result.endTime),
        responded: false,
      };
    } catch (err) {
      console.error('[ChainWatcher] getChallenge error:', err);
      return null;
    }
  }

  /**
   * Check if a channel has been concluded on-chain.
   * @param {string} channelId
   * @returns {Promise<boolean>}
   */
  async isChannelConcluded(channelId) {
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
  async _pollEvents() {
    if (!this.running || !this.contract) return;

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

  async _pollChallengePlayedEvents(fromBlock, toBlock) {
    try {
      const filter = this.contract.filters.ChallengePlayed();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId;
        if (!this.watchedChannels.has(channelId)) continue;

        const turnNum = Number(event.args?.turnNum);
        const endTime = Number(event.args?.endTime);

        console.log('[ChainWatcher] ChallengePlayed detected:', {
          channelId,
          turnNum,
          endTime,
          block: event.blockNumber,
        });

        const challenge = {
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

  async _pollChallengeRefutedEvents(fromBlock, toBlock) {
    try {
      const filter = this.contract.filters.ChallengeRefuted();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId;
        if (!this.watchedChannels.has(channelId)) continue;

        const refutationTurnNum = Number(event.args?.refutationTurnNum);

        console.log('[ChainWatcher] ChallengeRefuted:', { channelId, refutationTurnNum });

        this.activeChallenges.delete(channelId);
        this.emit('challengeRefuted', { channelId, refutationTurnNum });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChallengeRefuted:', err);
    }
  }

  async _pollChallengeRespondedEvents(fromBlock, toBlock) {
    try {
      const filter = this.contract.filters.ChallengeResponded();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId;
        if (!this.watchedChannels.has(channelId)) continue;

        const responseTurnNum = Number(event.args?.responseTurnNum);

        console.log('[ChainWatcher] ChallengeResponded:', { channelId, responseTurnNum });

        this.activeChallenges.delete(channelId);
        this.emit('challengeResponded', { channelId, responseTurnNum });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChallengeResponded:', err);
    }
  }

  async _pollChannelConcludedEvents(fromBlock, toBlock) {
    try {
      const filter = this.contract.filters.ChannelConcluded();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId;
        if (!this.watchedChannels.has(channelId)) continue;

        const buyerPayout = event.args?.buyerPayout?.toString();
        const sellerPayout = event.args?.sellerPayout?.toString();

        console.log('[ChainWatcher] ChannelConcluded:', { channelId, buyerPayout, sellerPayout });

        this.activeChallenges.delete(channelId);
        this.emit('channelConcluded', { channelId, buyerPayout, sellerPayout });
      }
    } catch (err) {
      console.error('[ChainWatcher] Error polling ChannelConcluded:', err);
    }
  }

  async _pollFundsWithdrawnEvents(fromBlock, toBlock) {
    try {
      const filter = this.contract.filters.FundsWithdrawn();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

      for (const event of events) {
        const channelId = event.args?.channelId;
        if (!this.watchedChannels.has(channelId)) continue;

        const participant = event.args?.participant;
        const amount = event.args?.amount?.toString();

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
   * @param {Object} challenge
   */
  async _autoRespondToChallenge(challenge) {
    const { channelId, turnNum } = challenge;
    const history = this.stateHistories.get(channelId) || [];
    const fmChannel = this.fmChannels.get(channelId);

    if (!this.channelService || !fmChannel) {
      console.warn('[ChainWatcher] No channelService/fmChannel configured, cannot auto-respond');
      this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'letTimeout' });
      return;
    }

    this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'starting' });

    // 1. Try refute — find a state with higher turnNum
    try {
      const refutationState = this._findRefutationState(history, turnNum);
      if (refutationState) {
        console.log('[ChainWatcher] Attempting refute with turnNum:', refutationState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'refute' });

        const txHash = await this.channelService.refuteChallenge(refutationState, fmChannel);
        challenge.responded = true;

        console.log('[ChainWatcher] Refute succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'refute', txHash });
        return;
      }
    } catch (err) {
      console.warn('[ChainWatcher] Refute failed:', err.message);
      this.emit('autoResponseFailed', { channelId, strategy: 'refute', error: err.message });
    }

    // 2. Try respondWithMove — find the next valid state after the challenge
    try {
      const responseState = this._findResponseState(history, turnNum);
      if (responseState) {
        console.log('[ChainWatcher] Attempting respondWithMove with turnNum:', responseState.state.turnNum);
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'respondWithMove' });

        const txHash = await this.channelService.respondWithMove(responseState, fmChannel);
        challenge.responded = true;

        console.log('[ChainWatcher] RespondWithMove succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'respondWithMove', txHash });
        return;
      }
    } catch (err) {
      console.warn('[ChainWatcher] RespondWithMove failed:', err.message);
      this.emit('autoResponseFailed', { channelId, strategy: 'respondWithMove', error: err.message });
    }

    // 3. Try conclude — find two consecutive CONCLUDE states
    try {
      const conclusionProof = this._findConclusionProof(history);
      if (conclusionProof) {
        console.log('[ChainWatcher] Attempting conclude with conclusion proof');
        this.emit('autoResponseAttempt', { channelId, turnNum, strategy: 'conclude' });

        const txHash = await this.channelService.submitConclude(conclusionProof, fmChannel);
        challenge.responded = true;

        console.log('[ChainWatcher] Conclude succeeded:', txHash);
        this.emit('autoResponseSuccess', { channelId, strategy: 'conclude', txHash });
        return;
      }
    } catch (err) {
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
   * Find a state with a higher turn number than the challenge.
   * @param {Array} history
   * @param {number} challengeTurnNum
   * @returns {Object|null} { state, signature }
   */
  _findRefutationState(history, challengeTurnNum) {
    for (let i = history.length - 1; i >= 0; i--) {
      const signedState = history[i];
      if (signedState.signature && signedState.signature.length > 0
          && signedState.state.turnNum > challengeTurnNum) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find the next valid state after the challenge turnNum.
   * @param {Array} history
   * @param {number} challengeTurnNum
   * @returns {Object|null} { state, signature }
   */
  _findResponseState(history, challengeTurnNum) {
    const expectedTurnNum = challengeTurnNum + 1;
    for (const signedState of history) {
      if (signedState.signature && signedState.signature.length > 0
          && signedState.state.turnNum === expectedTurnNum) {
        return signedState;
      }
    }
    return null;
  }

  /**
   * Find a conclusion proof (two consecutive CONCLUDE states).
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

  // =========================================================
  // PRIVATE: CHALLENGE EXPIRY MONITORING
  // =========================================================

  /**
   * Check all active challenges for expiry. If a challenge has expired,
   * trigger timeout() followed by withdraw().
   */
  async _checkChallengeExpiries() {
    if (!this.running || !this.channelService) return;

    const nowSeconds = Math.floor(Date.now() / 1000);

    for (const [channelId, challenge] of this.activeChallenges.entries()) {
      const expiryWithBuffer = challenge.endTime + Math.floor(EXPIRY_BUFFER / 1000);

      if (nowSeconds >= challenge.endTime && nowSeconds <= expiryWithBuffer + 60) {
        console.log('[ChainWatcher] Challenge expired for channel:', channelId);

        try {
          // First call timeout() to finalize the channel
          console.log('[ChainWatcher] Calling timeout() for:', channelId);
          this.emit('timeoutTriggered', { channelId });

          const timeoutTxHash = await this.channelService.timeoutDirect(channelId);
          console.log('[ChainWatcher] Timeout tx:', timeoutTxHash);

          // Then withdraw funds
          const fmChannel = this.fmChannels.get(channelId);
          console.log('[ChainWatcher] Calling withdraw() for:', channelId);
          this.emit('withdrawTriggered', { channelId });

          const withdrawTxHash = await this.channelService.withdrawDirect(channelId, fmChannel);
          console.log('[ChainWatcher] Withdraw tx:', withdrawTxHash);

          // Remove from active challenges after successful processing
          this.activeChallenges.delete(channelId);
        } catch (err) {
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
   * @param {string} channelId
   * @param {string} type
   */
  async _handleInactivityTimeout(channelId, type) {
    const key = `${channelId}:${type}`;
    this.inactivityTimers.delete(key);

    console.log(`[ChainWatcher] Inactivity timeout (${type}) for channel:`, channelId);
    this.emit('inactivityDetected', { channelId, type });

    const history = this.stateHistories.get(channelId);
    const fmChannel = this.fmChannels.get(channelId);

    if (!history || history.length === 0 || !fmChannel || !this.channelService) {
      console.warn('[ChainWatcher] Missing state history or channel config, cannot submit forceMove');
      return;
    }

    try {
      // Build moves array: prefer the last 2 states that both have valid signatures
      // (seller GAME state + buyer ACK state form a valid transition pair).
      // Fall back to any signed states if consecutive pair not available.
      const signedMoves = history.filter(m => m.signature && m.signature.length > 0);
      if (signedMoves.length === 0) {
        console.warn('[ChainWatcher] No signed states available for forceMove');
        return;
      }
      // Pass all signed moves — submitForceMove filters by on-chain highestTurnNum
      console.log('[ChainWatcher] Triggering forceMove due to', type, 'timeout with', signedMoves.length, 'signed moves (of', history.length, 'total), turnNums:', signedMoves.map(m => m.state.turnNum));
      this.emit('forceMoveTriggered', { channelId, reason: type });

      const txHash = await this.channelService.submitForceMove(signedMoves, fmChannel);
      console.log('[ChainWatcher] ForceMove tx:', txHash);
    } catch (err) {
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
   * @param {string} key
   */
  _clearInactivityTimer(key) {
    const existing = this.inactivityTimers.get(key);
    if (existing) {
      clearTimeout(existing.timer);
      this.inactivityTimers.delete(key);
    }
  }
}

export default ChainWatcher;
