/**
 * Chain Adapter (Webapp - ethers v6)
 *
 * Wraps the DataTransferAdjudicator contract and provides
 * estimate + execute pairs for every on-chain action.
 *
 * Contract signatures (from compiled ABI):
 *   deposit(ChannelState state0, bytes sig0, ChannelState state1, bytes sig1, uint32 challengeDuration_, address sellerDelegate, address buyerDelegate, uint48 delegateExpiry) payable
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
import { ethers } from 'ethers';
import config from '../../config/env';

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

/**
 * Encode a ChannelState object into the tuple the contract expects.
 */
function stateToTuple(s) {
  return {
    channelId: s.channelId,
    stateType: s.stateType,
    turnNum: s.turnNum,
    sellerBalance: s.sellerBalance,
    buyerBalance: s.buyerBalance,
    chunkHash: s.chunkHash,
    chunkIndex: s.chunkIndex,
    totalChunks: s.totalChunks,
    pricePerChunk: s.pricePerChunk,
    datasetId: s.datasetId,
  };
}

// =========================================================
// Chain Adapter
// =========================================================

export class ChainAdapter {
  /**
   * @param {ethers.Provider} provider - ethers v6 provider
   * @param {ethers.Signer} signer - ethers v6 signer
   * @param {string} [contractAddress] - override contract address
   */
  constructor(provider, signer, contractAddress) {
    this._provider = provider;
    this._signer = signer;
    this._contractAddress = contractAddress || config.STATE_CHANNEL_ADDRESS;
    this._contract = new ethers.Contract(
      this._contractAddress,
      ADJUDICATOR_ABI,
      signer,
    );
    this._readContract = new ethers.Contract(
      this._contractAddress,
      ADJUDICATOR_ABI,
      provider,
    );
  }

  // -------------------------------------------------------
  // Deposit
  // -------------------------------------------------------

  async estimateDeposit(setupStates, challengeDuration, value, sellerDelegate = '0x' + '0'.repeat(40), buyerDelegate = '0x' + '0'.repeat(40), delegateExpiry = 0) {
    const [s0, s1] = setupStates;
    return this._contract.deposit.estimateGas(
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

  async deposit(setupStates, challengeDuration, value, sellerDelegate = '0x' + '0'.repeat(40), buyerDelegate = '0x' + '0'.repeat(40), delegateExpiry = 0) {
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
    return receipt.hash;
  }

  // -------------------------------------------------------
  // ForceMove
  // -------------------------------------------------------

  async estimateForceMove(states, certificate) {
    const [s0, s1] = states;
    return this._contract.forceMove.estimateGas(
      [stateToTuple(s0.state), stateToTuple(s1.state)],
      [s0.signature, s1.signature],
      certificate,
    );
  }

  async forceMove(states, certificate) {
    const [s0, s1] = states;
    const tx = await this._contract.forceMove(
      [stateToTuple(s0.state), stateToTuple(s1.state)],
      [s0.signature, s1.signature],
      certificate,
    );
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Respond With Move
  // -------------------------------------------------------

  async estimateRespondWithMove(challengeState, response) {
    return this._contract.respondWithMove.estimateGas(
      stateToTuple(challengeState),
      stateToTuple(response.state),
      response.signature,
    );
  }

  async respondWithMove(challengeState, response) {
    const tx = await this._contract.respondWithMove(
      stateToTuple(challengeState),
      stateToTuple(response.state),
      response.signature,
    );
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Refute
  // -------------------------------------------------------

  async estimateRefute(laterState) {
    return this._contract.refute.estimateGas(
      stateToTuple(laterState.state),
      laterState.signature,
    );
  }

  async refute(laterState) {
    const tx = await this._contract.refute(
      stateToTuple(laterState.state),
      laterState.signature,
    );
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Conclude
  // -------------------------------------------------------

  async estimateConclude(states) {
    const [s0, s1] = states;
    return this._contract.conclude.estimateGas(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
    );
  }

  async conclude(states) {
    const [s0, s1] = states;
    const tx = await this._contract.conclude(
      stateToTuple(s0.state),
      s0.signature,
      stateToTuple(s1.state),
      s1.signature,
    );
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Withdraw
  // -------------------------------------------------------

  async estimateWithdraw(channelId) {
    return this._contract.withdraw.estimateGas(channelId);
  }

  async withdraw(channelId) {
    const tx = await this._contract.withdraw(channelId);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Timeout
  // -------------------------------------------------------

  async estimateTimeout(channelId) {
    return this._contract.timeout.estimateGas(channelId);
  }

  async timeout(channelId) {
    const tx = await this._contract.timeout(channelId);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Finalize And Withdraw (combined timeout + withdraw)
  // -------------------------------------------------------

  async estimateFinalizeAndWithdraw(channelId) {
    return this._contract.finalizeAndWithdraw.estimateGas(channelId);
  }

  async finalizeAndWithdraw(channelId) {
    const tx = await this._contract.finalizeAndWithdraw(channelId);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // Delegation
  // -------------------------------------------------------

  async registerDelegation(channelId, key, expiry) {
    const tx = await this._contract.registerDelegation(channelId, key, expiry);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  async rotateDelegation(channelId, oldKey, newKey, expiry) {
    const tx = await this._contract.rotateDelegation(channelId, oldKey, newKey, expiry);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  async revokeDelegation(channelId, key) {
    const tx = await this._contract.revokeDelegation(channelId, key);
    const receipt = await tx.wait();
    return receipt.hash;
  }

  // -------------------------------------------------------
  // View functions
  // -------------------------------------------------------

  async getChannel(channelId) {
    const ch = await this._readContract.channels(channelId);
    return {
      seller: ch.seller,
      buyer: ch.buyer,
      challengeExpiry: Number(ch.challengeExpiry),
      highestTurnNum: Number(ch.highestTurnNum),
      sellerBalance: ch.sellerBalance,
      buyerBalance: ch.buyerBalance,
      challengeDuration: Number(ch.challengeDuration),
      finalized: ch.finalized,
    };
  }

  async getChallenge(channelId) {
    const ch = await this._readContract.channels(channelId);
    if (Number(ch.challengeExpiry) === 0) return null;
    return {
      expiry: Number(ch.challengeExpiry),
      turnNum: Number(ch.highestTurnNum),
    };
  }

  async getHoldings(channelId) {
    return this._readContract.holdings(channelId);
  }

  /**
   * Listen for contract events on this channelId.
   * @param {string} channelId
   * @param {string} eventName
   * @param {Function} callback
   */
  onEvent(channelId, eventName, callback) {
    const filter = this._readContract.filters[eventName]?.(channelId);
    if (filter) {
      this._readContract.on(filter, callback);
    }
  }

  removeAllListeners() {
    this._readContract.removeAllListeners();
  }
}
