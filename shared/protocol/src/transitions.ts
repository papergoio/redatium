import { type ChannelState, StateType } from './types.js';

/**
 * Validate a state transition. Mirrors the contract's _validTransition exactly.
 * Pure function — no side effects.
 */
export function validTransition(from: ChannelState, to: ChannelState): boolean {
  if (to.channelId !== from.channelId) return false;
  if (to.turnNum !== from.turnNum + 1) return false;
  if (to.totalChunks !== from.totalChunks) return false;
  if (to.pricePerChunk !== from.pricePerChunk) return false;
  if (to.datasetId !== from.datasetId) return false;
  if (to.sellerBalance + to.buyerBalance !== from.sellerBalance + from.buyerBalance) return false;

  switch (from.stateType) {
    case StateType.SETUP:
      return validSetupTransition(from, to);
    case StateType.GAME:
      return validGameTransition(from, to);
    case StateType.CONCLUDE:
      return to.stateType === StateType.CONCLUDE
          && to.sellerBalance === from.sellerBalance
          && to.buyerBalance === from.buyerBalance;
    default:
      return false;
  }
}

function validSetupTransition(from: ChannelState, to: ChannelState): boolean {
  // Can always transition to CONCLUDE (abort)
  if (to.stateType === StateType.CONCLUDE) {
    return to.sellerBalance === from.sellerBalance
        && to.buyerBalance === from.buyerBalance;
  }

  // Must stay SETUP unless it's turnNum 3 -> GAME
  if (to.turnNum <= 3) {
    if (to.stateType !== StateType.SETUP) return false;
    if (to.sellerBalance !== from.sellerBalance || to.buyerBalance !== from.buyerBalance) return false;
    return true;
  }

  // turnNum 4 = first GAME state, from turnNum 3 (last SETUP)
  if (from.turnNum !== 3) return false;
  if (to.stateType !== StateType.GAME) return false;
  // Balance conservation already checked above; contract does NOT require preservation on SETUP->GAME
  // Actually looking at the contract: SETUP->GAME (turnNum 3->4) only checks stateType.
  // Balance is conserved by the top-level check. No additional balance preservation required.
  return true;
}

function validGameTransition(from: ChannelState, to: ChannelState): boolean {
  // Can always transition to CONCLUDE
  if (to.stateType === StateType.CONCLUDE) {
    return to.sellerBalance === from.sellerBalance
        && to.buyerBalance === from.buyerBalance;
  }

  if (to.stateType !== StateType.GAME) return false;

  // Mover determined by to.turnNum (matches contract)
  if (to.turnNum % 2 === 0) {
    // Seller's turn: deliver chunk
    if (to.chunkIndex !== from.chunkIndex + 1) return false;
    if (to.chunkHash === '0x' + '0'.repeat(64)) return false; // must be non-zero
    if (to.sellerBalance !== from.sellerBalance + from.pricePerChunk) return false;
    // buyerBalance is implicitly correct due to conservation check
    return true;
  } else {
    // Buyer's turn: ACK
    if (to.chunkIndex !== from.chunkIndex) return false;
    if (to.sellerBalance !== from.sellerBalance || to.buyerBalance !== from.buyerBalance) return false;
    if (to.chunkHash !== from.chunkHash) return false;
    return true;
  }
}
