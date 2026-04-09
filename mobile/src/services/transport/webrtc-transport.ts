/**
 * WebRTC Transport (Mobile - TypeScript)
 *
 * Implements ITransport for peer-to-peer data transfer using WebRTC data channels.
 * Uses SignalR for peer discovery and SDP/ICE signaling, with automatic fallback
 * to SignalR relay if WebRTC fails to connect within a timeout.
 *
 * Message protocol over the data channel uses a 1-byte prefix:
 *   0x01 - BitTorrent wire message (CHUNK_DATA)
 *   0x02 - Signed state: GAME delivery
 *   0x03 - Signed state: GAME ACK
 *   0x04 - Conclude request
 *   0x05 - Conclude confirm
 */

import {
  RTCPeerConnection,
  RTCSessionDescription,
  RTCIceCandidate,
} from 'react-native-webrtc';
import type { HubConnection } from '@microsoft/signalr';

// -------------------------------------------------------
// Types
// -------------------------------------------------------

export interface SignedState {
  channelId: string;
  turnNum: number;
  stateType: number;
  allocations: string[];
  appDataHash: string;
  signatures: string[];
  [key: string]: unknown;
}

export type ProtocolMessage =
  | { type: 'SIGNED_STATE'; subType?: string; payload: SignedState }
  | { type: 'CHUNK_DATA'; payload: { chunkIndex: number; data: Uint8Array } };

export type MessageHandler = (msg: ProtocolMessage) => void;
export type VoidHandler = () => void;

export interface ITransport {
  connect(): Promise<void>;
  send(msg: ProtocolMessage): void;
  onMessage(handler: MessageHandler): void;
  onDisconnect(handler: VoidHandler): void;
  onReconnect(handler: VoidHandler): void;
  disconnect(): void;
  isConnected(): boolean;
}

// -------------------------------------------------------
// Constants
// -------------------------------------------------------

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export const PREFIX = {
  CHUNK_DATA: 0x01,
  SIGNED_STATE_DELIVERY: 0x02,
  SIGNED_STATE_ACK: 0x03,
  CONCLUDE_REQUEST: 0x04,
  CONCLUDE_CONFIRM: 0x05,
} as const;

const WEBRTC_CONNECT_TIMEOUT = 10_000;
const DATA_CHANNEL_LABEL = 'redatium-transfer';

// -------------------------------------------------------
// Helpers
// -------------------------------------------------------

function prefixForMessage(msg: ProtocolMessage): number {
  if (msg.type === 'CHUNK_DATA') return PREFIX.CHUNK_DATA;
  const payload = msg.payload as Record<string, unknown>;
  if (payload._concludeConfirm) return PREFIX.CONCLUDE_CONFIRM;
  if (payload._concludeRequest) return PREFIX.CONCLUDE_REQUEST;
  if (payload._ack) return PREFIX.SIGNED_STATE_ACK;
  return PREFIX.SIGNED_STATE_DELIVERY;
}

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

// -------------------------------------------------------
// WebRTCTransport
// -------------------------------------------------------

export class WebRTCTransport implements ITransport {
  private channelId: string;
  private signalr: HubConnection;
  private role: 'buyer' | 'seller';

  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: any = null; // react-native-webrtc RTCDataChannel

  private messageHandlers: MessageHandler[] = [];
  private disconnectHandlers: VoidHandler[] = [];
  private reconnectHandlers: VoidHandler[] = [];

  private _connected = false;
  private _fallbackActive = false;
  private _fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private _disposed = false;

  private _boundSignalingHandler: ((peerId: string, data: string) => void) | null = null;
  private _boundPeerJoinedHandler: ((peerId: string) => void) | null = null;
  private _boundFallbackDataHandler: ((peerId: string, data: string) => void) | null = null;

  constructor(channelId: string, signalrConnection: HubConnection, role: 'buyer' | 'seller') {
    this.channelId = channelId;
    this.signalr = signalrConnection;
    this.role = role;
  }

  // -------------------------------------------------------
  // ITransport
  // -------------------------------------------------------

  async connect(): Promise<void> {
    await this.signalr.invoke('JoinChannel', this.channelId);
    console.log(`[WebRTC] Joined SignalR channel group: ${this.channelId}`);

    this._boundSignalingHandler = (_peerId: string, data: string) => {
      this._handleSignaling(data);
    };
    this.signalr.on('SignalingMessage', this._boundSignalingHandler);

    this._boundPeerJoinedHandler = (peerId: string) => {
      console.log(`[WebRTC] Peer joined: ${peerId}`);
      if (this.role === 'buyer' && !this.peerConnection) {
        this._initiateWebRTC(true);
      }
    };
    this.signalr.on('PeerJoined', this._boundPeerJoinedHandler);

    if (this.role === 'seller') {
      this._initiateWebRTC(false);
    }

    this._fallbackTimer = setTimeout(() => {
      if (!this._connected && !this._disposed) {
        console.warn('[WebRTC] Timeout reached, switching to SignalR fallback');
        this._switchToSignalRFallback();
      }
    }, WEBRTC_CONNECT_TIMEOUT);
  }

  send(msg: ProtocolMessage): void {
    const encoded = this._encode(msg);

    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(uint8ToBase64(encoded)); // RN WebRTC sends base64 strings
    } else if (this._fallbackActive) {
      this._sendViaSignalR(encoded);
    } else {
      console.warn('[WebRTC] Cannot send: no open data channel and fallback not active');
    }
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

    if (this._fallbackTimer) {
      clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }

    if (this.dataChannel) {
      try { this.dataChannel.close(); } catch (_) { /* ignore */ }
      this.dataChannel = null;
    }

    if (this.peerConnection) {
      try { this.peerConnection.close(); } catch (_) { /* ignore */ }
      this.peerConnection = null;
    }

    if (this._boundSignalingHandler) {
      this.signalr.off('SignalingMessage', this._boundSignalingHandler);
    }
    if (this._boundPeerJoinedHandler) {
      this.signalr.off('PeerJoined', this._boundPeerJoinedHandler);
    }
    if (this._boundFallbackDataHandler) {
      this.signalr.off('SignalingMessage', this._boundFallbackDataHandler);
    }

    this.signalr.invoke('LeaveChannel', this.channelId).catch(() => {});

    this._connected = false;
    this._fallbackActive = false;
    console.log('[WebRTC] Disconnected');
  }

  isConnected(): boolean {
    return this._connected;
  }

  // -------------------------------------------------------
  // WebRTC lifecycle
  // -------------------------------------------------------

  private _initiateWebRTC(isInitiator: boolean): void {
    if (this.peerConnection) return;

    console.log(`[WebRTC] Creating peer connection (initiator=${isInitiator})`);

    this.peerConnection = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    this.peerConnection.addEventListener('icecandidate', (event: any) => {
      if (event.candidate) {
        this._sendSignaling({
          type: 'ice-candidate',
          candidate: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
          },
        });
      }
    });

    this.peerConnection.addEventListener('iceconnectionstatechange', () => {
      const state = this.peerConnection?.iceConnectionState;
      console.log(`[WebRTC] ICE state: ${state}`);

      if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        if (this._connected) {
          this._connected = false;
          this.disconnectHandlers.forEach((h) => h());

          if (!this._disposed && !this._fallbackActive) {
            console.warn('[WebRTC] Connection lost, switching to SignalR fallback');
            this._switchToSignalRFallback();
            this.reconnectHandlers.forEach((h) => h());
          }
        }
      }
    });

    if (isInitiator) {
      this.dataChannel = (this.peerConnection as any).createDataChannel(DATA_CHANNEL_LABEL, {
        ordered: true,
      });
      this._setupDataChannel(this.dataChannel);

      this.peerConnection
        .createOffer({})
        .then((offer: any) => this.peerConnection!.setLocalDescription(offer))
        .then(() => {
          this._sendSignaling({
            type: 'sdp-offer',
            sdp: {
              type: this.peerConnection!.localDescription!.type,
              sdp: this.peerConnection!.localDescription!.sdp,
            },
          });
        })
        .catch((err: Error) => console.error('[WebRTC] Offer creation failed:', err));
    } else {
      (this.peerConnection as any).addEventListener('datachannel', (event: any) => {
        console.log('[WebRTC] Remote data channel received');
        this.dataChannel = event.channel;
        this._setupDataChannel(this.dataChannel);
      });
    }
  }

  private _setupDataChannel(channel: any): void {
    channel.addEventListener('open', () => {
      console.log('[WebRTC] Data channel open');
      this._connected = true;

      if (this._fallbackTimer) {
        clearTimeout(this._fallbackTimer);
        this._fallbackTimer = null;
      }
    });

    channel.addEventListener('close', () => {
      console.log('[WebRTC] Data channel closed');
      if (this._connected) {
        this._connected = false;
        this.disconnectHandlers.forEach((h) => h());
      }
    });

    channel.addEventListener('error', (err: any) => {
      console.error('[WebRTC] Data channel error:', err);
    });

    channel.addEventListener('message', (event: any) => {
      try {
        // react-native-webrtc delivers data as base64 strings
        const bytes = base64ToUint8(event.data);
        const msg = this._decode(bytes);
        this.messageHandlers.forEach((h) => h(msg));
      } catch (err) {
        console.error('[WebRTC] Failed to decode message:', err);
      }
    });
  }

  // -------------------------------------------------------
  // Signaling
  // -------------------------------------------------------

  private _sendSignaling(data: object): void {
    this.signalr
      .invoke('RelaySignaling', this.channelId, JSON.stringify(data))
      .catch((err: Error) => console.error('[WebRTC] Failed to relay signaling:', err));
  }

  private async _handleSignaling(rawData: string): Promise<void> {
    let data: any;
    try {
      data = JSON.parse(rawData);
    } catch {
      return;
    }

    if (data.type === 'data') return;

    if (data.type === 'sdp-offer') {
      console.log('[WebRTC] Received SDP offer');
      if (!this.peerConnection) {
        this._initiateWebRTC(false);
      }
      await this.peerConnection!.setRemoteDescription(
        new RTCSessionDescription(data.sdp)
      );
      const answer = await this.peerConnection!.createAnswer({});
      await this.peerConnection!.setLocalDescription(answer as any);
      this._sendSignaling({
        type: 'sdp-answer',
        sdp: {
          type: this.peerConnection!.localDescription!.type,
          sdp: this.peerConnection!.localDescription!.sdp,
        },
      });
    } else if (data.type === 'sdp-answer') {
      console.log('[WebRTC] Received SDP answer');
      await this.peerConnection!.setRemoteDescription(
        new RTCSessionDescription(data.sdp)
      );
    } else if (data.type === 'ice-candidate') {
      if (this.peerConnection && data.candidate) {
        try {
          await this.peerConnection.addIceCandidate(
            new RTCIceCandidate(data.candidate)
          );
        } catch (err) {
          console.warn('[WebRTC] Failed to add ICE candidate:', err);
        }
      }
    }
  }

  // -------------------------------------------------------
  // SignalR fallback
  // -------------------------------------------------------

  private _switchToSignalRFallback(): void {
    if (this._fallbackActive) return;
    this._fallbackActive = true;
    this._connected = true;

    console.log('[WebRTC] SignalR fallback activated');

    this._boundFallbackDataHandler = (_peerId: string, rawData: string) => {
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
    this.signalr.on('SignalingMessage', this._boundFallbackDataHandler);
  }

  private _sendViaSignalR(encoded: Uint8Array): void {
    const base64 = uint8ToBase64(encoded);
    this.signalr
      .invoke(
        'RelaySignaling',
        this.channelId,
        JSON.stringify({ type: 'data', payload: base64 })
      )
      .catch((err: Error) => console.error('[WebRTC] SignalR relay failed:', err));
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

export default WebRTCTransport;
