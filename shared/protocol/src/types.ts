export enum StateType {
  SETUP = 0,
  GAME = 1,
  CONCLUDE = 2,
}

export interface ChannelState {
  channelId: string;        // bytes32 hex
  stateType: StateType;
  turnNum: number;
  sellerBalance: bigint;
  buyerBalance: bigint;
  chunkHash: string;        // bytes32 hex
  chunkIndex: number;
  totalChunks: number;
  pricePerChunk: bigint;
  datasetId: string;        // bytes32 hex
}

export interface SignedState {
  state: ChannelState;
  signature: string;        // 65-byte hex
}

export interface ChannelConfig {
  seller: string;           // address
  buyer: string;            // address
  channelNonce: number;
  totalChunks: number;
  pricePerChunk: bigint;
  datasetId: string;
  challengeDuration: number; // seconds
}

export type Role = 'seller' | 'buyer';
