import type { ChannelConfig, ChannelState, SignedState } from './types.js';

export interface ChannelOnChain {
  seller: string;
  buyer: string;
  challengeExpiry: number;
  highestTurnNum: number;
  sellerBalance: bigint;
  buyerBalance: bigint;
  challengeDuration: number;
  finalized: boolean;
}

export interface GasEstimate {
  gasLimit: bigint;
  gasPrice: bigint;
  totalCostWei: bigint;
}

export interface IChainAdapter {
  estimateDeposit(config: ChannelConfig, setupStates: [SignedState, SignedState], challengeDuration: number): Promise<GasEstimate>;
  deposit(config: ChannelConfig, setupStates: [SignedState, SignedState], challengeDuration: number, value: bigint): Promise<string>;

  estimateForceMove(states: [SignedState, SignedState], certificate: string): Promise<GasEstimate>;
  forceMove(states: [SignedState, SignedState], certificate: string): Promise<string>;

  estimateRespondWithMove(challengeState: ChannelState, response: SignedState): Promise<GasEstimate>;
  respondWithMove(challengeState: ChannelState, response: SignedState): Promise<string>;

  estimateRefute(laterState: SignedState): Promise<GasEstimate>;
  refute(laterState: SignedState): Promise<string>;

  estimateConclude(states: [SignedState, SignedState]): Promise<GasEstimate>;
  conclude(states: [SignedState, SignedState]): Promise<string>;

  estimateWithdraw(channelId: string): Promise<GasEstimate>;
  withdraw(channelId: string): Promise<string>;

  estimateFinalizeAndWithdraw(channelId: string): Promise<GasEstimate>;
  finalizeAndWithdraw(channelId: string): Promise<string>;

  registerDelegation(channelId: string, key: string, expiry: number): Promise<string>;
  rotateDelegation(channelId: string, oldKey: string, newKey: string, expiry: number): Promise<string>;
  revokeDelegation(channelId: string, key: string): Promise<string>;

  getChannel(channelId: string): Promise<ChannelOnChain>;
  getChallenge(channelId: string): Promise<{ expiry: number; turnNum: number } | null>;
}
