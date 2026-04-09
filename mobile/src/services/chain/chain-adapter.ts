/**
 * Chain Adapter (Mobile - ethers v5)
 *
 * Wraps the DataTransferAdjudicator contract and provides
 * estimate + execute pairs for every on-chain action.
 *
 * Contract signatures (from compiled ABI):
 *   deposit(ChannelState state0, bytes sig0, ChannelState state1, bytes sig1, uint32 challengeDuration_) payable
 *   forceMove(ChannelState[2] states, bytes[2] sigs, bytes certificate)
 *   respondWithMove(ChannelState challengeState, ChannelState response, bytes sig)
 *   refute(ChannelState laterState, bytes sig)
 *   conclude(ChannelState state0, bytes sig0, ChannelState state1, bytes sig1)
 *   withdraw(bytes32 channelId)
 *   timeout(bytes32 channelId)
 *   registerDelegation(bytes32 channelId, address delegateKey, uint48 expiry)
 *   rotateDelegation(bytes32 channelId, address oldKey, address newKey, uint48 newExpiry)
 *   revokeDelegation(bytes32 channelId, address delegateKey)
 */
import { ethers, Contract, Signer, BigNumber } from 'ethers';
import { DATA_TRANSFER_ADJUDICATOR_ADDRESS } from '../../config/contracts';

// =========================================================
// Types
// =========================================================

export interface ChannelState {
  channelId: string;
  stateType: number;
  turnNum: number;
  sellerBalance: string | bigint;
  buyerBalance: string | bigint;
  chunkHash: string;
  chunkIndex: number;
  totalChunks: number;
  pricePerChunk: string | bigint;
  datasetId: string;
}

export interface SignedState {
  state: ChannelState;
  signature: string;
}

export interface ChannelOnChain {
  seller: string;
  buyer: string;
  challengeExpiry: number;
  highestTurnNum: number;
  sellerBalance: BigNumber;
  buyerBalance: BigNumber;
  challengeDuration: number;
  finalized: boolean;
}

export interface GasEstimate {
  gasLimit: BigNumber;
}

// =========================================================
// Minimal human-readable ABI matching the compiled contract
// =========================================================

const ADJUDICATOR_ABI = [
  // --- Mutative ---
  'function deposit(tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) state0, bytes sig0, tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) state1, bytes sig1, uint32 challengeDuration_, address sellerDelegate, address buyerDelegate, uint48 delegateExpiry) external payable',
  'function forceMove(tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId)[2] states, bytes[2] sigs, bytes certificate) external',
  'function respondWithMove(tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) challengeState, tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) response, bytes sig) external',
  'function refute(tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) laterState, bytes sig) external',
  'function conclude(tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) state0, bytes sig0, tuple(bytes32 channelId, uint8 stateType, uint48 turnNum, uint128 sellerBalance, uint128 buyerBalance, bytes32 chunkHash, uint32 chunkIndex, uint32 totalChunks, uint128 pricePerChunk, bytes32 datasetId) state1, bytes sig1) external',
  'function withdraw(bytes32 channelId) external',
  'function timeout(bytes32 channelId) external',
  'function finalizeAndWithdraw(bytes32 channelId) external',
  'function registerDelegation(bytes32 channelId, address delegateKey, uint48 expiry) external',
  'function rotateDelegation(bytes32 channelId, address oldKey, address newKey, uint48 newExpiry) external',
  'function revokeDelegation(bytes32 channelId, address delegateKey) external',

  // --- View ---
  'function holdings(bytes32) external view returns (uint256)',
  'function channels(bytes32) external view returns (address seller, address buyer, uint48 challengeExpiry, uint48 highestTurnNum, uint128 sellerBalance, uint128 buyerBalance, uint32 challengeDuration, bool finalized)',

  // --- Events ---
  'event ChannelFunded(bytes32 indexed channelId, address indexed funder, uint256 amount)',
  'event ChallengeRaised(bytes32 indexed channelId, uint48 turnNum, uint48 expiry)',
  'event ChallengeResponded(bytes32 indexed channelId, uint48 turnNum)',
  'event ChallengeRefuted(bytes32 indexed channelId, uint48 turnNum)',
  'event ChannelFinalized(bytes32 indexed channelId, uint128 sellerBalance, uint128 buyerBalance)',
  'event FundsWithdrawn(bytes32 indexed channelId, address indexed participant, uint256 amount)',
  'event DelegationRegistered(bytes32 indexed channelId, address indexed mainWallet, address delegateKey)',
  'event DelegationRevoked(bytes32 indexed channelId, address delegateKey)',
];

// =========================================================
// Helpers
// =========================================================

function stateToTuple(s: ChannelState) {
  return {
    channelId: s.channelId,
    stateType: s.stateType,
    turnNum: s.turnNum,
    sellerBalance: s.sellerBalance.toString(),
    buyerBalance: s.buyerBalance.toString(),
    chunkHash: s.chunkHash,
    chunkIndex: s.chunkIndex,
    totalChunks: s.totalChunks,
    pricePerChunk: s.pricePerChunk.toString(),
    datasetId: s.datasetId,
  };
}

// =========================================================
// Chain Adapter
// =========================================================

export class ChainAdapter {
  private _contract: Contract;
  private _readContract: Contract;
  private _contractAddress: string;

  constructor(
    private _provider: ethers.providers.Provider,
    private _signer: Signer,
    contractAddress?: string,
  ) {
    this._contractAddress = contractAddress || DATA_TRANSFER_ADJUDICATOR_ADDRESS;
    this._contract = new Contract(
      this._contractAddress,
      ADJUDICATOR_ABI,
      _signer,
    );
    this._readContract = new Contract(
      this._contractAddress,
      ADJUDICATOR_ABI,
      _provider,
    );
  }

  // -------------------------------------------------------
  // Deposit
  // -------------------------------------------------------

  async estimateDeposit(
    setupStates: [SignedState, SignedState],
    challengeDuration: number,
    value: BigNumber,
    sellerDelegate: string = '0x' + '0'.repeat(40),
    buyerDelegate: string = '0x' + '0'.repeat(40),
    delegateExpiry: number = 0,
  ): Promise<BigNumber> {
    const [s0, s1] = setupStates;
    return this._contract.estimateGas.deposit(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
      challengeDuration,
      sellerDelegate,
      buyerDelegate,
      delegateExpiry,
      { value },
    );
  }

  async deposit(
    setupStates: [SignedState, SignedState],
    challengeDuration: number,
    value: BigNumber,
    sellerDelegate: string = '0x' + '0'.repeat(40),
    buyerDelegate: string = '0x' + '0'.repeat(40),
    delegateExpiry: number = 0,
  ): Promise<string> {
    const [s0, s1] = setupStates;
    const tx = await this._contract.deposit(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
      challengeDuration,
      sellerDelegate,
      buyerDelegate,
      delegateExpiry,
      { value },
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // ForceMove
  // -------------------------------------------------------

  async estimateForceMove(
    states: [SignedState, SignedState],
    certificate: string,
  ): Promise<BigNumber> {
    const [s0, s1] = states;
    return this._contract.estimateGas.forceMove(
      [stateToTuple(s0.state), stateToTuple(s1.state)],
      [s0.signature, s1.signature],
      certificate,
    );
  }

  async forceMove(
    states: [SignedState, SignedState],
    certificate: string,
  ): Promise<string> {
    const [s0, s1] = states;
    const tx = await this._contract.forceMove(
      [stateToTuple(s0.state), stateToTuple(s1.state)],
      [s0.signature, s1.signature],
      certificate,
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Respond With Move
  // -------------------------------------------------------

  async estimateRespondWithMove(
    challengeState: ChannelState,
    response: SignedState,
  ): Promise<BigNumber> {
    return this._contract.estimateGas.respondWithMove(
      stateToTuple(challengeState),
      stateToTuple(response.state),
      response.signature,
    );
  }

  async respondWithMove(
    challengeState: ChannelState,
    response: SignedState,
  ): Promise<string> {
    const tx = await this._contract.respondWithMove(
      stateToTuple(challengeState),
      stateToTuple(response.state),
      response.signature,
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Refute
  // -------------------------------------------------------

  async estimateRefute(laterState: SignedState): Promise<BigNumber> {
    return this._contract.estimateGas.refute(
      stateToTuple(laterState.state),
      laterState.signature,
    );
  }

  async refute(laterState: SignedState): Promise<string> {
    const tx = await this._contract.refute(
      stateToTuple(laterState.state),
      laterState.signature,
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Conclude
  // -------------------------------------------------------

  async estimateConclude(states: [SignedState, SignedState]): Promise<BigNumber> {
    const [s0, s1] = states;
    return this._contract.estimateGas.conclude(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
    );
  }

  async conclude(states: [SignedState, SignedState]): Promise<string> {
    const [s0, s1] = states;
    const tx = await this._contract.conclude(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Withdraw
  // -------------------------------------------------------

  async estimateWithdraw(channelId: string): Promise<BigNumber> {
    return this._contract.estimateGas.withdraw(channelId);
  }

  async withdraw(channelId: string): Promise<string> {
    const tx = await this._contract.withdraw(channelId);
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Timeout
  // -------------------------------------------------------

  async estimateTimeout(channelId: string): Promise<BigNumber> {
    return this._contract.estimateGas.timeout(channelId);
  }

  async timeout(channelId: string): Promise<string> {
    const tx = await this._contract.timeout(channelId);
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Finalize And Withdraw (combined timeout + withdraw)
  // -------------------------------------------------------

  async estimateFinalizeAndWithdraw(channelId: string): Promise<BigNumber> {
    return this._contract.estimateGas.finalizeAndWithdraw(channelId);
  }

  async finalizeAndWithdraw(channelId: string): Promise<string> {
    const tx = await this._contract.finalizeAndWithdraw(channelId);
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // Delegation
  // -------------------------------------------------------

  async registerDelegation(
    channelId: string,
    key: string,
    expiry: number,
  ): Promise<string> {
    const tx = await this._contract.registerDelegation(channelId, key, expiry);
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  async rotateDelegation(
    channelId: string,
    oldKey: string,
    newKey: string,
    expiry: number,
  ): Promise<string> {
    const tx = await this._contract.rotateDelegation(
      channelId,
      oldKey,
      newKey,
      expiry,
    );
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  async revokeDelegation(channelId: string, key: string): Promise<string> {
    const tx = await this._contract.revokeDelegation(channelId, key);
    const receipt = await tx.wait();
    return receipt.transactionHash;
  }

  // -------------------------------------------------------
  // View functions
  // -------------------------------------------------------

  async getChannel(channelId: string): Promise<ChannelOnChain> {
    const ch = await this._readContract.channels(channelId);
    // ethers v5 returns both positional (ch[0]) and named (ch.seller) access
    // but named access can fail on some providers — use positional as fallback
    const toNum = (v: any) => v?.toNumber ? v.toNumber() : Number(v ?? 0);
    return {
      seller: ch.seller ?? ch[0],
      buyer: ch.buyer ?? ch[1],
      challengeExpiry: toNum(ch.challengeExpiry ?? ch[2]),
      highestTurnNum: toNum(ch.highestTurnNum ?? ch[3]),
      sellerBalance: ch.sellerBalance ?? ch[4],
      buyerBalance: ch.buyerBalance ?? ch[5],
      challengeDuration: toNum(ch.challengeDuration ?? ch[6]),
      finalized: ch.finalized ?? ch[7],
    };
  }

  async getChallenge(
    channelId: string,
  ): Promise<{ expiry: number; turnNum: number } | null> {
    const ch = await this._readContract.channels(channelId);
    if (ch.challengeExpiry.eq(0)) return null;
    return {
      expiry: ch.challengeExpiry.toNumber(),
      turnNum: ch.highestTurnNum.toNumber(),
    };
  }

  async getHoldings(channelId: string): Promise<BigNumber> {
    return this._readContract.holdings(channelId);
  }

  /**
   * Listen for contract events on this channelId.
   */
  onEvent(
    channelId: string,
    eventName: string,
    callback: (...args: any[]) => void,
  ): void {
    const filter = this._contract.filters[eventName]?.(channelId);
    if (filter) {
      this._readContract.on(filter, callback);
    }
  }

  removeAllListeners(): void {
    this._readContract.removeAllListeners();
  }
}
