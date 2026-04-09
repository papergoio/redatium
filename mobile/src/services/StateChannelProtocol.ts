/**
 * P2P Message Protocol for ForceMove state channels.
 *
 * Messages are JSON strings sent over WebRTC/WebSocket data channels.
 * Binary Uint8Array messages are BitTorrent wire data; UTF-8 JSON strings
 * starting with '{' are state channel protocol messages.
 *
 * Each message carries: channelId, type, payload, timestamp.
 *
 * Chunk data travels inline over the data channel alongside state updates
 * (not via BitTorrent protocol).
 */

import { EventEmitter } from 'events';
import {
  ChannelState,
  SignedState,
  Channel,
  StateType,
  ChunkData,
} from './StateChannelEngine';
import type { StateChannelEngine } from './StateChannelEngine';

// =========================================================
// MESSAGE TYPES
// =========================================================

export enum MessageType {
  PROPOSE_CHANNEL = 'propose_channel',
  ACCEPT_CHANNEL = 'accept_channel',
  CONFIRM_FUNDING = 'confirm_funding',
  CHUNK_DELIVERY = 'chunk_delivery',       // seller -> buyer: chunk data + signed state
  PAYMENT_ACK = 'payment_ack',             // buyer -> seller: co-signed state
  PROPOSE_CONCLUDE = 'propose_conclude',
  ACCEPT_CONCLUDE = 'accept_conclude',
}

// =========================================================
// MESSAGE PAYLOAD INTERFACES
// =========================================================

export interface ProposeChannelPayload {
  channel: Channel;
  signedState: SignedState;
  ephemeralAddress?: string;
}

export interface AcceptChannelPayload {
  signedState: SignedState;
  ephemeralAddress?: string;
}

export interface ConfirmFundingPayload {
  signedState: SignedState;
}

export interface ChunkDeliveryPayload {
  chunkIndex: number;
  /** Base64-encoded chunk data for JSON transport */
  chunkData: string;
  chunkHash: string;
  signedState: SignedState;
}

export interface PaymentAckPayload {
  signedState: SignedState;
}

export interface ProposeConcludePayload {
  signedState: SignedState;
  reason?: string;
}

export interface AcceptConcludePayload {
  signedState: SignedState;
}

// =========================================================
// MESSAGE ENVELOPE
// =========================================================

export type MessagePayload =
  | ProposeChannelPayload
  | AcceptChannelPayload
  | ConfirmFundingPayload
  | ChunkDeliveryPayload
  | PaymentAckPayload
  | ProposeConcludePayload
  | AcceptConcludePayload;

export interface ProtocolMessage<T extends MessagePayload = MessagePayload> {
  channelId: string;
  type: MessageType;
  payload: T;
  timestamp: number;
}

// Typed message helpers
export type ProposeChannelMessage = ProtocolMessage<ProposeChannelPayload>;
export type AcceptChannelMessage = ProtocolMessage<AcceptChannelPayload>;
export type ConfirmFundingMessage = ProtocolMessage<ConfirmFundingPayload>;
export type ChunkDeliveryMessage = ProtocolMessage<ChunkDeliveryPayload>;
export type PaymentAckMessage = ProtocolMessage<PaymentAckPayload>;
export type ProposeConcludeMessage = ProtocolMessage<ProposeConcludePayload>;
export type AcceptConcludeMessage = ProtocolMessage<AcceptConcludePayload>;

// =========================================================
// SERIALIZATION / DESERIALIZATION
// =========================================================

/**
 * Serialize a protocol message to a JSON string for data channel transport.
 */
export function serializeMessage(message: ProtocolMessage): string {
  return JSON.stringify(message, (_, v) => typeof v === 'bigint' ? v.toString() : v);
}

/**
 * Deserialize a raw data channel payload into a ProtocolMessage.
 * Returns null if the data is not a valid protocol message.
 */
export function deserializeMessage(data: any): ProtocolMessage | null {
  if (typeof data !== 'string') return null;
  try {
    const parsed = JSON.parse(data);
    if (
      parsed &&
      typeof parsed.channelId === 'string' &&
      typeof parsed.type === 'string' &&
      parsed.payload !== undefined &&
      typeof parsed.timestamp === 'number' &&
      Object.values(MessageType).includes(parsed.type as MessageType)
    ) {
      return parsed as ProtocolMessage;
    }
  } catch {
    // Not JSON -- likely BitTorrent wire data encoded as a string
  }
  return null;
}

/**
 * Encode chunk binary data to base64 for JSON transport.
 */
export function encodeChunkData(data: Uint8Array): string {
  // Use Buffer if available (React Native), otherwise manual conversion
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(data).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < data.length; i++) {
    binary += String.fromCharCode(data[i]);
  }
  return btoa(binary);
}

/**
 * Decode base64 chunk data back to Uint8Array.
 */
export function decodeChunkData(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// =========================================================
// DATA CHANNEL HELPERS
// =========================================================

/**
 * Safely send a protocol message over a data channel.
 * Returns true if the message was sent, false if the channel is not open.
 */
function safeSend(channel: any, message: ProtocolMessage): boolean {
  if (channel.readyState !== 'open') {
    console.warn('[Protocol] Cannot send, channel state:', channel.readyState);
    return false;
  }
  channel.send(serializeMessage(message));
  return true;
}

/**
 * Build a ProtocolMessage envelope.
 */
function buildMessage<T extends MessagePayload>(
  channelId: string,
  type: MessageType,
  payload: T,
): ProtocolMessage<T> {
  return {
    channelId,
    type,
    payload,
    timestamp: Date.now(),
  };
}

// =========================================================
// PROTOCOL EVENTS (emitted by ProtocolHandler for UI)
// =========================================================

export type ProtocolEvent =
  | 'channelProposed'
  | 'channelAccepted'
  | 'fundingConfirmed'
  | 'chunkDelivered'
  | 'paymentAcked'
  | 'concludeProposed'
  | 'concludeAccepted'
  | 'protocolError';

// =========================================================
// PROTOCOL HANDLER
// =========================================================

/**
 * ProtocolHandler manages the ForceMove P2P message protocol.
 *
 * It integrates with the StateChannelEngine for signing, verification,
 * and state transitions, while managing message serialization and
 * data channel transport.
 *
 * Usage:
 *   const handler = new ProtocolHandler(engine, dataChannel);
 *   handler.on('chunkDelivered', ({ chunk, state }) => { ... });
 *   handler.startListening();
 */
export class ProtocolHandler extends EventEmitter {
  private engine: StateChannelEngine;
  private dataChannel: any;
  private messageListener: ((event: any) => void) | null = null;

  constructor(engine: StateChannelEngine, dataChannel: any) {
    super();
    this.engine = engine;
    this.dataChannel = dataChannel;
  }

  // ---------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------

  /**
   * Start listening for incoming protocol messages on the data channel.
   */
  startListening(): void {
    if (this.messageListener) return; // already listening

    this.messageListener = (event: any) => {
      const raw = typeof event === 'object' && event.data !== undefined ? event.data : event;
      const message = deserializeMessage(raw);
      if (message) {
        this.handleIncoming(message).catch((err) => {
          console.error('[Protocol] Error handling message:', err);
          this.emit('protocolError', { type: message.type, error: err.message });
        });
      }
    };

    this.dataChannel.addEventListener
      ? this.dataChannel.addEventListener('message', this.messageListener)
      : (this.dataChannel.onmessage = this.messageListener);
  }

  /**
   * Stop listening for messages and clean up.
   */
  stopListening(): void {
    if (!this.messageListener) return;

    if (this.dataChannel.removeEventListener) {
      this.dataChannel.removeEventListener('message', this.messageListener);
    } else {
      this.dataChannel.onmessage = null;
    }
    this.messageListener = null;
  }

  /**
   * Directly handle a raw message string (used when the caller already
   * received the data channel event and wants to forward it).
   */
  handleMessage(raw: string): void {
    const message = deserializeMessage(raw);
    if (message) {
      this.handleIncoming(message).catch((err) => {
        console.error('[Protocol] Error handling forwarded message:', err);
        this.emit('protocolError', { type: message.type, error: err.message });
      });
    }
  }

  /**
   * Update the underlying data channel (e.g. after reconnection).
   */
  setDataChannel(dataChannel: any): void {
    const wasListening = this.messageListener !== null;
    this.stopListening();
    this.dataChannel = dataChannel;
    if (wasListening) {
      this.startListening();
    }
  }

  // ---------------------------------------------------------
  // Outgoing messages (called by app logic)
  // ---------------------------------------------------------

  /**
   * Buyer: propose a new channel to the seller.
   */
  async sendProposeChannel(ephemeralAddress?: string): Promise<boolean> {
    const channel = this.engine.getChannel();
    const channelId = this.engine.getChannelId();
    if (!channel || !channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.proposeChannel();
    const message = buildMessage<ProposeChannelPayload>(
      channelId,
      MessageType.PROPOSE_CHANNEL,
      { channel, signedState, ephemeralAddress },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Seller: accept a proposed channel (called after receiving PROPOSE_CHANNEL).
   */
  async sendAcceptChannel(proposal: SignedState, ephemeralAddress?: string): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.acceptChannel(proposal);
    const message = buildMessage<AcceptChannelPayload>(
      channelId,
      MessageType.ACCEPT_CHANNEL,
      { signedState, ephemeralAddress },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Either party: confirm funding is complete with a POST_FUND_SETUP state.
   */
  async sendConfirmFunding(): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.confirmFunding();
    const message = buildMessage<ConfirmFundingPayload>(
      channelId,
      MessageType.CONFIRM_FUNDING,
      { signedState },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Seller: deliver a chunk with inline data and a signed state update.
   */
  async sendChunkDelivery(chunk: ChunkData): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const { chunk: sentChunk, proposedState } = await this.engine.sendNextChunk(chunk);
    const message = buildMessage<ChunkDeliveryPayload>(
      channelId,
      MessageType.CHUNK_DELIVERY,
      {
        chunkIndex: sentChunk.index,
        chunkData: encodeChunkData(sentChunk.data),
        chunkHash: sentChunk.hash,
        signedState: proposedState,
      },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Buyer: acknowledge payment by co-signing the state after receiving a chunk.
   */
  async sendPaymentAck(chunk: ChunkData, sellerState: SignedState): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.receiveChunk(chunk, sellerState);
    const message = buildMessage<PaymentAckPayload>(
      channelId,
      MessageType.PAYMENT_ACK,
      { signedState },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Either party: propose concluding (closing) the channel.
   */
  async sendProposeConclude(reason?: string): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.createConcludeState();
    const message = buildMessage<ProposeConcludePayload>(
      channelId,
      MessageType.PROPOSE_CONCLUDE,
      { signedState, reason },
    );
    return safeSend(this.dataChannel, message);
  }

  /**
   * Counterparty: accept conclude by co-signing the final state.
   */
  async sendAcceptConclude(counterpartyConclude: SignedState): Promise<boolean> {
    const channelId = this.engine.getChannelId();
    if (!channelId) throw new Error('Engine not initialized');

    const signedState = await this.engine.coConclude(counterpartyConclude);
    const message = buildMessage<AcceptConcludePayload>(
      channelId,
      MessageType.ACCEPT_CONCLUDE,
      { signedState },
    );
    return safeSend(this.dataChannel, message);
  }

  // ---------------------------------------------------------
  // Incoming message dispatch
  // ---------------------------------------------------------

  private async handleIncoming(message: ProtocolMessage): Promise<void> {
    const { type, payload } = message;

    switch (type) {
      case MessageType.PROPOSE_CHANNEL:
        await this.onProposeChannel(payload as ProposeChannelPayload);
        break;
      case MessageType.ACCEPT_CHANNEL:
        await this.onAcceptChannel(payload as AcceptChannelPayload);
        break;
      case MessageType.CONFIRM_FUNDING:
        await this.onConfirmFunding(payload as ConfirmFundingPayload);
        break;
      case MessageType.CHUNK_DELIVERY:
        await this.onChunkDelivery(payload as ChunkDeliveryPayload);
        break;
      case MessageType.PAYMENT_ACK:
        await this.onPaymentAck(payload as PaymentAckPayload);
        break;
      case MessageType.PROPOSE_CONCLUDE:
        await this.onProposeConclude(payload as ProposeConcludePayload);
        break;
      case MessageType.ACCEPT_CONCLUDE:
        await this.onAcceptConclude(payload as AcceptConcludePayload);
        break;
      default:
        console.warn('[Protocol] Unknown message type:', type);
    }
  }

  // ---------------------------------------------------------
  // Incoming handlers
  // ---------------------------------------------------------

  /**
   * Seller receives a channel proposal from the buyer.
   */
  private async onProposeChannel(payload: ProposeChannelPayload): Promise<void> {
    const { channel, signedState } = payload;

    // Initialize the engine with the proposed channel as seller
    this.engine.initChannel(channel, 'seller');

    this.emit('channelProposed', {
      channel,
      signedState,
    });
  }

  /**
   * Buyer receives the seller's acceptance of the channel.
   */
  private async onAcceptChannel(payload: AcceptChannelPayload): Promise<void> {
    const { signedState } = payload;

    // The engine validates the acceptance state internally
    this.emit('channelAccepted', { signedState });
  }

  /**
   * Either party receives a funding confirmation (POST_FUND_SETUP state).
   */
  private async onConfirmFunding(payload: ConfirmFundingPayload): Promise<void> {
    const { signedState } = payload;

    await this.engine.acceptFundingConfirmation(signedState);
    this.emit('fundingConfirmed', { signedState });
  }

  /**
   * Buyer receives a chunk delivery from the seller.
   * Decodes inline chunk data, validates via engine, and auto-sends payment ACK.
   */
  private async onChunkDelivery(payload: ChunkDeliveryPayload): Promise<void> {
    const { chunkIndex, chunkData, chunkHash, signedState } = payload;

    const chunk: ChunkData = {
      index: chunkIndex,
      data: decodeChunkData(chunkData),
      hash: chunkHash,
    };

    // Engine verifies chunk hash, state transition, and seller signature
    const ackState = await this.engine.receiveChunk(chunk, signedState);

    // Auto-send co-signed payment ACK back to seller
    const channelId = this.engine.getChannelId()!;
    const ackMessage = buildMessage<PaymentAckPayload>(
      channelId,
      MessageType.PAYMENT_ACK,
      { signedState: ackState },
    );
    safeSend(this.dataChannel, ackMessage);

    this.emit('chunkDelivered', { chunk, signedState: ackState });
  }

  /**
   * Seller receives a payment ACK (co-signed state) from the buyer.
   */
  private async onPaymentAck(payload: PaymentAckPayload): Promise<void> {
    const { signedState } = payload;

    const valid = await this.engine.processPaymentAck(signedState);
    this.emit('paymentAcked', { signedState, valid });
  }

  /**
   * Either party receives a propose-conclude message.
   */
  private async onProposeConclude(payload: ProposeConcludePayload): Promise<void> {
    const { signedState, reason } = payload;

    this.emit('concludeProposed', { signedState, reason });
  }

  /**
   * Either party receives the acceptance of conclude (co-signed final state).
   */
  private async onAcceptConclude(payload: AcceptConcludePayload): Promise<void> {
    const { signedState } = payload;

    this.emit('concludeAccepted', { signedState });
  }
}
