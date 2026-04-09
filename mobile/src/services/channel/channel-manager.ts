/**
 * Channel Manager (Mobile - ethers v5, TypeScript)
 *
 * Core state machine for the ForceMove payment channel protocol.
 * Orchestrates signing, chain interactions, and state persistence.
 *
 * Phase machine:
 *   IDLE -> SETUP_PROPOSED -> SETUP_AGREED -> FUNDING_CONFIRMED
 *     -> TRANSFERRING -> CONCLUDING -> CONCLUDED
 *   TRANSFERRING -> CHALLENGED -> (auto-respond) or ABORTING
 */
import { BigNumber } from 'ethers';
import { DATA_TRANSFER_ADJUDICATOR_ADDRESS } from '../../config/contracts';
import type { ISigner } from '../signing/ethers5-signer';
import type {
  ChainAdapter,
  ChannelState,
  SignedState,
} from '../chain/chain-adapter';

// =========================================================
// Constants matching the contract exactly
// =========================================================

export enum StateType {
  SETUP = 0,
  GAME = 1,
  CONCLUDE = 2,
}

export type Phase =
  | 'IDLE'
  | 'SETUP_PROPOSED'
  | 'SETUP_AGREED'
  | 'FUNDING_CONFIRMED'
  | 'TRANSFERRING'
  | 'CONCLUDING'
  | 'CONCLUDED'
  | 'CHALLENGED'
  | 'ABORTING';

export type Role = 'seller' | 'buyer';

export interface ChannelConfig {
  seller: string;
  buyer: string;
  channelNonce: number;
  totalChunks: number;
  pricePerChunk: string | bigint;
  datasetId: string;
  challengeDuration?: number;
}

export interface ChallengeInfo {
  channelId: string;
  turnNum: number;
  expiry: number;
  challengeState?: ChannelState;
}

interface ChannelStore {
  save(channelId: string, data: any): Promise<void>;
  load(channelId: string): Promise<any | null>;
  delete(channelId: string): Promise<void>;
}

const ZERO_BYTES32 = '0x' + '0'.repeat(64);

// =========================================================
// EIP-712 constants (must match contract: EIP712("Redatium", "1"))
// =========================================================

function getEIP712Domain(): Record<string, unknown> {
  return {
    name: 'Redatium',
    version: '1',
    chainId: 11155111, // Sepolia
    verifyingContract: DATA_TRANSFER_ADJUDICATOR_ADDRESS,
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
 * Uses ethers v5 utilities.
 */
function computeChannelId(
  seller: string,
  buyer: string,
  nonce: number,
): string {
  const { utils } = require('ethers');
  return utils.keccak256(
    utils.solidityPack(
      ['address', 'address', 'uint256'],
      [seller, buyer, nonce],
    ),
  );
}

// =========================================================
// Transition validators (mirrors contract's _validTransition)
// =========================================================

function validTransition(from: ChannelState, to: ChannelState): boolean {
  if (to.channelId !== from.channelId) return false;
  if (to.turnNum !== from.turnNum + 1) return false;
  if (to.totalChunks !== from.totalChunks) return false;
  if (
    BigInt(to.pricePerChunk) !== BigInt(from.pricePerChunk)
  ) return false;
  if (to.datasetId !== from.datasetId) return false;
  if (
    BigInt(to.sellerBalance) + BigInt(to.buyerBalance) !==
    BigInt(from.sellerBalance) + BigInt(from.buyerBalance)
  ) return false;

  switch (Number(from.stateType)) {
    case StateType.SETUP:
      return validSetupTransition(from, to);
    case StateType.GAME:
      return validGameTransition(from, to);
    case StateType.CONCLUDE:
      return (
        Number(to.stateType) === StateType.CONCLUDE &&
        BigInt(to.sellerBalance) === BigInt(from.sellerBalance) &&
        BigInt(to.buyerBalance) === BigInt(from.buyerBalance)
      );
    default:
      return false;
  }
}

function validSetupTransition(from: ChannelState, to: ChannelState): boolean {
  if (Number(to.stateType) === StateType.CONCLUDE) {
    return (
      BigInt(to.sellerBalance) === BigInt(from.sellerBalance) &&
      BigInt(to.buyerBalance) === BigInt(from.buyerBalance)
    );
  }
  if (to.turnNum <= 3) {
    if (Number(to.stateType) !== StateType.SETUP) return false;
    if (
      BigInt(to.sellerBalance) !== BigInt(from.sellerBalance) ||
      BigInt(to.buyerBalance) !== BigInt(from.buyerBalance)
    ) return false;
    return true;
  }
  if (from.turnNum !== 3) return false;
  if (Number(to.stateType) !== StateType.GAME) return false;
  return true;
}

function validGameTransition(from: ChannelState, to: ChannelState): boolean {
  if (Number(to.stateType) === StateType.CONCLUDE) {
    return (
      BigInt(to.sellerBalance) === BigInt(from.sellerBalance) &&
      BigInt(to.buyerBalance) === BigInt(from.buyerBalance)
    );
  }
  if (Number(to.stateType) !== StateType.GAME) return false;

  if (to.turnNum % 2 === 0) {
    // Seller's turn: deliver chunk
    if (to.chunkIndex !== from.chunkIndex + 1) return false;
    if (to.chunkHash === ZERO_BYTES32) return false;
    if (
      BigInt(to.sellerBalance) !==
      BigInt(from.sellerBalance) + BigInt(from.pricePerChunk)
    ) return false;
    return true;
  } else {
    // Buyer's turn: ACK
    if (to.chunkIndex !== from.chunkIndex) return false;
    if (
      BigInt(to.sellerBalance) !== BigInt(from.sellerBalance) ||
      BigInt(to.buyerBalance) !== BigInt(from.buyerBalance)
    ) return false;
    if (to.chunkHash !== from.chunkHash) return false;
    return true;
  }
}

// =========================================================
// State builders
// =========================================================

function createSetupStates(cfg: ChannelConfig): ChannelState[] {
  const channelId = computeChannelId(cfg.seller, cfg.buyer, cfg.channelNonce);
  const buyerBalance = (
    BigInt(cfg.totalChunks) * BigInt(cfg.pricePerChunk)
  ).toString();

  const states: ChannelState[] = [];
  for (let i = 0; i < 4; i++) {
    states.push({
      channelId,
      stateType: StateType.SETUP,
      turnNum: i,
      sellerBalance: '0',
      buyerBalance,
      chunkHash: ZERO_BYTES32,
      chunkIndex: 0,
      totalChunks: cfg.totalChunks,
      pricePerChunk: cfg.pricePerChunk.toString(),
      datasetId: cfg.datasetId,
    });
  }
  return states;
}

function createGameState(prev: ChannelState, chunkHash: string): ChannelState {
  return {
    channelId: prev.channelId,
    stateType: StateType.GAME,
    turnNum: prev.turnNum + 1,
    sellerBalance: (
      BigInt(prev.sellerBalance) + BigInt(prev.pricePerChunk)
    ).toString(),
    buyerBalance: (
      BigInt(prev.buyerBalance) - BigInt(prev.pricePerChunk)
    ).toString(),
    chunkHash,
    chunkIndex: prev.chunkIndex + 1,
    totalChunks: prev.totalChunks,
    pricePerChunk: prev.pricePerChunk,
    datasetId: prev.datasetId,
  };
}

function createAckState(prev: ChannelState): ChannelState {
  return {
    channelId: prev.channelId,
    stateType: StateType.GAME,
    turnNum: prev.turnNum + 1,
    sellerBalance: prev.sellerBalance,
    buyerBalance: prev.buyerBalance,
    chunkHash: prev.chunkHash,
    chunkIndex: prev.chunkIndex,
    totalChunks: prev.totalChunks,
    pricePerChunk: prev.pricePerChunk,
    datasetId: prev.datasetId,
  };
}

function createConcludeStates(
  prev: ChannelState,
): [ChannelState, ChannelState] {
  const conclude1: ChannelState = {
    channelId: prev.channelId,
    stateType: StateType.CONCLUDE,
    turnNum: prev.turnNum + 1,
    sellerBalance: prev.sellerBalance,
    buyerBalance: prev.buyerBalance,
    chunkHash: prev.chunkHash,
    chunkIndex: prev.chunkIndex,
    totalChunks: prev.totalChunks,
    pricePerChunk: prev.pricePerChunk,
    datasetId: prev.datasetId,
  };
  const conclude2: ChannelState = {
    ...conclude1,
    turnNum: prev.turnNum + 2,
  };
  return [conclude1, conclude2];
}

// =========================================================
// Channel Manager
// =========================================================

type Listener = (data: any) => void;

export class ChannelManager {
  private _signer: ISigner;
  private _localSigner: ISigner | null = null; // ephemeral key for game-phase signing
  private _chain: ChainAdapter;
  private _store: ChannelStore;
  private _challengeDuration: number;
  private _ringBufferSize: number;
  private _phase: Phase = 'IDLE';
  private _channelId: string | null = null;
  private _channelConfig: ChannelConfig | null = null;
  private _setupStates: ChannelState[] = [];
  private _signedSetupStates: SignedState[] = [];
  private _stateHistory: SignedState[] = [];
  private _role: Role | null = null;
  private _concludeStates: { state0: SignedState | null; state1: SignedState | null } | null = null;
  private _listeners: Record<string, Listener[]> = {};

  constructor(
    signer: ISigner,
    chainAdapter: ChainAdapter,
    store: ChannelStore,
    options: { challengeDuration?: number; ringBufferSize?: number } = {},
  ) {
    this._signer = signer;
    this._chain = chainAdapter;
    this._store = store;
    this._challengeDuration = options.challengeDuration || 86400;
    this._ringBufferSize = options.ringBufferSize || 10;
  }

  // -------------------------------------------------------
  // Event emitter (minimal)
  // -------------------------------------------------------

  on(event: string, fn: Listener): void {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
  }

  private _emit(event: string, data: any): void {
    (this._listeners[event] || []).forEach(fn => fn(data));
  }

  // -------------------------------------------------------
  // Getters
  // -------------------------------------------------------

  getPhase(): Phase {
    return this._phase;
  }

  getChannelId(): string | null {
    return this._channelId;
  }

  getLatestState(): SignedState | null {
    return this._stateHistory.length > 0
      ? this._stateHistory[this._stateHistory.length - 1]
      : null;
  }

  getStateHistory(): SignedState[] {
    return [...this._stateHistory];
  }

  // -------------------------------------------------------
  // Phase transitions
  // -------------------------------------------------------

  private _setPhase(phase: Phase): void {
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
  setLocalSigner(signer: ISigner): void {
    this._localSigner = signer;
    console.log('[ChannelManager] Local signer set for off-chain game states');
  }

  getLocalSignerAddress(): string | null {
    return this._localSigner ? (this._localSigner as any).address || null : null;
  }

  private async _signState(state: ChannelState): Promise<SignedState> {
    // Only SETUP uses MetaMask wallet (1 popup at channel open).
    // GAME and CONCLUDE use ephemeral key (registered as delegate on-chain).
    const signer = (state.stateType === StateType.SETUP)
      ? this._signer
      : (this._localSigner || this._signer);
    const isLocal = signer === this._localSigner;

    const domain = getEIP712Domain();
    const value: Record<string, unknown> = {
      channelId: state.channelId,
      stateType: state.stateType,
      turnNum: state.turnNum,
      sellerBalance: state.sellerBalance.toString(),
      buyerBalance: state.buyerBalance.toString(),
      chunkHash: state.chunkHash,
      chunkIndex: state.chunkIndex,
      totalChunks: state.totalChunks,
      pricePerChunk: state.pricePerChunk.toString(),
      datasetId: state.datasetId,
    };
    if (isLocal) {
      console.log('[ChannelManager] Signing turnNum', state.turnNum, 'locally (off-chain)');
    } else {
      console.log('[ChannelManager] _signState turnNum:', state.turnNum, 'channelId:', state.channelId);
      console.log('[ChannelManager] EIP-712 domain:', JSON.stringify(domain));
      console.log('[ChannelManager] EIP-712 value:', JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v));
    }
    try {
      const sig = await signer.signTypedData(
        domain,
        CHANNEL_STATE_TYPES,
        value,
      );
      if (!isLocal) {
        console.log('[ChannelManager] Signature received, length:', sig?.length);
      }
      return { state, signature: sig };
    } catch (err: any) {
      console.error('[ChannelManager] signTypedData FAILED:', err.message);
      throw err;
    }
  }

  // -------------------------------------------------------
  // Ring buffer management
  // -------------------------------------------------------

  private _pushState(signedState: SignedState): void {
    this._stateHistory.push(signedState);
    if (this._stateHistory.length > this._ringBufferSize) {
      this._stateHistory.shift();
    }
  }

  // -------------------------------------------------------
  // Persistence
  // -------------------------------------------------------

  private async _persist(): Promise<void> {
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

  async openChannel(
    channelConfig: ChannelConfig,
    role: Role,
  ): Promise<{ channelId: string; signedState: SignedState; setupStates: ChannelState[] }> {
    this._role = role;
    this._channelConfig = channelConfig;
    this._stateHistory = [];
    this._concludeStates = null;
    const setupStates = createSetupStates(channelConfig);
    this._setupStates = setupStates;
    this._channelId = setupStates[0].channelId;

    // Seller signs turnNum 0 (one MetaMask approval), buyer signs turnNum 1.
    // Only one signature per side is needed — fundChannel only uses turnNum 0 and 1.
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

  async onSetupStateReceived(
    signedState: SignedState,
    role: Role,
  ): Promise<{ complete: boolean; signedState?: SignedState }> {
    const { state } = signedState;

    if (Number(state.stateType) !== StateType.SETUP) {
      throw new Error(
        `Expected SETUP state, got stateType=${state.stateType}`,
      );
    }
    if (this._channelId && state.channelId !== this._channelId) {
      throw new Error('Channel ID mismatch');
    }

    const existing = this._signedSetupStates.find(
      s => s.state.turnNum === state.turnNum,
    );
    if (!existing) {
      this._signedSetupStates.push(signedState);
    }

    if (!this._channelId) {
      this._channelId = state.channelId;
    }

    const myTurnNums = role === 'seller' ? [0, 2] : [1, 3];
    let counterSigned: SignedState | undefined;

    for (const tn of myTurnNums) {
      const alreadySigned = this._signedSetupStates.find(
        s => s.state.turnNum === tn,
      );
      if (!alreadySigned && this._setupStates[tn]) {
        const signed = await this._signState(this._setupStates[tn]);
        this._signedSetupStates.push(signed);
        counterSigned = signed;
      }
    }

    const complete = this._signedSetupStates.length >= 4;
    if (complete) {
      this._setPhase('SETUP_AGREED');
    }

    await this._persist();
    return { complete, signedState: counterSigned };
  }

  // -------------------------------------------------------
  // Lifecycle: Fund channel (buyer only)
  // -------------------------------------------------------

  async fundChannel(value: BigNumber): Promise<string> {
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
    );

    this._setPhase('FUNDING_CONFIRMED');
    await this._persist();
    this._emit('funded', { channelId: this._channelId, txHash });

    return txHash;
  }

  async onFundingConfirmed(): Promise<void> {
    if (this._phase === 'SETUP_AGREED') {
      this._setPhase('FUNDING_CONFIRMED');
      await this._persist();
    }
  }

  /**
   * Force the phase to SETUP_AGREED with only 2 signed states (turnNum 0 + 1).
   * Used when only one MetaMask signature per side is possible via WalletConnect.
   * fundChannel only needs turnNum 0 and 1 for the on-chain deposit.
   */
  forceSetupAgreed(): void {
    if (this._signedSetupStates.length >= 1) {
      this._setPhase('SETUP_AGREED');
    }
  }

  async startTransferring(): Promise<void> {
    if (this._phase !== 'FUNDING_CONFIRMED') {
      throw new Error(`Cannot start transferring in phase ${this._phase}`);
    }
    this._setPhase('TRANSFERRING');
    await this._persist();
  }

  // -------------------------------------------------------
  // Game phase: Deliver chunk (seller)
  // -------------------------------------------------------

  async deliverChunk(chunkHash: string): Promise<SignedState> {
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

  async acknowledgeChunk(sellerSignedState: SignedState): Promise<SignedState> {
    if (this._phase !== 'TRANSFERRING') {
      throw new Error(`Cannot acknowledge chunk in phase ${this._phase}`);
    }

    const { state: sellerState } = sellerSignedState;

    const latest = this.getLatestState();
    const prevState = latest ? latest.state : this._setupStates[3];
    if (!validTransition(prevState, sellerState)) {
      throw new Error(
        `Invalid transition: turnNum ${prevState.turnNum} -> ${sellerState.turnNum}`,
      );
    }

    this._pushState(sellerSignedState);

    const ackState = createAckState(sellerState);
    const signedAck = await this._signState(ackState);
    this._pushState(signedAck);
    await this._persist();

    return signedAck;
  }

  // -------------------------------------------------------
  // Game phase: Receive state from peer
  // -------------------------------------------------------

  async onGameStateReceived(signedState: SignedState): Promise<void> {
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

  async initiateConclude(): Promise<SignedState> {
    const latest = this.getLatestState();
    const prevState = latest
      ? latest.state
      : this._setupStates[3] || this._setupStates[0];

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

  async onConcludeReceived(
    signedState: SignedState,
  ): Promise<{ finalized: boolean; txHash?: string }> {
    if (Number(signedState.state.stateType) !== StateType.CONCLUDE) {
      throw new Error('Expected CONCLUDE state');
    }

    this._pushState(signedState);

    if (this._phase !== 'CONCLUDING') {
      // We're the responder — sign the OTHER conclude state
      const peerTurnNum = signedState.state.turnNum;
      const isSeller = this._role === 'seller';

      // Determine which turnNum we should sign
      // If peer signed an even turnNum (seller's turn), we sign odd (buyer's turn), and vice versa
      const myTurnNum = (peerTurnNum % 2 === 0)
        ? peerTurnNum + 1  // peer signed even, we sign odd
        : peerTurnNum - 1; // peer signed odd, we sign even

      const myState: ChannelState = {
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
        const peerTurnNum = signedState.state.turnNum;
        // Fill in whichever slot is empty
        if (!this._concludeStates.state0) {
          this._concludeStates.state0 = signedState;
        } else if (!this._concludeStates.state1) {
          this._concludeStates.state1 = signedState;
        }
      }
    }

    if (this._concludeStates?.state0 && this._concludeStates?.state1) {
      this._setPhase('CONCLUDED');
      await this._persist();
      this._emit('concluded', {
        channelId: this._channelId,
        concludeStates: this._concludeStates,
      });
      return { finalized: true };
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
   * @param sendConcludeFn - async fn that sends CONCLUDE to peer and returns
   *   the peer's signed CONCLUDE state, or null if no response within timeout.
   * @param disputeHandler - DisputeHandler instance to hand off to on forceMove
   * @returns method used ('conclude' | 'forceMove') and the tx hash
   */
  async cancelChannel(
    sendConcludeFn: (signedConclude: SignedState) => Promise<SignedState | null>,
    disputeHandler?: { configure: Function; watchChannel: Function },
  ): Promise<{ method: string; txHash?: string }> {
    if (this._phase !== 'TRANSFERRING' && this._phase !== 'FUNDING_CONFIRMED') {
      throw new Error(`Cannot cancel in phase ${this._phase}`);
    }

    // 1. Try cooperative conclude
    this._emit('cancelStatus', { status: 'closing' });
    const signedConclude = await this.initiateConclude();

    try {
      const peerConclude = await sendConcludeFn(signedConclude);
      if (peerConclude) {
        const result = await this.onConcludeReceived(peerConclude);
        if (result.finalized) {
          return { method: 'conclude', txHash: result.txHash };
        }
      }
    } catch (e: any) {
      console.warn('[ChannelManager] Cooperative conclude failed:', e.message);
    }

    // 2. No response or failed — fall back to forceMove
    this._emit('cancelStatus', { status: 'disputing' });

    // Exclude CONCLUDE states — initiateConclude pushed ours but the peer's
    // matching CONCLUDE was never received, creating a turnNum gap.
    const history = this.getStateHistory()
      .filter(s => s.state.stateType !== StateType.CONCLUDE);
    let forceMoveStates: [SignedState, SignedState];
    if (history.length >= 2) {
      forceMoveStates = [history[history.length - 2], history[history.length - 1]];
    } else if (history.length === 1 && this._signedSetupStates.length >= 4) {
      const lastSetup = this._signedSetupStates[this._signedSetupStates.length - 1];
      forceMoveStates = [lastSetup, history[0]];
    } else {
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

  async handleChallenge(
    challengeInfo: ChallengeInfo,
  ): Promise<{ action: string; txHash?: string }> {
    this._setPhase('CHALLENGED');
    this._emit('challengeDetected', challengeInfo);

    const challengeTurnNum = challengeInfo.turnNum;

    // 1. Try refute
    const higherState = this._stateHistory.find(
      s => s.state.turnNum > challengeTurnNum,
    );
    if (higherState) {
      try {
        const txHash = await this._chain.refute(higherState);
        this._setPhase('TRANSFERRING');
        await this._persist();
        return { action: 'refuted', txHash };
      } catch (e: any) {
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
        } catch (e: any) {
          console.warn('[ChannelManager] RespondWithMove failed:', e.message);
        }
      }
    }

    // 3. Try conclude
    if (this._concludeStates?.state0 && this._concludeStates?.state1) {
      try {
        const states: [SignedState, SignedState] = [
          this._concludeStates.state0,
          this._concludeStates.state1,
        ].sort((a, b) => a.state.turnNum - b.state.turnNum) as [
          SignedState,
          SignedState,
        ];
        const txHash = await this._chain.conclude(states);
        this._setPhase('CONCLUDED');
        await this._persist();
        return { action: 'concluded', txHash };
      } catch (e: any) {
        console.warn(
          '[ChannelManager] Conclude during challenge failed:',
          e.message,
        );
      }
    }

    console.warn('[ChannelManager] No automatic challenge response available');
    await this._persist();
    return { action: 'waiting' };
  }

  // -------------------------------------------------------
  // Recovery
  // -------------------------------------------------------

  async recoverFromOffline(channelId: string): Promise<boolean> {
    const stored = await this._store.load(channelId);
    if (!stored) return false;

    this._channelId = channelId;
    this._channelConfig = stored.channelConfig;
    this._signedSetupStates = stored.signedSetupStates || [];
    this._stateHistory = stored.stateHistory || [];
    this._concludeStates = stored.concludeStates || null;
    this._phase = stored.phase || 'IDLE';

    if (this._channelConfig) {
      this._setupStates = createSetupStates(this._channelConfig);
    }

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
    } catch (e: any) {
      console.warn(
        '[ChannelManager] Chain query during recovery failed:',
        e.message,
      );
    }

    await this._persist();
    return true;
  }

  // -------------------------------------------------------
  // Cleanup
  // -------------------------------------------------------

  async close(): Promise<void> {
    if (this._channelId) {
      await this._store.delete(this._channelId);
    }
    this._phase = 'IDLE';
    this._channelId = null;
    this._stateHistory = [];
    this._listeners = {};
  }
}
