import type { SignedState } from './types.js';

export type ProtocolMessage =
  | { type: 'SIGNED_STATE'; payload: SignedState }
  | { type: 'CHUNK_DATA';   payload: { chunkIndex: number; data: Uint8Array } };

export interface ITransport {
  send(msg: ProtocolMessage): void;
  onMessage(handler: (msg: ProtocolMessage) => void): void;
  onDisconnect(handler: () => void): void;
  onReconnect(handler: () => void): void;
}
