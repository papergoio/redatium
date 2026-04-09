import { type ChannelState, type ChannelConfig, type Role, StateType } from './types.js';
import { computeChannelId } from './encoding.js';

const ZERO_BYTES32 = '0x' + '0'.repeat(64);

/**
 * Determine who moves for a given turnNum.
 * Even = seller, Odd = buyer.
 */
export function getMover(turnNum: number): Role {
  return turnNum % 2 === 0 ? 'seller' : 'buyer';
}

/**
 * Create the 4 SETUP states (turnNum 0-3).
 * All have sellerBalance=0, buyerBalance=totalChunks*pricePerChunk.
 */
export function createSetupStates(config: ChannelConfig): ChannelState[] {
  const channelId = computeChannelId(config.seller, config.buyer, config.channelNonce);
  const buyerBalance = BigInt(config.totalChunks) * config.pricePerChunk;

  const states: ChannelState[] = [];
  for (let i = 0; i < 4; i++) {
    states.push({
      channelId,
      stateType: StateType.SETUP,
      turnNum: i,
      sellerBalance: 0n,
      buyerBalance,
      chunkHash: ZERO_BYTES32,
      chunkIndex: 0,
      totalChunks: config.totalChunks,
      pricePerChunk: config.pricePerChunk,
      datasetId: config.datasetId,
    });
  }
  return states;
}

/**
 * Create the next GAME state where the seller delivers a chunk.
 * Increments chunkIndex, shifts balance by pricePerChunk from buyer to seller.
 */
export function createGameState(prev: ChannelState, chunkHash: string): ChannelState {
  return {
    channelId: prev.channelId,
    stateType: StateType.GAME,
    turnNum: prev.turnNum + 1,
    sellerBalance: prev.sellerBalance + prev.pricePerChunk,
    buyerBalance: prev.buyerBalance - prev.pricePerChunk,
    chunkHash,
    chunkIndex: prev.chunkIndex + 1,
    totalChunks: prev.totalChunks,
    pricePerChunk: prev.pricePerChunk,
    datasetId: prev.datasetId,
  };
}

/**
 * Create the buyer's ACK state. Preserves balances, chunkIndex, and chunkHash.
 */
export function createAckState(prev: ChannelState): ChannelState {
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

/**
 * Create 2 consecutive CONCLUDE states preserving current balances.
 */
export function createConcludeStates(prev: ChannelState): [ChannelState, ChannelState] {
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
