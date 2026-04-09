/**
 * Channel Manager (Webapp - ethers v6, plain JS)
 *
 * Core state machine for the ForceMove payment channel protocol.
 * Orchestrates signing, chain interactions, and state persistence.
 *
 * Phase machine:
 *   IDLE -> SETUP_PROPOSED -> SETUP_AGREED -> FUNDING_CONFIRMED
 *     -> TRANSFERRING -> CONCLUDING -> CONCLUDED
 *   TRANSFERRING -> CHALLENGED -> (auto-respond) or ABORTING
 */
import { ethers } from 'ethers';
import config from '../../config/env';

// =========================================================
// Constants matching the contract exactly
// =========================================================

const StateType = {
  SETUP: 0,
  GAME: 1,
  CONCLUDE: 2,
};

const ZERO_BYTES32 = '0x' + '0'.repeat(64);

/**
 * EIP-712 domain (verifyingContract is set dynamically from config).
 * Must match constructor: EIP712("Redatium", "1")
 */
function getEIP712Domain() {
  return {
    name: 'Redatium',
    version: '1',
    chainId: 11155111, // Sepolia
    verifyingContract: config.STATE_CHANNEL_ADDRESS,
  };
}

const CHANNEL_STATE_TYPES = {
  ChannelState: [
    { name: 'channelId', type: 'bytes32' },
    { name: 'stateType', type: 'uint8' },
    { name: 'turnNum', type: 'uint48' },
    { name: 'sellerBalance', type: 'uint128' },
    { name: 'buyerBalance', type: 'uint128' },
    { name: 'chunkHash', type: 'bytes32' },
    { name: 'chunkIndex', type: 'uint32' },
    { name: 'totalChunks', type: 'uint32' },
    { name: 'pricePerChunk', type: 'uint128' },
    { name: 'datasetId', type: 'bytes32' },
  ],
};

// =========================================================
// Channel ID computation
// =========================================================

/**
 * Compute channelId = keccak256(abi.encodePacked(seller, buyer, nonce))
 * Matches contract: keccak256(abi.encodePacked(seller, buyer, channelNonce))
 */
function computeChannelId(seller, buyer, nonce) {
  return ethers.keccak256(
    ethers.solidityPacked(
      ['address', 'address', 'uint256'],
      [seller, buyer, nonce],
    ),
  );
}

// =========================================================
// Transition validators (mirrors contract's _validTransition)
// =========================================================

function getMover(turnNum) {
  return turnNum % 2 === 0 ? 'seller' : 'buyer';
}

function validTransition(from, to) {
  if (to.channelId !== from.channelId) return false;
  if (to.turnNum !== from.turnNum + 1) return false;
  if (to.totalChunks !== from.totalChunks) return false;
  if (BigInt(to.pricePerChunk) !== BigInt(from.pricePerChunk)) return false;
  if (to.datasetId !== from.datasetId) return false;
  if (BigInt(to.sellerBalance) + BigInt(to.buyerBalance) !==
      BigInt(from.sellerBalance) + BigInt(from.buyerBalance)) return false;

  switch (from.stateType) {
    case StateType.SETUP:
      return validSetupTransition(from, to);
    case StateType.GAME:
      return validGameTransition(from, to);
    case StateType.CONCLUDE:
      return to.stateType === StateType.CONCLUDE
          && BigInt(to.sellerBalance) === BigInt(from.sellerBalance)
          && BigInt(to.buyerBalance) === BigInt(from.buyerBalance);
    default:
      return false;
  }
}

function validSetupTransition(from, to) {
  if (to.stateType === StateType.CONCLUDE) {
    return BigInt(to.sellerBalance) === BigInt(from.sellerBalance)
        && BigInt(to.buyerBalance) === BigInt(from.buyerBalance);
  }
  if (to.turnNum <= 3) {
    if (to.stateType !== StateType.SETUP) return false;
    if (BigInt(to.sellerBalance) !== BigInt(from.sellerBalance)
        || BigInt(to.buyerBalance) !== BigInt(from.buyerBalance)) return false;
    return true;
  }
  if (from.turnNum !== 3) return false;
  if (to.stateType !== StateType.GAME) return false;
  return true;
}

function validGameTransition(from, to) {
  if (to.stateType === StateType.CONCLUDE) {
    return BigInt(to.sellerBalance) === BigInt(from.sellerBalance)
        && BigInt(to.buyerBalance) === BigInt(from.buyerBalance);
  }
  if (to.stateType !== StateType.GAME) return false;

  if (to.turnNum % 2 === 0) {
    // Seller's turn: deliver chunk
    if (to.chunkIndex !== from.chunkIndex + 1) return false;
    if (to.chunkHash === ZERO_BYTES32) return false;
    if (BigInt(to.sellerBalance) !== BigInt(from.sellerBalance) + BigInt(from.pricePerChunk)) return false;
    return true;
  } else {
    // Buyer's turn: ACK
    if (to.chunkIndex !== from.chunkIndex) return false;
    if (BigInt(to.sellerBalance) !== BigInt(from.sellerBalance)
        || BigInt(to.buyerBalance) !== BigInt(from.buyerBalance)) return false;
    if (to.chunkHash !== from.chunkHash) return false;
    return true;
  }
}

// =========================================================
// State builders (matching shared/protocol/channel-logic)
// =========================================================

function createSetupStates(channelConfig) {
  const channelId = computeChannelId(
    channelConfig.seller,
    channelConfig.buyer,
    channelConfig.channelNonce,
  );
  const buyerBalance = BigInt(channelConfig.totalChunks) * BigInt(channelConfig.pricePerChunk);

  const states = [];
  for (let i = 0; i < 4; i++) {
    states.push({
      channelId,
      stateType: StateType.SETUP,
      turnNum: i,
      sellerBalance: 0n,
      buyerBalance,
      chunkHash: ZERO_BYTES32,
      chunkIndex: 0,
      totalChunks: channelConfig.totalChunks,
      pricePerChunk: BigInt(channelConfig.pricePerChunk),
      datasetId: channelConfig.datasetId,
    });
  }
  return states;
}

function createGameState(prev, chunkHash) {
  return {
    channelId: prev.channelId,
    stateType: StateType.GAME,
    turnNum: prev.turnNum + 1,
    sellerBalance: BigInt(prev.sellerBalance) + BigInt(prev.pricePerChunk),
    buyerBalance: BigInt(prev.buyerBalance) - BigInt(prev.pricePerChunk),
    chunkHash,
    chunkIndex: prev.chunkIndex + 1,
    totalChunks: prev.totalChunks,
    pricePerChunk: BigInt(prev.pricePerChunk),
    datasetId: prev.datasetId,
  };
}

function createAckState(prev) {
  return {
    channelId: prev.channelId,
    stateType: StateType.GAME,
    turnNum: prev.turnNum + 1,
    sellerBalance: BigInt(prev.sellerBalance),
    buyerBalance: BigInt(prev.buyerBalance),
    chunkHash: prev.chunkHash,
    chunkIndex: prev.chunkIndex,
    totalChunks: prev.totalChunks,
    pricePerChunk: BigInt(prev.pricePerChunk),
    datasetId: prev.datasetId,
  };
}

function createConcludeStates(prev) {
  const conclude1 = {
    channelId: prev.channelId,
    stateType: StateType.CONCLUDE,
    turnNum: prev.turnNum + 1,
    sellerBalance: BigInt(prev.sellerBalance),
    buyerBalance: BigInt(prev.buyerBalance),
    chunkHash: prev.chunkHash,
    chunkIndex: prev.chunkIndex,
    totalChunks: prev.totalChunks,
    pricePerChunk: BigInt(prev.pricePerChunk),
    datasetId: prev.datasetId,
  };
  const conclude2 = { ...conclude1, turnNum: prev.turnNum + 2 };
  return [conclude1, conclude2];
}

// =========================================================
// Channel Manager
// =========================================================

export class ChannelManager {
  /**
   * @param {object} signer - ISigner adapter (e.g. Ethers6Signer)
   * @param {object} chainAdapter - ChainAdapter instance
   * @param {object} store - channelStore instance
   * @param {object} [options]
   * @param {number} [options.challengeDuration=86400] - Challenge duration in seconds
   * @param {number} [options.ringBufferSize=10] - Number of recent states to keep
   */
  constructor(signer, chainAdapter, store, options = {}) {
    this._signer = signer;
    this._chain = chainAdapter;
    this._store = store;
    this._challengeDuration = options.challengeDuration || 86400;
    this._ringBufferSize = options.ringBufferSize || 10;

    // In-memory state
    this._phase = 'IDLE';
    this._channelId = null;
    this._channelConfig = null;
    this._setupStates = [];        // 4 setup states
    this._signedSetupStates = [];  // signed setup states collected
    this._stateHistory = [];       // ring buffer of recent SignedState
    this._role = null;
    this._concludeStates = null;
    this._listeners = {};
  }

  // -------------------------------------------------------
  // Event emitter (minimal)
  // -------------------------------------------------------

  on(event, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
  }

  _emit(event, data) {
    (this._listeners[event] || []).forEach(fn => fn(data));
  }

  // -------------------------------------------------------
  // Getters
  // -------------------------------------------------------

  getPhase() { return this._phase; }
  getChannelId() { return this._channelId; }
  getLatestState() {
    return this._stateHistory.length > 0
      ? this._stateHistory[this._stateHistory.length - 1]
      : null;
  }
  getStateHistory() { return [...this._stateHistory]; }

  // -------------------------------------------------------
  // Phase transitions
  // -------------------------------------------------------

  _setPhase(phase) {
    const prev = this._phase;
    this._phase = phase;
    console.log(`[ChannelManager] Phase: ${prev} -> ${phase}`);
    this._emit('phaseChange', { from: prev, to: phase });
  }

  // -------------------------------------------------------
  // State signing via EIP-712
  // -------------------------------------------------------

  /**
   * Set a local ephemeral signer for game-phase (per-chunk) signing.
   * SETUP states still use the MetaMask signer; GAME/CONCLUDE use this.
   */
  setLocalSigner(signer) {
    this._localSigner = signer;
    console.log('[ChannelManager] Local signer set for off-chain game states');
  }

  /**
   * Sign a ChannelState using EIP-712 typed data.
   * Only SETUP uses MetaMask wallet (1 popup at channel open).
   * GAME and CONCLUDE use ephemeral key (registered as delegate on-chain).
   */
  async _signState(state) {
    // Only SETUP uses MetaMask wallet (1 popup at channel open).
    // GAME and CONCLUDE use ephemeral key (registered as delegate on-chain).
    const signer = (state.stateType === StateType.SETUP)
      ? this._signer
      : (this._localSigner || this._signer);

    const domain = getEIP712Domain();
    const value = {
      channelId: state.channelId,
      stateType: state.stateType,
      turnNum: state.turnNum,
      sellerBalance: state.sellerBalance,
      buyerBalance: state.buyerBalance,
      chunkHash: state.chunkHash,
      chunkIndex: state.chunkIndex,
      totalChunks: state.totalChunks,
      pricePerChunk: state.pricePerChunk,
      datasetId: state.datasetId,
    };
    const sig = await signer.signTypedData(domain, CHANNEL_STATE_TYPES, value);
    return { state, signature: sig };
  }

  // -------------------------------------------------------
  // Ring buffer management
  // -------------------------------------------------------

  _pushState(signedState) {
    this._stateHistory.push(signedState);
    if (this._stateHistory.length > this._ringBufferSize) {
      this._stateHistory.shift();
    }
  }

  // -------------------------------------------------------
  // Persistence
  // -------------------------------------------------------

  async _persist() {
    if (!this._channelId) return;
    await this._store.save(this._channelId, {
      phase: this._phase,
      channelConfig: this._channelConfig,
      signedSetupStates: this._signedSetupStates,
      stateHistory: this._stateHistory,
      concludeStates: this._concludeStates,
    });
  }

  // -------------------------------------------------------
  // Lifecycle: Open Channel
  // -------------------------------------------------------

  /**
   * Open a new payment channel.
   *
   * @param {object} channelConfig
   * @param {string} channelConfig.seller - seller address
   * @param {string} channelConfig.buyer - buyer address
   * @param {number} channelConfig.channelNonce
   * @param {number} channelConfig.totalChunks
   * @param {bigint|string} channelConfig.pricePerChunk - wei
   * @param {string} channelConfig.datasetId - bytes32 hex
   * @param {string} role - 'seller' or 'buyer'
   * @returns {Promise<{channelId: string, signedState: object}>}
   */
  async openChannel(channelConfig, role) {
    this._role = role;
    this._channelConfig = channelConfig;
    this._stateHistory = [];
    this._concludeStates = null;
    const setupStates = createSetupStates(channelConfig);
    this._setupStates = setupStates;
    this._channelId = setupStates[0].channelId;

    // Seller signs turnNum 0 (even), buyer signs turnNum 1 (odd)
    const myTurnNum = role === 'seller' ? 0 : 1;
    const signedState = await this._signState(setupStates[myTurnNum]);
    this._signedSetupStates = [signedState];

    this._setPhase('SETUP_PROPOSED');
    await this._persist();

    return {
      channelId: this._channelId,
      signedState,
      setupStates,
    };
  }

  // -------------------------------------------------------
  // Lifecycle: Receive setup state from peer
  // -------------------------------------------------------

  /**
   * Handle a signed SETUP state received from the counterparty.
   *
   * @param {object} signedState - { state, signature }
   * @param {string} role - our role ('seller' or 'buyer')
   * @returns {Promise<{complete: boolean, signedState?: object}>}
   */
  async onSetupStateReceived(signedState, role) {
    const { state } = signedState;

    // Validate it's a SETUP state for our channel
    if (state.stateType !== StateType.SETUP) {
      throw new Error(`Expected SETUP state, got stateType=${state.stateType}`);
    }
    if (this._channelId && state.channelId !== this._channelId) {
      throw new Error('Channel ID mismatch');
    }

    // Store if not already present
    const existing = this._signedSetupStates.find(
      s => s.state.turnNum === state.turnNum,
    );
    if (!existing) {
      this._signedSetupStates.push(signedState);
    }

    // If we haven't initialized from our side yet, do so now
    if (!this._channelId) {
      this._channelId = state.channelId;
    }

    // Counter-sign our states if not yet signed
    const myTurnNums = role === 'seller' ? [0, 2] : [1, 3];
    let counterSigned = null;

    for (const tn of myTurnNums) {
      const alreadySigned = this._signedSetupStates.find(s => s.state.turnNum === tn);
      if (!alreadySigned && this._setupStates[tn]) {
        const signed = await this._signState(this._setupStates[tn]);
        this._signedSetupStates.push(signed);
        counterSigned = signed;
      }
    }

    // Check if all 4 setup states are collected
    const complete = this._signedSetupStates.length >= 4;
    if (complete) {
      this._setPhase('SETUP_AGREED');
    }

    await this._persist();

    return { complete, signedState: counterSigned };
  }

  /**
   * Force the phase to SETUP_AGREED with only 2 signed states (turnNum 0 + 1).
   * Used when the seller can only sign once via WalletConnect (no second MetaMask trip).
   * fundChannel only needs turnNum 0 and 1 for the on-chain deposit.
   */
  forceSetupAgreed() {
    if (this._signedSetupStates.length >= 2) {
      this._setPhase('SETUP_AGREED');
    }
  }

  // -------------------------------------------------------
  // Lifecycle: Fund channel (buyer only)
  // -------------------------------------------------------

  /**
   * Deposit funds into the channel on-chain.
   *
   * @param {bigint} value - amount in wei
   * @returns {Promise<string>} transaction hash
   */
  async fundChannel(value) {
    if (this._phase !== 'SETUP_AGREED') {
      throw new Error(`Cannot fund in phase ${this._phase}`);
    }

    // Need the first two signed setup states (turnNum 0 and 1)
    const s0 = this._signedSetupStates.find(s => s.state.turnNum === 0);
    const s1 = this._signedSetupStates.find(s => s.state.turnNum === 1);
    if (!s0 || !s1) {
      throw new Error('Missing setup states 0 and 1 for deposit');
    }

    const txHash = await this._chain.deposit(
      [s0, s1],
      this._challengeDuration,
      value,
    );

    this._setPhase('FUNDING_CONFIRMED');
    await this._persist();
    this._emit('funded', { channelId: this._channelId, txHash });

    return txHash;
  }

  /**
   * Deposit funds with delegation registration.
   * Registers both parties' ephemeral keys atomically with channel creation.
   *
   * @param {bigint} value - amount in wei
   * @param {string} sellerDelegateAddress - seller's ephemeral key address
   * @param {string} buyerDelegateAddress - buyer's ephemeral key address
   * @param {number} delegateExpiry - Unix timestamp for delegation expiry
   * @returns {Promise<string>} transaction hash
   */
  async fundChannelWithDelegation(value, sellerDelegateAddress, buyerDelegateAddress, delegateExpiry) {
    if (this._phase !== 'SETUP_AGREED') {
      throw new Error(`Cannot fund in phase ${this._phase}`);
    }

    const s0 = this._signedSetupStates.find(s => s.state.turnNum === 0);
    const s1 = this._signedSetupStates.find(s => s.state.turnNum === 1);
    if (!s0 || !s1) {
      throw new Error('Missing setup states 0 and 1 for deposit');
    }

    const txHash = await this._chain.deposit(
      [s0, s1],
      this._challengeDuration,
      value,
      sellerDelegateAddress,
      buyerDelegateAddress,
      delegateExpiry,
    );

    this._setPhase('FUNDING_CONFIRMED');
    await this._persist();
    this._emit('funded', { channelId: this._channelId, txHash });
    return txHash;
  }

  /**
   * Mark channel as funded (called when we detect on-chain funding).
   */
  async onFundingConfirmed() {
    if (this._phase === 'SETUP_AGREED') {
      this._setPhase('FUNDING_CONFIRMED');
      await this._persist();
    }
  }

  /**
   * Transition from FUNDING_CONFIRMED to TRANSFERRING.
   * Call this after both parties have confirmed funding.
   */
  async startTransferring() {
    if (this._phase !== 'FUNDING_CONFIRMED') {
      throw new Error(`Cannot start transferring in phase ${this._phase}`);
    }
    this._setPhase('TRANSFERRING');
    await this._persist();
  }

  // -------------------------------------------------------
  // Game phase: Deliver chunk (seller)
  // -------------------------------------------------------

  /**
   * Create and sign a GAME state for chunk delivery.
   *
   * @param {string} chunkHash - bytes32 hash of the delivered chunk
   * @returns {Promise<object>} signedState
   */
  async deliverChunk(chunkHash) {
    if (this._phase !== 'TRANSFERRING') {
      throw new Error(`Cannot deliver chunk in phase ${this._phase}`);
    }

    const latest = this.getLatestState();
    const prevState = latest ? latest.state : this._setupStates[3];

    const gameState = createGameState(prevState, chunkHash);
    const signedState = await this._signState(gameState);
    this._pushState(signedState);
    await this._persist();

    return signedState;
  }

  // -------------------------------------------------------
  // Game phase: Acknowledge chunk (buyer)
  // -------------------------------------------------------

  /**
   * Acknowledge a received chunk by creating and signing an ACK state.
   *
   * @param {object} sellerSignedState - the seller's signed GAME state
   * @returns {Promise<object>} signedState (buyer's ACK)
   */
  async acknowledgeChunk(sellerSignedState) {
    if (this._phase !== 'TRANSFERRING') {
      throw new Error(`Cannot acknowledge chunk in phase ${this._phase}`);
    }

    const { state: sellerState } = sellerSignedState;

    // Validate transition from our latest state
    const latest = this.getLatestState();
    const prevState = latest ? latest.state : this._setupStates[3];
    if (!validTransition(prevState, sellerState)) {
      throw new Error(
        `Invalid transition: turnNum ${prevState.turnNum} -> ${sellerState.turnNum}`,
      );
    }

    // Store the seller's state
    this._pushState(sellerSignedState);

    // Create and sign the ACK
    const ackState = createAckState(sellerState);
    const signedAck = await this._signState(ackState);
    this._pushState(signedAck);
    await this._persist();

    return signedAck;
  }

  // -------------------------------------------------------
  // Game phase: Receive state from peer
  // -------------------------------------------------------

  /**
   * Handle any signed GAME state received from the peer.
   * Validates the transition and stores it.
   *
   * @param {object} signedState
   */
  async onGameStateReceived(signedState) {
    const latest = this.getLatestState();
    const prevState = latest ? latest.state : this._setupStates[3];

    if (!validTransition(prevState, signedState.state)) {
      console.warn(
        '[ChannelManager] Invalid game state received, turnNum:',
        signedState.state.turnNum,
      );
      throw new Error('Invalid state transition');
    }

    this._pushState(signedState);
    await this._persist();
    this._emit('stateReceived', signedState);
  }

  // -------------------------------------------------------
  // Conclude (cooperative close)
  // -------------------------------------------------------

  /**
   * Initiate cooperative close by creating and signing CONCLUDE states.
   *
   * @returns {Promise<object>} first signed conclude state to send to peer
   */
  async initiateConclude() {
    const latest = this.getLatestState();
    const prevState = latest
      ? latest.state
      : (this._setupStates[3] || this._setupStates[0]);

    const [conclude1, conclude2] = createConcludeStates(prevState);

    // Sign the conclude state that matches OUR turn parity.
    // Even turnNum = seller signs, odd turnNum = buyer signs.
    const isSeller = this._role === 'seller';
    const myState = (conclude1.turnNum % 2 === 0) === isSeller ? conclude1 : conclude2;
    const signed = await this._signState(myState);

    this._concludeStates = (myState === conclude1)
      ? { state0: signed, state1: null }
      : { state0: null, state1: signed };
    this._pushState(signed);
    this._setPhase('CONCLUDING');
    await this._persist();

    return signed;
  }

  /**
   * Handle a CONCLUDE state received from the peer.
   * If we have both conclude states, submit on-chain.
   *
   * @param {object} signedState - peer's signed CONCLUDE state
   * @returns {Promise<{finalized: boolean, txHash?: string}>}
   */
  async onConcludeReceived(signedState) {
    if (signedState.state.stateType !== StateType.CONCLUDE) {
      throw new Error('Expected CONCLUDE state');
    }

    this._pushState(signedState);

    if (this._phase !== 'CONCLUDING') {
      // We're the responder — sign the OTHER conclude state
      const peerTurnNum = signedState.state.turnNum;

      // Determine which turnNum we should sign
      // If peer signed an even turnNum (seller's turn), we sign odd (buyer's turn), and vice versa
      const myTurnNum = (peerTurnNum % 2 === 0)
        ? peerTurnNum + 1  // peer signed even, we sign odd
        : peerTurnNum - 1; // peer signed odd, we sign even

      const myState = {
        ...signedState.state,
        turnNum: myTurnNum,
      };
      const signed = await this._signState(myState);
      this._pushState(signed);

      // Order: state0 has the lower turnNum
      if (myTurnNum < peerTurnNum) {
        this._concludeStates = { state0: signed, state1: signedState };
      } else {
        this._concludeStates = { state0: signedState, state1: signed };
      }
      this._setPhase('CONCLUDING');
    } else {
      // We're the initiator — peer sent their response
      if (this._concludeStates) {
        // Fill in whichever slot is empty
        if (!this._concludeStates.state0) {
          this._concludeStates.state0 = signedState;
        } else if (!this._concludeStates.state1) {
          this._concludeStates.state1 = signedState;
        }
      }
    }

    // Submit on-chain if we have both
    if (this._concludeStates?.state0 && this._concludeStates?.state1) {
      try {
        // Order by turnNum
        const states = [this._concludeStates.state0, this._concludeStates.state1]
          .sort((a, b) => a.state.turnNum - b.state.turnNum);

        const txHash = await this._chain.conclude(states);

        // Auto-withdraw after conclude — skip if buyer has zero balance
        const lastState = this._stateHistory[this._stateHistory.length - 1]?.state;
        const buyerBalance = lastState?.buyerBalance ?? 0n;
        if (BigInt(buyerBalance) > 0n) {
          try {
            await this._chain.withdraw(this._channelId);
          } catch (e) {
            console.warn('[ChannelManager] Auto-withdraw failed:', e.message);
          }
        } else {
          console.log('[ChannelManager] Skipping buyer withdraw — zero balance');
        }

        this._setPhase('CONCLUDED');
        await this._persist();
        this._emit('concluded', { channelId: this._channelId, txHash });

        return { finalized: true, txHash };
      } catch (err) {
        console.error('[ChannelManager] Conclude tx failed:', err);
        throw err;
      }
    }

    await this._persist();
    return { finalized: false };
  }

  // -------------------------------------------------------
  // Cancel flow: cooperative conclude → forceMove fallback
  // -------------------------------------------------------

  /**
   * Cancel the channel: try cooperative conclude first, fall back to forceMove.
   *
   * @param {Function} sendConcludeFn - async fn(signedConclude) that sends CONCLUDE to peer,
   *   returns the peer's signed CONCLUDE state or null if no response within timeout.
   * @param {object} [disputeHandler] - DisputeHandler instance to hand off to on forceMove
   * @returns {Promise<{method: string, txHash?: string}>}
   *   method: 'conclude' | 'forceMove'
   */
  async cancelChannel(sendConcludeFn, disputeHandler) {
    if (this._phase !== 'TRANSFERRING' && this._phase !== 'FUNDING_CONFIRMED') {
      throw new Error(`Cannot cancel in phase ${this._phase}`);
    }

    // 1. Try cooperative conclude
    this._emit('cancelStatus', { status: 'closing' });
    const signedConclude = await this.initiateConclude();

    try {
      const peerConclude = await sendConcludeFn(signedConclude);
      if (peerConclude) {
        // Peer responded — submit conclude + withdraw on-chain (1 prompt)
        const result = await this.onConcludeReceived(peerConclude);
        if (result.finalized) {
          return { method: 'conclude', txHash: result.txHash };
        }
      }
    } catch (err) {
      console.warn('[ChannelManager] Cooperative conclude failed:', err.message);
    }

    // 2. No response or failed — fall back to forceMove
    this._emit('cancelStatus', { status: 'disputing' });

    // Build forceMove from the two most recent consecutive GAME states.
    // Exclude any CONCLUDE states that initiateConclude may have pushed —
    // the peer's matching CONCLUDE was never received, so including ours
    // would create a turnNum gap (e.g. 21 → 23 instead of 20 → 21).
    const history = this.getStateHistory()
      .filter(s => s.state.stateType !== StateType.CONCLUDE);
    let forceMoveStates;
    if (history.length >= 2) {
      forceMoveStates = [history[history.length - 2], history[history.length - 1]];
    } else if (history.length === 1 && this._signedSetupStates.length >= 4) {
      // Use last setup state + first game state
      const lastSetup = this._signedSetupStates[this._signedSetupStates.length - 1];
      forceMoveStates = [lastSetup, history[0]];
    } else {
      // Use setup states 2 and 3 (both parties' final setup confirmations)
      const s2 = this._signedSetupStates.find(s => s.state.turnNum === 2);
      const s3 = this._signedSetupStates.find(s => s.state.turnNum === 3);
      if (!s2 || !s3) {
        throw new Error('Insufficient state history for forceMove');
      }
      forceMoveStates = [s2, s3];
    }

    const txHash = await this._chain.forceMove(forceMoveStates, '0x');
    this._setPhase('CHALLENGED');
    await this._persist();

    // Hand off to DisputeHandler
    if (disputeHandler) {
      disputeHandler.configure(this._channelId, this._stateHistory, this._channelConfig);
      disputeHandler.watchChannel(this._channelId);
    }

    this._emit('forceMoveSubmitted', { channelId: this._channelId, txHash });

    return { method: 'forceMove', txHash };
  }

  // -------------------------------------------------------
  // Dispute handling
  // -------------------------------------------------------

  /**
   * Handle a challenge detected on-chain.
   * Attempts to respond automatically:
   *   1. Refute if we hold a higher turnNum state signed by the challenger
   *   2. Respond with a valid next state
   *   3. Conclude if we have a conclusion proof
   *
   * @param {object} challengeInfo - { channelId, turnNum, expiry, challengeState }
   * @returns {Promise<{action: string, txHash?: string}>}
   */
  async handleChallenge(challengeInfo) {
    this._setPhase('CHALLENGED');
    this._emit('challengeDetected', challengeInfo);

    const challengeTurnNum = challengeInfo.turnNum;

    // 1. Try refute: find a state with higher turnNum signed by the challenger
    const higherState = this._stateHistory.find(
      s => s.state.turnNum > challengeTurnNum,
    );
    if (higherState) {
      try {
        const txHash = await this._chain.refute(higherState);
        this._setPhase('TRANSFERRING');
        await this._persist();
        return { action: 'refuted', txHash };
      } catch (e) {
        console.warn('[ChannelManager] Refute failed:', e.message);
      }
    }

    // 2. Try respond with move
    if (challengeInfo.challengeState) {
      const latest = this.getLatestState();
      if (latest && latest.state.turnNum === challengeTurnNum + 1) {
        try {
          const txHash = await this._chain.respondWithMove(
            challengeInfo.challengeState,
            latest,
          );
          this._setPhase('TRANSFERRING');
          await this._persist();
          return { action: 'responded', txHash };
        } catch (e) {
          console.warn('[ChannelManager] RespondWithMove failed:', e.message);
        }
      }
    }

    // 3. Try conclude
    if (this._concludeStates?.state0 && this._concludeStates?.state1) {
      try {
        const states = [this._concludeStates.state0, this._concludeStates.state1]
          .sort((a, b) => a.state.turnNum - b.state.turnNum);
        const txHash = await this._chain.conclude(states);
        this._setPhase('CONCLUDED');
        await this._persist();
        return { action: 'concluded', txHash };
      } catch (e) {
        console.warn('[ChannelManager] Conclude during challenge failed:', e.message);
      }
    }

    // 4. No automatic response possible; wait for timeout
    console.warn('[ChannelManager] No automatic challenge response available');
    await this._persist();
    return { action: 'waiting' };
  }

  // -------------------------------------------------------
  // Recovery
  // -------------------------------------------------------

  /**
   * Recover channel state from persistent store and chain.
   *
   * @param {string} channelId
   * @returns {Promise<boolean>} true if recovery succeeded
   */
  async recoverFromOffline(channelId) {
    const stored = await this._store.load(channelId);
    if (!stored) return false;

    this._channelId = channelId;
    this._channelConfig = stored.channelConfig;
    this._signedSetupStates = stored.signedSetupStates || [];
    this._stateHistory = stored.stateHistory || [];
    this._concludeStates = stored.concludeStates || null;
    this._phase = stored.phase || 'IDLE';

    // Rebuild setup states from config if available
    if (this._channelConfig) {
      this._setupStates = createSetupStates(this._channelConfig);
    }

    // Query chain for current status
    try {
      const onChain = await this._chain.getChannel(channelId);
      if (onChain.finalized) {
        this._setPhase('CONCLUDED');
        await this._persist();
        return true;
      }

      const challenge = await this._chain.getChallenge(channelId);
      if (challenge) {
        this._setPhase('CHALLENGED');
        this._emit('challengeDetected', {
          channelId,
          turnNum: challenge.turnNum,
          expiry: challenge.expiry,
        });
      }
    } catch (e) {
      console.warn('[ChannelManager] Chain query during recovery failed:', e.message);
    }

    await this._persist();
    return true;
  }

  // -------------------------------------------------------
  // Cleanup
  // -------------------------------------------------------

  async close() {
    if (this._channelId) {
      await this._store.delete(this._channelId);
    }
    this._phase = 'IDLE';
    this._channelId = null;
    this._stateHistory = [];
    this._listeners = {};
  }
}
