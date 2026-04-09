import { describe, it, expect } from 'vitest';
import {
  createSetupStates,
  createGameState,
  createAckState,
  createConcludeStates,
  getMover,
} from '../src/channel-logic.js';
import { computeChannelId } from '../src/encoding.js';
import { validTransition } from '../src/transitions.js';
import { StateType, type ChannelConfig } from '../src/types.js';

const SELLER = '0x1111111111111111111111111111111111111111';
const BUYER  = '0x2222222222222222222222222222222222222222';
const DATASET_ID = '0x' + 'bb'.repeat(32);
const CHUNK_HASH = '0x' + 'cc'.repeat(32);
const CHUNK_HASH_2 = '0x' + 'dd'.repeat(32);

const config: ChannelConfig = {
  seller: SELLER,
  buyer: BUYER,
  channelNonce: 1,
  totalChunks: 10,
  pricePerChunk: 100n,
  datasetId: DATASET_ID,
  challengeDuration: 3600,
};

describe('channel-logic', () => {
  describe('getMover', () => {
    it('even turnNum returns seller', () => {
      expect(getMover(0)).toBe('seller');
      expect(getMover(2)).toBe('seller');
      expect(getMover(4)).toBe('seller');
    });

    it('odd turnNum returns buyer', () => {
      expect(getMover(1)).toBe('buyer');
      expect(getMover(3)).toBe('buyer');
      expect(getMover(5)).toBe('buyer');
    });
  });

  describe('createSetupStates', () => {
    it('produces 4 states with turnNums 0-3', () => {
      const states = createSetupStates(config);
      expect(states).toHaveLength(4);
      expect(states[0].turnNum).toBe(0);
      expect(states[1].turnNum).toBe(1);
      expect(states[2].turnNum).toBe(2);
      expect(states[3].turnNum).toBe(3);
    });

    it('all have stateType SETUP', () => {
      const states = createSetupStates(config);
      for (const s of states) {
        expect(s.stateType).toBe(StateType.SETUP);
      }
    });

    it('sets correct initial balances (seller=0, buyer=total)', () => {
      const states = createSetupStates(config);
      const expectedBuyerBalance = BigInt(config.totalChunks) * config.pricePerChunk;
      for (const s of states) {
        expect(s.sellerBalance).toBe(0n);
        expect(s.buyerBalance).toBe(expectedBuyerBalance);
      }
    });

    it('computes correct channelId', () => {
      const states = createSetupStates(config);
      const expectedId = computeChannelId(config.seller, config.buyer, config.channelNonce);
      for (const s of states) {
        expect(s.channelId).toBe(expectedId);
      }
    });

    it('consecutive setup states pass validTransition', () => {
      const states = createSetupStates(config);
      expect(validTransition(states[0], states[1])).toBe(true);
      expect(validTransition(states[1], states[2])).toBe(true);
      expect(validTransition(states[2], states[3])).toBe(true);
    });
  });

  describe('createGameState', () => {
    it('shifts balance correctly', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      expect(game.sellerBalance).toBe(config.pricePerChunk);
      expect(game.buyerBalance).toBe(BigInt(config.totalChunks) * config.pricePerChunk - config.pricePerChunk);
    });

    it('increments chunkIndex', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      expect(game.chunkIndex).toBe(1);
    });

    it('sets correct stateType and turnNum', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      expect(game.stateType).toBe(StateType.GAME);
      expect(game.turnNum).toBe(4);
    });

    it('passes validTransition from last SETUP', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      expect(validTransition(setup[3], game)).toBe(true);
    });

    it('chained game states pass validTransition', () => {
      const setup = createSetupStates(config);
      const game1 = createGameState(setup[3], CHUNK_HASH);      // turnNum 4
      const ack1  = createAckState(game1);                       // turnNum 5
      const game2 = createGameState(ack1, CHUNK_HASH_2);         // turnNum 6
      expect(validTransition(setup[3], game1)).toBe(true);
      expect(validTransition(game1, ack1)).toBe(true);
      expect(validTransition(ack1, game2)).toBe(true);
    });
  });

  describe('createAckState', () => {
    it('preserves balances and chunkIndex', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const ack = createAckState(game);

      expect(ack.sellerBalance).toBe(game.sellerBalance);
      expect(ack.buyerBalance).toBe(game.buyerBalance);
      expect(ack.chunkIndex).toBe(game.chunkIndex);
      expect(ack.chunkHash).toBe(game.chunkHash);
    });

    it('increments turnNum by 1', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const ack = createAckState(game);
      expect(ack.turnNum).toBe(game.turnNum + 1);
    });

    it('passes validTransition', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const ack = createAckState(game);
      expect(validTransition(game, ack)).toBe(true);
    });
  });

  describe('createConcludeStates', () => {
    it('produces 2 consecutive CONCLUDE states', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const [c1, c2] = createConcludeStates(game);

      expect(c1.stateType).toBe(StateType.CONCLUDE);
      expect(c2.stateType).toBe(StateType.CONCLUDE);
      expect(c1.turnNum).toBe(game.turnNum + 1);
      expect(c2.turnNum).toBe(game.turnNum + 2);
    });

    it('preserves balances', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const [c1, c2] = createConcludeStates(game);

      expect(c1.sellerBalance).toBe(game.sellerBalance);
      expect(c1.buyerBalance).toBe(game.buyerBalance);
      expect(c2.sellerBalance).toBe(game.sellerBalance);
      expect(c2.buyerBalance).toBe(game.buyerBalance);
    });

    it('passes validTransition', () => {
      const setup = createSetupStates(config);
      const game = createGameState(setup[3], CHUNK_HASH);
      const [c1, c2] = createConcludeStates(game);

      expect(validTransition(game, c1)).toBe(true);
      expect(validTransition(c1, c2)).toBe(true);
    });

    it('works from SETUP (abort)', () => {
      const setup = createSetupStates(config);
      const [c1, c2] = createConcludeStates(setup[1]);

      expect(validTransition(setup[1], c1)).toBe(true);
      expect(validTransition(c1, c2)).toBe(true);
    });
  });
});
