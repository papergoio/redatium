/**
 * SignalR Fallback Transport (Mobile - TypeScript)
 *
 * Implements ITransport by routing all messages through the SignalR hub
 * at /hubs/transfer. Used when WebRTC fails to establish a direct peer
 * connection within the timeout window.
 *
 * Same message encoding as WebRTCTransport (1-byte prefix + payload),
 * transmitted as base64 inside a JSON envelope over SignalR.
 */

import type { HubConnection } from '@microsoft/signalr';
import {
  PREFIX,
  type ProtocolMessage,
  type MessageHandler,
  type VoidHandler,
  type ITransport,
} from './webrtc-transport';

/**
 * Base64 encode a Uint8Array (React Native compatible).
 */
function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return global.btoa(binary);
}

/**
 * Base64 decode to Uint8Array (React Native compatible).
 */
function base64ToUint8(base64: string): Uint8Array {
  const binary = global.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function prefixForMessage(msg: ProtocolMessage): number {
  if (msg.type === 'CHUNK_DATA') return PREFIX.CHUNK_DATA;
  const payload = msg.payload as Record<string, unknown>;
  if (payload._concludeConfirm) return PREFIX.CONCLUDE_CONFIRM;
  if (payload._concludeRequest) return PREFIX.CONCLUDE_REQUEST;
  if (payload._ack) return PREFIX.SIGNED_STATE_ACK;
  return PREFIX.SIGNED_STATE_DELIVERY;
}

export class SignalRFallbackTransport implements ITransport {
  private channelId: string;
  private signalr: HubConnection;

  private messageHandlers: MessageHandler[] = [];
  private disconnectHandlers: VoidHandler[] = [];
  private reconnectHandlers: VoidHandler[] = [];

  private _connected = false;
  private _disposed = false;
  private _boundDataHandler: ((peerId: string, data: string) => void) | null = null;

  constructor(channelId: string, signalrConnection: HubConnection) {
    this.channelId = channelId;
    this.signalr = signalrConnection;
  }

  // -------------------------------------------------------
  // ITransport
  // -------------------------------------------------------

  async connect(): Promise<void> {
    await this.signalr.invoke('JoinChannel', this.channelId);
    console.log(`[SignalR-Fallback] Joined channel group: ${this.channelId}`);

    this._boundDataHandler = (_peerId: string, rawData: string) => {
      try {
        const parsed = JSON.parse(rawData);
        if (parsed.type === 'data') {
          const bytes = base64ToUint8(parsed.payload);
          const msg = this._decode(bytes);
          this.messageHandlers.forEach((h) => h(msg));
        }
      } catch {
        // Not a data message
      }
    };
    this.signalr.on('SignalingMessage', this._boundDataHandler);

    this.signalr.onclose(() => {
      if (!this._disposed && this._connected) {
        this._connected = false;
        this.disconnectHandlers.forEach((h) => h());
      }
    });

    this.signalr.onreconnected(() => {
      if (!this._disposed) {
        this.signalr.invoke('JoinChannel', this.channelId).catch((err: Error) =>
          console.warn('[SignalR-Fallback] Re-join failed:', err)
        );
        this._connected = true;
        this.reconnectHandlers.forEach((h) => h());
      }
    });

    this._connected = true;
  }

  send(msg: ProtocolMessage): void {
    if (!this._connected) {
      console.warn('[SignalR-Fallback] Cannot send: not connected');
      return;
    }

    const encoded = this._encode(msg);
    const base64 = uint8ToBase64(encoded);

    this.signalr
      .invoke(
        'RelaySignaling',
        this.channelId,
        JSON.stringify({ type: 'data', payload: base64 })
      )
      .catch((err: Error) => console.error('[SignalR-Fallback] Send failed:', err));
  }

  onMessage(handler: MessageHandler): void {
    this.messageHandlers.push(handler);
  }

  onDisconnect(handler: VoidHandler): void {
    this.disconnectHandlers.push(handler);
  }

  onReconnect(handler: VoidHandler): void {
    this.reconnectHandlers.push(handler);
  }

  disconnect(): void {
    this._disposed = true;
    this._connected = false;

    if (this._boundDataHandler) {
      this.signalr.off('SignalingMessage', this._boundDataHandler);
      this._boundDataHandler = null;
    }

    this.signalr.invoke('LeaveChannel', this.channelId).catch(() => {});
    console.log('[SignalR-Fallback] Disconnected');
  }

  isConnected(): boolean {
    return this._connected;
  }

  // -------------------------------------------------------
  // Encoding / Decoding
  // -------------------------------------------------------

  private _encode(msg: ProtocolMessage): Uint8Array {
    const prefix = prefixForMessage(msg);

    if (msg.type === 'CHUNK_DATA') {
      const chunkData = msg.payload.data;
      const result = new Uint8Array(1 + 4 + chunkData.length);
      result[0] = prefix;
      const view = new DataView(result.buffer);
      view.setUint32(1, msg.payload.chunkIndex, false);
      result.set(chunkData, 5);
      return result;
    }

    const json = JSON.stringify(msg.payload);
    const bytes = new TextEncoder().encode(json);
    const result = new Uint8Array(1 + bytes.length);
    result[0] = prefix;
    result.set(bytes, 1);
    return result;
  }

  private _decode(bytes: Uint8Array): ProtocolMessage {
    const prefix = bytes[0];
    const payload = bytes.slice(1);

    if (prefix === PREFIX.CHUNK_DATA) {
      const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
      const chunkIndex = view.getUint32(0, false);
      const data = payload.slice(4);
      return { type: 'CHUNK_DATA', payload: { chunkIndex, data } };
    }

    const json = new TextDecoder().decode(payload);
    const parsed = JSON.parse(json);
    const subType =
      prefix === PREFIX.SIGNED_STATE_ACK ? 'ACK'
        : prefix === PREFIX.CONCLUDE_REQUEST ? 'CONCLUDE_REQUEST'
          : prefix === PREFIX.CONCLUDE_CONFIRM ? 'CONCLUDE_CONFIRM'
            : 'DELIVERY';

    return {
      type: 'SIGNED_STATE',
      subType,
      payload: parsed,
    } as ProtocolMessage;
  }
}

export default SignalRFallbackTransport;
