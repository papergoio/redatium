/**
 * SignalR Fallback Transport (Webapp - plain JavaScript)
 *
 * Implements ITransport by routing all messages through the SignalR hub
 * at /hubs/transfer. Used when WebRTC fails to establish a direct peer
 * connection within the timeout window.
 *
 * Same message encoding as WebRTCTransport (1-byte prefix + payload),
 * transmitted as base64 inside a JSON envelope over SignalR.
 */

import { PREFIX } from './webrtc-transport';

class SignalRFallbackTransport {
  /**
   * @param {string} channelId - The state channel / transfer channel ID
   * @param {import('@microsoft/signalr').HubConnection} signalrConnection - Active SignalR connection
   */
  constructor(channelId, signalrConnection) {
    this.channelId = channelId;
    this.signalr = signalrConnection;

    /** @type {Array<(msg: object) => void>} */
    this.messageHandlers = [];
    /** @type {Array<() => void>} */
    this.disconnectHandlers = [];
    /** @type {Array<() => void>} */
    this.reconnectHandlers = [];

    this.connected = false;
    this._disposed = false;
    this._boundDataHandler = null;
  }

  // -------------------------------------------------------
  // ITransport interface
  // -------------------------------------------------------

  /**
   * Join the SignalR channel group and begin listening for relayed data messages.
   */
  async connect() {
    await this.signalr.invoke('JoinChannel', this.channelId);
    console.log(`[SignalR-Fallback] Joined channel group: ${this.channelId}`);

    this._boundDataHandler = (peerId, rawData) => {
      try {
        const parsed = JSON.parse(rawData);
        if (parsed.type === 'data') {
          const bytes = Uint8Array.from(atob(parsed.payload), (c) => c.charCodeAt(0));
          const msg = this._decode(bytes.buffer);
          this.messageHandlers.forEach((h) => h(msg));
        }
      } catch {
        // Not a data message — ignore
      }
    };
    this.signalr.on('SignalingMessage', this._boundDataHandler);

    // Monitor SignalR connection state for disconnect/reconnect
    this.signalr.onclose(() => {
      if (!this._disposed && this.connected) {
        this.connected = false;
        this.disconnectHandlers.forEach((h) => h());
      }
    });

    this.signalr.onreconnected(() => {
      if (!this._disposed) {
        // Re-join the channel group after reconnection
        this.signalr.invoke('JoinChannel', this.channelId).catch((err) =>
          console.warn('[SignalR-Fallback] Re-join failed:', err)
        );
        this.connected = true;
        this.reconnectHandlers.forEach((h) => h());
      }
    });

    this.connected = true;
  }

  /**
   * Send a ProtocolMessage to the remote peer via SignalR relay.
   * @param {{ type: string, payload: object }} msg
   */
  send(msg) {
    if (!this.connected) {
      console.warn('[SignalR-Fallback] Cannot send: not connected');
      return;
    }

    const encoded = this._encode(msg);
    const base64 = btoa(String.fromCharCode(...encoded));

    this.signalr
      .invoke(
        'RelaySignaling',
        this.channelId,
        JSON.stringify({ type: 'data', payload: base64 })
      )
      .catch((err) => console.error('[SignalR-Fallback] Send failed:', err));
  }

  /**
   * @param {(msg: object) => void} handler
   */
  onMessage(handler) {
    this.messageHandlers.push(handler);
  }

  /**
   * @param {() => void} handler
   */
  onDisconnect(handler) {
    this.disconnectHandlers.push(handler);
  }

  /**
   * @param {() => void} handler
   */
  onReconnect(handler) {
    this.reconnectHandlers.push(handler);
  }

  /**
   * Leave the SignalR channel group and clean up.
   */
  disconnect() {
    this._disposed = true;
    this.connected = false;

    if (this._boundDataHandler) {
      this.signalr.off('SignalingMessage', this._boundDataHandler);
      this._boundDataHandler = null;
    }

    this.signalr.invoke('LeaveChannel', this.channelId).catch(() => {});
    console.log('[SignalR-Fallback] Disconnected');
  }

  /**
   * @returns {boolean}
   */
  isConnected() {
    return this.connected;
  }

  // -------------------------------------------------------
  // Encoding / Decoding  (mirrors WebRTCTransport)
  // -------------------------------------------------------

  /**
   * Resolve the 1-byte prefix for a ProtocolMessage.
   * @param {{ type: string, payload: object }} msg
   * @returns {number}
   */
  _prefixForMessage(msg) {
    if (msg.type === 'CHUNK_DATA') return PREFIX.CHUNK_DATA;
    if (msg.payload?._concludeConfirm) return PREFIX.CONCLUDE_CONFIRM;
    if (msg.payload?._concludeRequest) return PREFIX.CONCLUDE_REQUEST;
    if (msg.payload?._ack) return PREFIX.SIGNED_STATE_ACK;
    return PREFIX.SIGNED_STATE_DELIVERY;
  }

  /**
   * Encode a ProtocolMessage into a Uint8Array with a 1-byte prefix.
   * @param {{ type: string, payload: object }} msg
   * @returns {Uint8Array}
   */
  _encode(msg) {
    const prefix = this._prefixForMessage(msg);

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

  /**
   * Decode an ArrayBuffer into a ProtocolMessage.
   * @param {ArrayBuffer} buffer
   * @returns {{ type: string, payload: object }}
   */
  _decode(buffer) {
    const bytes = new Uint8Array(buffer);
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
    };
  }
}

export default SignalRFallbackTransport;
