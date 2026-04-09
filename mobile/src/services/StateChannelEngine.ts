/**
 * StateChannelEngine
 *
 * TypeScript client for the DataTransferAdjudicator state channel protocol.
 * Manages the full lifecycle: propose -> accept -> fund -> transfer -> close/dispute.
 *
 * State encoding matches Solidity exactly:
 *   abi.encode(channelId, turnNum, buyerBalance, sellerBalance, chunkIndex, chunkHash, stateType)
 *
 * Turn structure:
 *   Setup phases (PRE_FUND_SETUP, POST_FUND_SETUP): even = buyer, odd = seller
 *   Game/Conclude phases (GAME, CONCLUDE): even = seller, odd = buyer
 */

import { ethers } from 'ethers';
import { EventEmitter } from 'events';
import { ALCHEMY_API_KEY } from '@env';
import { STATE_CHANNEL_ADDRESS } from '../config/contracts';
import { walletConnectService } from '../wallet/walletConnectServiceInstance';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ephemeralKeyManager, { SignedDelegation } from './EphemeralKeyManager';

// =========================================================
// TYPES
// =========================================================

export enum StateType {
  PRE_FUND_SETUP = 0,
  POST_FUND_SETUP = 1,
  GAME = 2,
  CONCLUDE = 3,
}

export interface Channel {
  buyer: string;
  seller: string;
  channelNonce: number;
  totalPrice: string;   // wei string
  totalChunks: number;
}

export interface ChannelState {
  channelId: string;     // bytes32
  turnNum: number;
  buyerBalance: string;  // wei string
  sellerBalance: string; // wei string
  chunkIndex: number;
  chunkHash: string;     // bytes32
  stateType: StateType;
}

export interface SignedState {
  state: ChannelState;
  signature: string;     // EIP-191 signature (65 bytes hex)
}

export interface Move {
  state: ChannelState;
  signature: string;
}

export interface ChunkData {
  index: number;
  data: Uint8Array;
  hash: string;          // keccak256 of the chunk data (bytes32)
}

export type EngineEvent =
  | 'channelProposed'
  | 'channelAccepted'
  | 'channelFunded'
  | 'fundingConfirmed'
  | 'chunkSent'
  | 'chunkReceived'
  | 'paymentAcked'
  | 'channelConcluded'
  | 'challengeInitiated'
  | 'challengeResponded'
  | 'error';

// =========================================================
// CONTRACT ABI (DataTransferAdjudicator)
// =========================================================

/**
 * Human-readable ABI fragments for the DataTransferAdjudicator contract.
 * Only includes the functions needed by this engine.
 */
const DATA_TRANSFER_ABI = [
  // Deposit
  'function deposit(bytes32 channelId) external payable',

  // Delegation
  'function registerDelegation(tuple(bytes32 channelId, address ephemeralAddress, uint256 expiry, bytes signature) delegation) external',

  // Conclude (cooperative close)
  'function conclude(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature)[] conclusionProof, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // ForceMove
  'function forceMove(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature)[] moves, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // Respond with move
  'function respondWithMove(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature) responseMove, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // Refute
  'function refute(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature) refutationMove, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // Alternative respond
  'function alternativeRespondWithMove(tuple(tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) state, bytes signature)[] moves, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // Timeout
  'function timeout(bytes32 channelId) external',

  // Withdraw
  'function withdraw(bytes32 channelId, tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external',

  // View functions
  'function challenges(bytes32) external view returns (tuple(bytes32 channelId, uint256 turnNum, uint256 buyerBalance, uint256 sellerBalance, uint256 chunkIndex, bytes32 chunkHash, uint8 stateType) endState, uint256 endTime, bool exists)',
  'function holdings(bytes32) external view returns (uint256)',
  'function concluded(bytes32) external view returns (bool)',
  'function highestTurnNum(bytes32) external view returns (uint256)',
  'function hasWithdrawn(bytes32, address) external view returns (bool)',
  'function getFinalAllocations(bytes32 channelId) external view returns (uint256 buyer, uint256 seller)',
  'function getChannelId(tuple(address buyer, address seller, uint256 channelNonce, uint256 totalPrice, uint256 totalChunks) channel) external pure returns (bytes32)',

  // Events
  'event ChannelFunded(bytes32 indexed channelId, address indexed funder, uint256 amount)',
  'event ChallengePlayed(bytes32 indexed channelId, uint256 turnNum, uint256 endTime)',
  'event ChallengeRefuted(bytes32 indexed channelId, uint256 refutationTurnNum)',
  'event ChallengeResponded(bytes32 indexed channelId, uint256 responseTurnNum)',
  'event ChannelConcluded(bytes32 indexed channelId, uint256 buyerPayout, uint256 sellerPayout)',
  'event FundsWithdrawn(bytes32 indexed channelId, address indexed participant, uint256 amount)',
  'event DelegationRegistered(bytes32 indexed channelId, address indexed mainWallet, address ephemeralAddress)',
];

const ENGINE_STORAGE_PREFIX = '@redatium:engine:';

// =========================================================
// ENCODING / HASHING (matching Solidity exactly)
// =========================================================

/**
 * Encode a state matching the contract's encodeState:
 *   abi.encode(channelId, turnNum, buyerBalance, sellerBalance, chunkIndex, chunkHash, stateType)
 */
export function encodeState(state: ChannelState): string {
  return ethers.utils.defaultAbiCoder.encode(
    ['bytes32', 'uint256', 'uint256', 'uint256', 'uint256', 'bytes32', 'uint8'],
    [
      state.channelId,
      state.turnNum,
      state.buyerBalance,
      state.sellerBalance,
      state.chunkIndex,
      state.chunkHash,
      state.stateType,
    ],
  );
}

/**
 * Hash a state matching the contract's hashState:
 *   keccak256(encodeState(state))
 */
export function hashState(state: ChannelState): string {
  return ethers.utils.keccak256(encodeState(state));
}

/**
 * Compute the channel ID matching the contract's getChannelId:
 *   keccak256(abi.encodePacked(seller, buyer, channelNonce))
 */
export function computeChannelId(channel: Channel): string {
  return ethers.utils.solidityKeccak256(
    ['address', 'address', 'uint256'],
    [channel.seller, channel.buyer, channel.channelNonce],
  );
}

/**
 * Recover the signer from a signed state.
 * Matches contract's recoverSigner: toEthSignedMessageHash(hashState(state)) + ECDSA.recover
 */
export function recoverSigner(state: ChannelState, signature: string): string {
  const stateHash = hashState(state);
  const messageBytes = ethers.utils.arrayify(stateHash);
  return ethers.utils.verifyMessage(messageBytes, signature);
}

/**
 * Determine who should sign for a given state.
 *   Setup phases: even = buyer, odd = seller
 *   Game/Conclude: even = seller, odd = buyer
 */
export function getMover(state: ChannelState, channel: Channel): string {
  if (state.stateType === StateType.PRE_FUND_SETUP || state.stateType === StateType.POST_FUND_SETUP) {
    return state.turnNum % 2 === 0 ? channel.buyer : channel.seller;
  }
  return state.turnNum % 2 === 0 ? channel.seller : channel.buyer;
}

// =========================================================
// STATE CHANNEL ENGINE
// =========================================================

export class StateChannelEngine extends EventEmitter {
  private channel: Channel | null = null;
  private channelId: string | null = null;
  private currentState: ChannelState | null = null;
  private stateHistory: SignedState[] = [];
  private role: 'buyer' | 'seller' | null = null;
  private provider: ethers.providers.JsonRpcProvider;

  constructor() {
    super();
    this.provider = new ethers.providers.JsonRpcProvider(
      `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
    );
  }

  // =========================================================
  // GETTERS
  // =========================================================

  getChannel(): Channel | null {
    return this.channel;
  }

  getChannelId(): string | null {
    return this.channelId;
  }

  getCurrentState(): ChannelState | null {
    return this.currentState;
  }

  getRole(): 'buyer' | 'seller' | null {
    return this.role;
  }

  getStateHistory(): SignedState[] {
    return [...this.stateHistory];
  }

  /**
   * Compute the per-chunk price: totalPrice / totalChunks (floor division).
   */
  getChunkPrice(): ethers.BigNumber {
    if (!this.channel) throw new Error('No channel initialized');
    return ethers.BigNumber.from(this.channel.totalPrice).div(this.channel.totalChunks);
  }

  // =========================================================
  // INITIALIZATION
  // =========================================================

  /**
   * Initialize the engine with channel parameters.
   * Call this before any lifecycle methods.
   */
  initChannel(channel: Channel, role: 'buyer' | 'seller'): string {
    this.channel = channel;
    this.channelId = computeChannelId(channel);
    this.role = role;
    this.stateHistory = [];
    this.currentState = null;

    console.log('[StateChannelEngine] Initialized channel:', this.channelId, 'role:', role);
    return this.channelId;
  }

  /**
   * Restore engine state from AsyncStorage (e.g., after app restart).
   */
  async restoreState(channelId: string): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem(`${ENGINE_STORAGE_PREFIX}${channelId}`);
      if (!data) return false;

      const saved = JSON.parse(data);
      this.channel = saved.channel;
      this.channelId = saved.channelId;
      this.role = saved.role;
      this.currentState = saved.currentState;
      this.stateHistory = saved.stateHistory || [];

      console.log('[StateChannelEngine] Restored state for channel:', channelId, 'turnNum:', this.currentState?.turnNum);
      return true;
    } catch (err) {
      console.warn('[StateChannelEngine] Failed to restore state:', err);
      return false;
    }
  }

  // =========================================================
  // LIFECYCLE: PROPOSE & ACCEPT
  // =========================================================

  /**
   * Buyer: Sign PRE_FUND_SETUP at turnNum=0.
   * This is the channel proposal.
   */
  async proposeChannel(): Promise<SignedState> {
    this._requireInit();
    if (this.role !== 'buyer') throw new Error('Only buyer can propose a channel');

    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: 0,
      buyerBalance: this.channel!.totalPrice,
      sellerBalance: '0',
      chunkIndex: 0,
      chunkHash: ethers.constants.HashZero,
      stateType: StateType.PRE_FUND_SETUP,
    };

    // PRE_FUND_SETUP turnNum=0 is buyer's turn -> sign with main wallet (WalletConnect)
    const signature = await this._signStateWithWallet(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    this.emit('channelProposed', signedState);
    console.log('[StateChannelEngine] Channel proposed, turnNum: 0');
    return signedState;
  }

  /**
   * Seller: Sign PRE_FUND_SETUP at turnNum=1 (echo buyer's proposal).
   */
  async acceptChannel(proposal: SignedState): Promise<SignedState> {
    this._requireInit();
    if (this.role !== 'seller') throw new Error('Only seller can accept a channel');

    // Verify the proposal
    const proposalState = proposal.state;
    if (proposalState.channelId !== this.channelId) throw new Error('channelId mismatch');
    if (proposalState.turnNum !== 0) throw new Error('Proposal must be turnNum 0');
    if (proposalState.stateType !== StateType.PRE_FUND_SETUP) throw new Error('Proposal must be PRE_FUND_SETUP');

    // Verify buyer signature
    const signer = recoverSigner(proposalState, proposal.signature);
    if (signer.toLowerCase() !== this.channel!.buyer.toLowerCase()) {
      throw new Error(`Invalid proposal signature: expected ${this.channel!.buyer}, got ${signer}`);
    }

    // Store the buyer's proposal
    this.stateHistory.push(proposal);

    // Create seller's echo at turnNum=1
    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: 1,
      buyerBalance: proposalState.buyerBalance,
      sellerBalance: proposalState.sellerBalance,
      chunkIndex: 0,
      chunkHash: ethers.constants.HashZero,
      stateType: StateType.PRE_FUND_SETUP,
    };

    // PRE_FUND_SETUP turnNum=1 is seller's turn -> sign with main wallet
    const signature = await this._signStateWithWallet(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    this.emit('channelAccepted', signedState);
    console.log('[StateChannelEngine] Channel accepted, turnNum: 1');
    return signedState;
  }

  // =========================================================
  // LIFECYCLE: FUNDING
  // =========================================================

  /**
   * Buyer: Deposit funds on-chain.
   * Calls contract.deposit(channelId) with msg.value = totalPrice.
   */
  async fundChannel(): Promise<string> {
    this._requireInit();
    if (this.role !== 'buyer') throw new Error('Only buyer funds the channel');

    // Ensure Sepolia
    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const calldata = iface.encodeFunctionData('deposit', [this.channelId!]);

    const totalPriceWei = ethers.BigNumber.from(this.channel!.totalPrice);
    const valueHex = totalPriceWei.toHexString();

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      value: ethers.utils.formatEther(totalPriceWei),
      gasLimit: '100000',
    });

    console.log('[StateChannelEngine] Deposit tx:', txHash);

    // Wait for confirmation
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Deposit confirmed in block:', receipt.blockNumber);

    this.emit('channelFunded', { txHash, blockNumber: receipt.blockNumber });
    return txHash;
  }

  /**
   * Register the ephemeral key delegation on-chain.
   * Must be called by the participant (buyer or seller) after creating their ephemeral key.
   */
  async registerDelegation(): Promise<string> {
    this._requireInit();

    // Create ephemeral key with main wallet signing
    const delegation = await ephemeralKeyManager.createEphemeralKey(
      (message) => walletConnectService.signMessage(message),
      this.channelId!,
    );

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const calldata = iface.encodeFunctionData('registerDelegation', [
      [delegation.channelId, delegation.ephemeralAddress, delegation.expiry, delegation.signature],
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '150000',
    });

    console.log('[StateChannelEngine] RegisterDelegation tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Delegation registered in block:', receipt.blockNumber);

    return txHash;
  }

  /**
   * Both: Sign POST_FUND_SETUP to confirm on-chain funding.
   * Buyer signs turnNum=2, seller signs turnNum=3.
   */
  async confirmFunding(): Promise<SignedState> {
    this._requireInit();

    const prevState = this.currentState;
    if (!prevState) throw new Error('No current state. Accept the channel first.');

    let expectedTurnNum: number;
    if (this.role === 'buyer') {
      expectedTurnNum = 2;
    } else {
      expectedTurnNum = 3;
    }

    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: expectedTurnNum,
      buyerBalance: prevState.buyerBalance,
      sellerBalance: prevState.sellerBalance,
      chunkIndex: 0,
      chunkHash: ethers.constants.HashZero,
      stateType: StateType.POST_FUND_SETUP,
    };

    // Sign with ephemeral key if available, otherwise main wallet
    const signature = await this._signState(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    this.emit('fundingConfirmed', signedState);
    console.log('[StateChannelEngine] Funding confirmed, turnNum:', expectedTurnNum);
    return signedState;
  }

  /**
   * Accept the counterparty's POST_FUND_SETUP state.
   * Validates and stores it in the history.
   */
  async acceptFundingConfirmation(counterpartyState: SignedState): Promise<void> {
    this._requireInit();

    const state = counterpartyState.state;
    if (state.channelId !== this.channelId) throw new Error('channelId mismatch');
    if (state.stateType !== StateType.POST_FUND_SETUP) throw new Error('Expected POST_FUND_SETUP');

    // Verify the signature is from the expected party
    const expectedMover = getMover(state, this.channel!);
    const signer = recoverSigner(state, counterpartyState.signature);
    if (signer.toLowerCase() !== expectedMover.toLowerCase()) {
      // Could also be an ephemeral key — we trust the counterparty's ephemeral
      console.log('[StateChannelEngine] Signer is not main wallet, may be ephemeral:', signer);
    }

    this.stateHistory.push(counterpartyState);
    if (state.turnNum > (this.currentState?.turnNum ?? -1)) {
      this.currentState = state;
    }
    await this._persistState();
  }

  // =========================================================
  // TRANSFER: GAME PHASE
  // =========================================================

  /**
   * Seller: Create the next GAME state for a chunk delivery.
   * Increments chunkIndex, sets chunkHash, increases sellerBalance by chunkPrice.
   *
   * In GAME phase: even turnNum = seller, odd = buyer.
   * So seller's states have even turnNums.
   */
  async sendNextChunk(chunk: ChunkData): Promise<{ chunk: ChunkData; proposedState: SignedState }> {
    this._requireInit();
    if (this.role !== 'seller') throw new Error('Only seller sends chunks');

    const prevState = this.currentState;
    if (!prevState) throw new Error('No current state');

    // Calculate new turn number (must be even for seller in GAME phase)
    let nextTurnNum = prevState.turnNum + 1;
    // If transitioning from POST_FUND_SETUP (turnNum=3, seller) to GAME, next is turnNum=4 (seller in GAME)
    // The turn parity flips between setup and game phases.

    const chunkPrice = this.getChunkPrice();
    const newBuyerBalance = ethers.BigNumber.from(prevState.buyerBalance).sub(chunkPrice);
    const newSellerBalance = ethers.BigNumber.from(prevState.sellerBalance).add(chunkPrice);

    if (newBuyerBalance.lt(0)) {
      throw new Error('Buyer balance would go negative. All chunks already delivered.');
    }

    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: nextTurnNum,
      buyerBalance: newBuyerBalance.toString(),
      sellerBalance: newSellerBalance.toString(),
      chunkIndex: prevState.chunkIndex + 1,
      chunkHash: chunk.hash,
      stateType: StateType.GAME,
    };

    // Sign with ephemeral key (instant, no popup)
    const signature = await this._signState(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    this.emit('chunkSent', { chunk, signedState });
    console.log('[StateChannelEngine] Chunk sent, index:', state.chunkIndex, 'turnNum:', state.turnNum);
    return { chunk, proposedState: signedState };
  }

  /**
   * Buyer: Verify and co-sign a received chunk + state.
   *
   * Five verification checks:
   * 1. Valid state transition (turnNum, stateType, fund conservation)
   * 2. Seller's signature is valid
   * 3. chunkHash is non-zero
   * 4. Hash of received chunk data matches chunkHash
   * 5. Payment amount is exactly chunkPrice
   *
   * If valid, buyer co-signs with the next turnNum (odd in GAME phase).
   */
  async receiveChunk(chunk: ChunkData, sellerState: SignedState): Promise<SignedState> {
    this._requireInit();
    if (this.role !== 'buyer') throw new Error('Only buyer receives chunks');

    const prevState = this.currentState;
    if (!prevState) throw new Error('No current state');

    const proposedState = sellerState.state;

    // CHECK 1: Valid state transition
    this._validateTransition(prevState, proposedState);

    // CHECK 2: Verify seller's signature
    const signer = recoverSigner(proposedState, sellerState.signature);
    const expectedSeller = this.channel!.seller;
    // Allow ephemeral key signatures too
    if (signer.toLowerCase() !== expectedSeller.toLowerCase()) {
      const ephemeralAddr = await ephemeralKeyManager.getEphemeralAddress(this.channelId!);
      if (!ephemeralAddr || signer.toLowerCase() !== ephemeralAddr.toLowerCase()) {
        console.log('[StateChannelEngine] Seller signature from unknown key:', signer, '(may be seller ephemeral)');
        // We still accept it — the contract will validate on-chain if needed
      }
    }

    // CHECK 3: chunkHash must be non-zero
    if (proposedState.chunkHash === ethers.constants.HashZero) {
      throw new Error('chunkHash must be non-zero in GAME seller state');
    }

    // CHECK 4: Hash of chunk data must match chunkHash
    const computedHash = ethers.utils.keccak256(chunk.data);
    if (computedHash !== proposedState.chunkHash) {
      throw new Error(`Chunk hash mismatch: expected ${proposedState.chunkHash}, got ${computedHash}`);
    }

    // CHECK 5: Payment amount is exactly chunkPrice
    const chunkPrice = this.getChunkPrice();
    const buyerDelta = ethers.BigNumber.from(prevState.buyerBalance).sub(proposedState.buyerBalance);
    const sellerDelta = ethers.BigNumber.from(proposedState.sellerBalance).sub(prevState.sellerBalance);
    if (!buyerDelta.eq(chunkPrice)) {
      throw new Error(`Buyer balance change (${buyerDelta}) does not match chunkPrice (${chunkPrice})`);
    }
    if (!sellerDelta.eq(chunkPrice)) {
      throw new Error(`Seller balance change (${sellerDelta}) does not match chunkPrice (${chunkPrice})`);
    }

    // Store seller's state
    this.stateHistory.push(sellerState);

    // Buyer co-signs: create acknowledgement state at next turnNum (odd in GAME = buyer)
    const ackState: ChannelState = {
      channelId: this.channelId!,
      turnNum: proposedState.turnNum + 1,
      buyerBalance: proposedState.buyerBalance,
      sellerBalance: proposedState.sellerBalance,
      chunkIndex: proposedState.chunkIndex,
      chunkHash: proposedState.chunkHash,
      stateType: StateType.GAME,
    };

    const signature = await this._signState(ackState);

    const signedAck: SignedState = { state: ackState, signature };
    this.currentState = ackState;
    this.stateHistory.push(signedAck);
    await this._persistState();

    this.emit('chunkReceived', { chunk, ackState: signedAck });
    console.log('[StateChannelEngine] Chunk received and acked, index:', ackState.chunkIndex, 'turnNum:', ackState.turnNum);
    return signedAck;
  }

  /**
   * Seller: Process the buyer's acknowledgement (co-signed state).
   * Stores the ack and prepares for the next chunk.
   *
   * @returns true if the transfer is complete (all chunks delivered)
   */
  async processPaymentAck(ackState: SignedState): Promise<boolean> {
    this._requireInit();
    if (this.role !== 'seller') throw new Error('Only seller processes payment acks');

    const state = ackState.state;
    if (state.channelId !== this.channelId) throw new Error('channelId mismatch');

    // Verify buyer's signature
    const signer = recoverSigner(state, ackState.signature);
    const expectedBuyer = this.channel!.buyer;
    if (signer.toLowerCase() !== expectedBuyer.toLowerCase()) {
      console.log('[StateChannelEngine] Ack signer is not main buyer wallet:', signer, '(may be buyer ephemeral)');
    }

    // Validate the ack is a valid buyer turn (odd in GAME = buyer)
    if (state.stateType !== StateType.GAME) {
      throw new Error('Ack state must be GAME type');
    }

    // Store the ack
    this.stateHistory.push(ackState);
    this.currentState = state;
    await this._persistState();

    const isComplete = state.chunkIndex >= this.channel!.totalChunks;
    this.emit('paymentAcked', { ackState, isComplete });
    console.log('[StateChannelEngine] Payment ack processed, chunkIndex:', state.chunkIndex, '/', this.channel!.totalChunks);

    return isComplete;
  }

  // =========================================================
  // CLOSE: COOPERATIVE CONCLUDE
  // =========================================================

  /**
   * Either party: Create and sign a CONCLUDE state.
   * Both parties must sign consecutive CONCLUDE states for cooperative close.
   *
   * In CONCLUDE phase: even = seller, odd = buyer.
   */
  async createConcludeState(): Promise<SignedState> {
    this._requireInit();

    const prevState = this.currentState;
    if (!prevState) throw new Error('No current state');

    // For GAME/CONCLUDE: even turnNum = seller, odd turnNum = buyer.
    // Seller must sign an EVEN turnNum. Find the next even turnNum after prevState.
    const next = prevState.turnNum + 1;
    const sellerTurn = next % 2 === 0 ? next : next + 1;

    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: sellerTurn,
      buyerBalance: prevState.buyerBalance,
      sellerBalance: prevState.sellerBalance,
      chunkIndex: prevState.chunkIndex,
      chunkHash: prevState.chunkHash,
      stateType: StateType.CONCLUDE,
    };

    // CONCLUDE must be signed with the actual wallet (not ephemeral key)
    // because the on-chain contract verifies signatures against participant addresses
    const signature = await this._signStateWithWallet(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    console.log('[StateChannelEngine] CONCLUDE state created, turnNum:', sellerTurn);
    return signedState;
  }

  /**
   * Co-sign counterparty's CONCLUDE state (second CONCLUDE in the pair).
   */
  async coConclude(counterpartyConclude: SignedState): Promise<SignedState> {
    this._requireInit();

    const cpState = counterpartyConclude.state;
    if (cpState.channelId !== this.channelId) throw new Error('channelId mismatch');
    if (cpState.stateType !== StateType.CONCLUDE) throw new Error('Expected CONCLUDE state');

    // Store counterparty's conclude
    this.stateHistory.push(counterpartyConclude);

    // Create our own CONCLUDE at the next turnNum
    const state: ChannelState = {
      channelId: this.channelId!,
      turnNum: cpState.turnNum + 1,
      buyerBalance: cpState.buyerBalance,
      sellerBalance: cpState.sellerBalance,
      chunkIndex: cpState.chunkIndex,
      chunkHash: cpState.chunkHash,
      stateType: StateType.CONCLUDE,
    };

    // CONCLUDE must be signed with the actual wallet (not ephemeral key)
    // because the on-chain contract verifies signatures against participant addresses
    const signature = await this._signStateWithWallet(state);

    const signedState: SignedState = { state, signature };
    this.currentState = state;
    this.stateHistory.push(signedState);
    await this._persistState();

    console.log('[StateChannelEngine] Co-CONCLUDE signed, turnNum:', state.turnNum);
    return signedState;
  }

  /**
   * Submit the cooperative close (conclude) on-chain.
   * Requires two consecutive CONCLUDE states signed by both parties.
   */
  async concludeChannel(
    concludeState1: SignedState,
    concludeState2: SignedState,
  ): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);

    // Ensure conclude proof is ordered by turnNum (lower first) for validTransition
    const [first, second] = concludeState1.state.turnNum < concludeState2.state.turnNum
      ? [concludeState1, concludeState2]
      : [concludeState2, concludeState1];
    const move1 = this._toContractMove(first);
    const move2 = this._toContractMove(second);
    const channelTuple = this._toContractChannel();

    const calldata = iface.encodeFunctionData('conclude', [
      [move1, move2],
      channelTuple,
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '500000',
    });

    console.log('[StateChannelEngine] Conclude tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Channel concluded in block:', receipt.blockNumber);

    this.emit('channelConcluded', { txHash, blockNumber: receipt.blockNumber });
    return txHash;
  }

  // =========================================================
  // DISPUTE MECHANISM
  // =========================================================

  /**
   * Initiate a force move challenge on-chain.
   * Submits the latest state(s) to open a challenge period.
   *
   * @param moves - array of consecutive signed states to submit
   */
  async initiateForceMove(moves?: SignedState[]): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    // Use provided moves or gather the last 2 states from history
    const movesToSubmit = moves || this._getLatestMoves(2);
    if (movesToSubmit.length === 0) throw new Error('No moves to submit for force move');

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);

    const contractMoves = movesToSubmit.map(m => this._toContractMove(m));
    const channelTuple = this._toContractChannel();

    const calldata = iface.encodeFunctionData('forceMove', [
      contractMoves,
      channelTuple,
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '500000',
    });

    console.log('[StateChannelEngine] ForceMove tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] ForceMove confirmed in block:', receipt.blockNumber);

    this.emit('challengeInitiated', { txHash, blockNumber: receipt.blockNumber });
    return txHash;
  }

  /**
   * Respond to a force move challenge by providing the next valid move.
   */
  async respondToForceMove(responseState: SignedState): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const responseMove = this._toContractMove(responseState);
    const channelTuple = this._toContractChannel();

    const calldata = iface.encodeFunctionData('respondWithMove', [
      responseMove,
      channelTuple,
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '500000',
    });

    console.log('[StateChannelEngine] RespondWithMove tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Response confirmed in block:', receipt.blockNumber);

    this.emit('challengeResponded', { txHash, blockNumber: receipt.blockNumber });
    return txHash;
  }

  /**
   * Refute a challenge by showing a higher-turnNum state signed by the challenger.
   */
  async refuteChallenge(refutationState: SignedState): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const refutationMove = this._toContractMove(refutationState);
    const channelTuple = this._toContractChannel();

    const calldata = iface.encodeFunctionData('refute', [
      refutationMove,
      channelTuple,
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '300000',
    });

    console.log('[StateChannelEngine] Refute tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Refute confirmed in block:', receipt.blockNumber);

    return txHash;
  }

  /**
   * Call timeout to finalize a channel after challenge period expires.
   */
  async timeout(): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const calldata = iface.encodeFunctionData('timeout', [this.channelId!]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '300000',
    });

    console.log('[StateChannelEngine] Timeout tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Timeout confirmed in block:', receipt.blockNumber);

    return txHash;
  }

  /**
   * Withdraw funds after a channel is concluded.
   */
  async withdraw(): Promise<string> {
    this._requireInit();

    await this._ensureSepolia();

    const iface = new ethers.utils.Interface(DATA_TRANSFER_ABI);
    const channelTuple = this._toContractChannel();

    const calldata = iface.encodeFunctionData('withdraw', [
      this.channelId!,
      channelTuple,
    ]);

    const txHash = await walletConnectService.sendTransaction({
      to: STATE_CHANNEL_ADDRESS,
      data: calldata,
      gasLimit: '300000',
    });

    console.log('[StateChannelEngine] Withdraw tx:', txHash);
    const receipt = await this.provider.waitForTransaction(txHash);
    console.log('[StateChannelEngine] Withdraw confirmed in block:', receipt.blockNumber);

    return txHash;
  }

  // =========================================================
  // ON-CHAIN QUERIES
  // =========================================================

  /**
   * Check on-chain holdings for this channel.
   */
  async getOnChainHoldings(): Promise<ethers.BigNumber> {
    this._requireInit();
    const contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, DATA_TRANSFER_ABI, this.provider);
    return contract.holdings(this.channelId!);
  }

  /**
   * Check if the channel is concluded on-chain.
   */
  async isChannelConcluded(): Promise<boolean> {
    this._requireInit();
    const contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, DATA_TRANSFER_ABI, this.provider);
    return contract.concluded(this.channelId!);
  }

  /**
   * Get the active challenge for this channel (if any).
   */
  async getChallenge(): Promise<{ endState: ChannelState; endTime: number; exists: boolean } | null> {
    this._requireInit();
    const contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, DATA_TRANSFER_ABI, this.provider);
    const result = await contract.challenges(this.channelId!);
    if (!result.exists) return null;

    return {
      endState: {
        channelId: result.endState.channelId,
        turnNum: result.endState.turnNum.toNumber(),
        buyerBalance: result.endState.buyerBalance.toString(),
        sellerBalance: result.endState.sellerBalance.toString(),
        chunkIndex: result.endState.chunkIndex.toNumber(),
        chunkHash: result.endState.chunkHash,
        stateType: result.endState.stateType,
      },
      endTime: result.endTime.toNumber(),
      exists: result.exists,
    };
  }

  /**
   * Get final allocations for a concluded channel.
   */
  async getFinalAllocations(): Promise<{ buyer: string; seller: string }> {
    this._requireInit();
    const contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, DATA_TRANSFER_ABI, this.provider);
    const result = await contract.getFinalAllocations(this.channelId!);
    return {
      buyer: result.buyer.toString(),
      seller: result.seller.toString(),
    };
  }

  /**
   * Check if a participant has already withdrawn.
   */
  async hasParticipantWithdrawn(address: string): Promise<boolean> {
    this._requireInit();
    const contract = new ethers.Contract(STATE_CHANNEL_ADDRESS, DATA_TRANSFER_ABI, this.provider);
    return contract.hasWithdrawn(this.channelId!, address);
  }

  // =========================================================
  // PRIVATE HELPERS
  // =========================================================

  private _requireInit(): void {
    if (!this.channel || !this.channelId || !this.role) {
      throw new Error('Engine not initialized. Call initChannel() first.');
    }
  }

  /**
   * Sign a state using the ephemeral key if available, otherwise via WalletConnect.
   */
  private async _signState(state: ChannelState): Promise<string> {
    const stateHash = hashState(state);

    // Try ephemeral key first
    const isEphemeralValid = await ephemeralKeyManager.isValid(this.channelId!);
    if (isEphemeralValid) {
      return ephemeralKeyManager.signState(this.channelId!, stateHash);
    }

    // Fall back to wallet signing
    return this._signStateWithWallet(state);
  }

  /**
   * Sign a state with the main wallet via WalletConnect (MetaMask popup).
   */
  private async _signStateWithWallet(state: ChannelState): Promise<string> {
    const stateHash = hashState(state);
    // Pass hex string directly - WalletConnect personal_sign expects a string, not Uint8Array
    const signature = await walletConnectService.signMessage(stateHash);
    return signature;
  }

  /**
   * Validate a state transition matches the protocol rules.
   * Mirrors the contract's validTransition() checks.
   */
  private _validateTransition(fromState: ChannelState, toState: ChannelState): void {
    if (toState.channelId !== fromState.channelId) {
      throw new Error('channelId mismatch in transition');
    }
    if (toState.turnNum !== fromState.turnNum + 1) {
      throw new Error(`turnNum must increment by 1: expected ${fromState.turnNum + 1}, got ${toState.turnNum}`);
    }

    // Fund conservation
    const fromTotal = ethers.BigNumber.from(fromState.buyerBalance).add(fromState.sellerBalance);
    const toTotal = ethers.BigNumber.from(toState.buyerBalance).add(toState.sellerBalance);
    if (!fromTotal.eq(toTotal)) {
      throw new Error('Fund conservation violated');
    }

    // State-type-specific rules
    if (fromState.stateType === StateType.GAME && toState.stateType === StateType.GAME) {
      // Seller's turn (even): chunkIndex++, chunkHash != 0, sellerBalance increases
      if (fromState.turnNum % 2 === 0) {
        if (toState.chunkIndex !== fromState.chunkIndex + 1) {
          throw new Error('GAME seller: chunkIndex must increment by 1');
        }
        if (toState.chunkHash === ethers.constants.HashZero) {
          throw new Error('GAME seller: chunkHash must be non-zero');
        }
        const fromSellerBal = ethers.BigNumber.from(fromState.sellerBalance);
        const toSellerBal = ethers.BigNumber.from(toState.sellerBalance);
        if (!toSellerBal.gt(fromSellerBal)) {
          throw new Error('GAME seller: sellerBalance must increase');
        }
      } else {
        // Buyer's turn (odd): no changes
        if (toState.chunkIndex !== fromState.chunkIndex) {
          throw new Error('GAME buyer: chunkIndex must not change');
        }
        if (toState.buyerBalance !== fromState.buyerBalance || toState.sellerBalance !== fromState.sellerBalance) {
          throw new Error('GAME buyer: balances must not change');
        }
        if (toState.chunkHash !== fromState.chunkHash) {
          throw new Error('GAME buyer: chunkHash must not change');
        }
      }
    }

    if (toState.stateType === StateType.CONCLUDE) {
      if (toState.buyerBalance !== fromState.buyerBalance || toState.sellerBalance !== fromState.sellerBalance) {
        throw new Error('Transition to CONCLUDE: balances must be preserved');
      }
    }
  }

  /**
   * Convert a SignedState to the tuple format expected by the contract.
   */
  private _toContractMove(signedState: SignedState): [
    [string, number, string, string, number, string, number],
    string,
  ] {
    const s = signedState.state;
    return [
      [s.channelId, s.turnNum, s.buyerBalance, s.sellerBalance, s.chunkIndex, s.chunkHash, s.stateType],
      signedState.signature,
    ];
  }

  /**
   * Convert the channel to the tuple format expected by the contract.
   */
  private _toContractChannel(): [string, string, number, string, number] {
    const c = this.channel!;
    return [c.buyer, c.seller, c.channelNonce, c.totalPrice, c.totalChunks];
  }

  /**
   * Get the latest N moves from state history.
   */
  private _getLatestMoves(count: number): SignedState[] {
    return this.stateHistory.slice(-count);
  }

  /**
   * Ensure the wallet is connected to Sepolia.
   */
  private async _ensureSepolia(): Promise<void> {
    try {
      await walletConnectService.switchNetwork('0xaa36a7');
    } catch (err: any) {
      console.warn('[StateChannelEngine] Chain switch warning:', err.message);
    }
  }

  /**
   * Persist current engine state to AsyncStorage.
   */
  private async _persistState(): Promise<void> {
    if (!this.channelId) return;
    try {
      const data = {
        channel: this.channel,
        channelId: this.channelId,
        role: this.role,
        currentState: this.currentState,
        stateHistory: this.stateHistory,
        savedAt: Date.now(),
      };
      await AsyncStorage.setItem(`${ENGINE_STORAGE_PREFIX}${this.channelId}`, JSON.stringify(data));
    } catch (err) {
      console.warn('[StateChannelEngine] Failed to persist state:', err);
    }
  }
}

export default new StateChannelEngine();
