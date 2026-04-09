import { describe, it, expect } from 'vitest';
import { validTransition } from '../src/transitions.js';
import { StateType, type ChannelState } from '../src/types.js';

const CHANNEL_ID = '0x' + 'aa'.repeat(32);
const DATASET_ID = '0x' + 'bb'.repeat(32);
const ZERO_HASH  = '0x' + '00'.repeat(32);
const CHUNK_HASH = '0x' + 'cc'.repeat(32);
const CHUNK_HASH_2 = '0x' + 'dd'.repeat(32);

function makeState(overrides: Partial<ChannelState> = {}): ChannelState {
  return {
    channelId: CHANNEL_ID,
    stateType: StateType.SETUP,
    turnNum: 0,
    sellerBalance: 0n,
    buyerBalance: 1000n,
    chunkHash: ZERO_HASH,
    chunkIndex: 0,
    totalChunks: 10,
    pricePerChunk: 100n,
    datasetId: DATASET_ID,
    ...overrides,
  };
}

describe('validTransition', () => {
  // ---- SETUP transitions ----

  describe('SETUP transitions', () => {
    it('valid SETUP->SETUP (turnNum 0->1)', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1 });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid SETUP->SETUP (turnNum 1->2)', () => {
      const from = makeState({ turnNum: 1 });
      const to   = makeState({ turnNum: 2 });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid SETUP->SETUP (turnNum 2->3)', () => {
      const from = makeState({ turnNum: 2 });
      const to   = makeState({ turnNum: 3 });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid SETUP->GAME (turnNum 3->4)', () => {
      const from = makeState({ turnNum: 3 });
      const to   = makeState({ turnNum: 4, stateType: StateType.GAME });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid SETUP->CONCLUDE (abort at any point)', () => {
      const from = makeState({ turnNum: 1 });
      const to   = makeState({ turnNum: 2, stateType: StateType.CONCLUDE });
      expect(validTransition(from, to)).toBe(true);
    });

    it('invalid: SETUP->GAME before turnNum 3', () => {
      const from = makeState({ turnNum: 1 });
      const to   = makeState({ turnNum: 2, stateType: StateType.GAME });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: SETUP balances changed', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1, sellerBalance: 100n, buyerBalance: 900n });
      expect(validTransition(from, to)).toBe(false);
    });
  });

  // ---- GAME transitions ----

  describe('GAME transitions', () => {
    it('valid seller delivers chunk (even to.turnNum)', () => {
      // from turnNum 5 (buyer ACK), to turnNum 6 (seller delivers)
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 6,
        sellerBalance: 200n, buyerBalance: 800n,
        chunkHash: CHUNK_HASH_2, chunkIndex: 2,
      });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid buyer ACKs (odd to.turnNum)', () => {
      // from turnNum 4 (seller delivery), to turnNum 5 (buyer ACK)
      const from = makeState({
        stateType: StateType.GAME, turnNum: 4,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      expect(validTransition(from, to)).toBe(true);
    });

    it('valid GAME->CONCLUDE', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.CONCLUDE, turnNum: 6,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      expect(validTransition(from, to)).toBe(true);
    });

    it('invalid: seller chunkIndex skip', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 6,
        sellerBalance: 200n, buyerBalance: 800n,
        chunkHash: CHUNK_HASH_2, chunkIndex: 3, // skip from 1 to 3
      });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: buyer ACK changes chunkHash', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 4,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH_2, chunkIndex: 1, // changed chunkHash
      });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: balance not conserved', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 6,
        sellerBalance: 300n, buyerBalance: 800n, // 1100 != 1000
        chunkHash: CHUNK_HASH_2, chunkIndex: 2,
      });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: GAME->SETUP', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.SETUP, turnNum: 6,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: seller chunkHash is zero', () => {
      const from = makeState({
        stateType: StateType.GAME, turnNum: 5,
        sellerBalance: 100n, buyerBalance: 900n,
        chunkHash: CHUNK_HASH, chunkIndex: 1,
      });
      const to = makeState({
        stateType: StateType.GAME, turnNum: 6,
        sellerBalance: 200n, buyerBalance: 800n,
        chunkHash: ZERO_HASH, chunkIndex: 2,
      });
      expect(validTransition(from, to)).toBe(false);
    });
  });

  // ---- CONCLUDE transitions ----

  describe('CONCLUDE transitions', () => {
    it('valid CONCLUDE->CONCLUDE', () => {
      const from = makeState({
        stateType: StateType.CONCLUDE, turnNum: 10,
        sellerBalance: 500n, buyerBalance: 500n,
      });
      const to = makeState({
        stateType: StateType.CONCLUDE, turnNum: 11,
        sellerBalance: 500n, buyerBalance: 500n,
      });
      expect(validTransition(from, to)).toBe(true);
    });

    it('invalid: CONCLUDE balances changed', () => {
      const from = makeState({
        stateType: StateType.CONCLUDE, turnNum: 10,
        sellerBalance: 500n, buyerBalance: 500n,
      });
      const to = makeState({
        stateType: StateType.CONCLUDE, turnNum: 11,
        sellerBalance: 600n, buyerBalance: 400n,
      });
      expect(validTransition(from, to)).toBe(false);
    });
  });

  // ---- Common invalid cases ----

  describe('common invalid cases', () => {
    it('invalid: wrong turnNum (not +1)', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 2 });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: channelId mismatch', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1, channelId: '0x' + 'ff'.repeat(32) });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: immutables changed (totalChunks)', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1, totalChunks: 20 });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: immutables changed (pricePerChunk)', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1, pricePerChunk: 200n });
      expect(validTransition(from, to)).toBe(false);
    });

    it('invalid: immutables changed (datasetId)', () => {
      const from = makeState({ turnNum: 0 });
      const to   = makeState({ turnNum: 1, datasetId: '0x' + 'ff'.repeat(32) });
      expect(validTransition(from, to)).toBe(false);
    });
  });
});
