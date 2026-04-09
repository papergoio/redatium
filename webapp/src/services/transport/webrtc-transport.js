/**
 * WebRTC Transport (Webapp - plain JavaScript)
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

// STUN servers for ICE candidate gathering
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

// Message prefix bytes
const PREFIX = {
  CHUNK_DATA: 0x01,
  SIGNED_STATE_DELIVERY: 0x02,
  SIGNED_STATE_ACK: 0x03,
  CONCLUDE_REQUEST: 0x04,
  CONCLUDE_CONFIRM: 0x05,
};

// Timeout before falling back to SignalR relay (ms)
const WEBRTC_CONNECT_TIMEOUT = 10000;

// Data channel label
const DATA_CHANNEL_LABEL = 'redatium-transfer';

/**
 * Resolve the 1-byte prefix for a ProtocolMessage.
 * @param {{ type: string, payload: object }} msg
 * @returns {number}
 */
function prefixForMessage(msg) {
  if (msg.type === 'CHUNK_DATA') return PREFIX.CHUNK_DATA;
  // Determine sub-type from payload context flags
  if (msg.payload?._concludeConfirm) return PREFIX.CONCLUDE_CONFIRM;
  if (msg.payload?._concludeRequest) return PREFIX.CONCLUDE_REQUEST;
  if (msg.payload?._ack) return PREFIX.SIGNED_STATE_ACK;
  return PREFIX.SIGNED_STATE_DELIVERY;
}

class WebRTCTransport {
  /**
   * @param {string} channelId - The state channel / transfer channel ID
   * @param {import('@microsoft/signalr').HubConnection} signalrConnection - Active SignalR connection
   * @param {'buyer' | 'seller'} role - Determines who creates the SDP offer
   */
  constructor(channelId, signalrConnection, role) {
    this.channelId = channelId;
    this.signalr = signalrConnection;
    this.role = role;

    /** @type {RTCPeerConnection | null} */
    this.peerConnection = null;
    /** @type {RTCDataChannel | null} */
    this.dataChannel = null;

    /** @type {Array<(msg: object) => void>} */
    this.messageHandlers = [];
    /** @type {Array<() => void>} */
    this.disconnectHandlers = [];
    /** @type {Array<() => void>} */
    this.reconnectHandlers = [];

    this.connected = false;
    this._fallbackActive = false;
    this._fallbackTimer = null;
    this._disposed = false;

    // Bound handler references for cleanup
    this._boundSignalingHandler = null;
    this._boundPeerJoinedHandler = null;
    this._boundFallbackDataHandler = null;
  }

  // -------------------------------------------------------
  // ITransport interface
  // -------------------------------------------------------

  /**
   * Initiate peer discovery via SignalR and attempt WebRTC connection.
   * Automatically switches to SignalR fallback if WebRTC is not established
   * within WEBRTC_CONNECT_TIMEOUT ms.
   */
  async connect() {
    // 1. Join the SignalR channel group
    await this.signalr.invoke('JoinChannel', this.channelId);
    console.log(`[WebRTC] Joined SignalR channel group: ${this.channelId}`);

    // 2. Listen for signaling messages relayed through SignalR
    this._boundSignalingHandler = (peerId, data) => {
      this._handleSignaling(data);
    };
    this.signalr.on('SignalingMessage', this._boundSignalingHandler);

    // 3. Listen for peer arrival — the buyer initiates the WebRTC offer
    this._boundPeerJoinedHandler = (peerId) => {
      console.log(`[WebRTC] Peer joined: ${peerId}`);
      if (this.role === 'buyer' && !this.peerConnection) {
        this._initiateWebRTC(true);
      }
    };
    this.signalr.on('PeerJoined', this._boundPeerJoinedHandler);

    // If we are the seller, prepare to receive an offer
    if (this.role === 'seller') {
      this._initiateWebRTC(false);
    }

    // 4. Fallback timer — if WebRTC doesn't connect in time, switch to SignalR relay
    this._fallbackTimer = setTimeout(() => {
      if (!this.connected && !this._disposed) {
        console.warn('[WebRTC] Timeout reached, switching to SignalR fallback');
        this._switchToSignalRFallback();
      }
    }, WEBRTC_CONNECT_TIMEOUT);
  }

  /**
   * Send a ProtocolMessage to the remote peer.
   * @param {{ type: string, payload: object }} msg
   */
  send(msg) {
    const encoded = this._encode(msg);

    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(encoded);
    } else if (this._fallbackActive) {
      this._sendViaSignalR(encoded);
    } else {
      console.warn('[WebRTC] Cannot send: no open data channel and fallback not active');
    }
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
   * Tear down the transport — close WebRTC and leave SignalR group.
   */
  disconnect() {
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

    // Remove SignalR listeners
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

    this.connected = false;
    this._fallbackActive = false;
    console.log('[WebRTC] Disconnected');
  }

  /**
   * @returns {boolean}
   */
  isConnected() {
    return this.connected;
  }

  // -------------------------------------------------------
  // WebRTC lifecycle
  // -------------------------------------------------------

  /**
   * Create the RTCPeerConnection and — if initiator — the data channel + SDP offer.
   * @param {boolean} isInitiator
   */
  _initiateWebRTC(isInitiator) {
    if (this.peerConnection) return;

    console.log(`[WebRTC] Creating peer connection (initiator=${isInitiator})`);

    this.peerConnection = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    // Forward ICE candidates to peer via SignalR
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this._sendSignaling({
          type: 'ice-candidate',
          candidate: event.candidate.toJSON(),
        });
      }
    };

    this.peerConnection.oniceconnectionstatechange = () => {
      const state = this.peerConnection?.iceConnectionState;
      console.log(`[WebRTC] ICE state: ${state}`);

      if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        if (this.connected) {
          this.connected = false;
          this.disconnectHandlers.forEach((h) => h());

          // Attempt reconnect via SignalR fallback if not already disposed
          if (!this._disposed && !this._fallbackActive) {
            console.warn('[WebRTC] Connection lost, switching to SignalR fallback');
            this._switchToSignalRFallback();
            this.reconnectHandlers.forEach((h) => h());
          }
        }
      }
    };

    if (isInitiator) {
      // Create the data channel and then generate an SDP offer
      this.dataChannel = this.peerConnection.createDataChannel(DATA_CHANNEL_LABEL, {
        ordered: true,
      });
      this._setupDataChannel(this.dataChannel);

      this.peerConnection
        .createOffer()
        .then((offer) => this.peerConnection.setLocalDescription(offer))
        .then(() => {
          this._sendSignaling({
            type: 'sdp-offer',
            sdp: this.peerConnection.localDescription.toJSON(),
          });
        })
        .catch((err) => console.error('[WebRTC] Offer creation failed:', err));
    } else {
      // Wait for the remote data channel
      this.peerConnection.ondatachannel = (event) => {
        console.log('[WebRTC] Remote data channel received');
        this.dataChannel = event.channel;
        this._setupDataChannel(this.dataChannel);
      };
    }
  }

  /**
   * Wire up data channel events.
   * @param {RTCDataChannel} channel
   */
  _setupDataChannel(channel) {
    channel.binaryType = 'arraybuffer';

    channel.onopen = () => {
      console.log('[WebRTC] Data channel open');
      this.connected = true;

      // Cancel the fallback timer
      if (this._fallbackTimer) {
        clearTimeout(this._fallbackTimer);
        this._fallbackTimer = null;
      }
    };

    channel.onclose = () => {
      console.log('[WebRTC] Data channel closed');
      if (this.connected) {
        this.connected = false;
        this.disconnectHandlers.forEach((h) => h());
      }
    };

    channel.onerror = (err) => {
      console.error('[WebRTC] Data channel error:', err);
    };

    channel.onmessage = (event) => {
      try {
        const msg = this._decode(event.data);
        this.messageHandlers.forEach((h) => h(msg));
      } catch (err) {
        console.error('[WebRTC] Failed to decode message:', err);
      }
    };
  }

  // -------------------------------------------------------
  // Signaling
  // -------------------------------------------------------

  /**
   * Send a signaling payload to the remote peer via SignalR.
   * @param {object} data
   */
  _sendSignaling(data) {
    this.signalr
      .invoke('RelaySignaling', this.channelId, JSON.stringify(data))
      .catch((err) => console.error('[WebRTC] Failed to relay signaling:', err));
  }

  /**
   * Handle an incoming signaling message from the remote peer.
   * @param {string} rawData - JSON string
   */
  async _handleSignaling(rawData) {
    let data;
    try {
      data = JSON.parse(rawData);
    } catch {
      return; // Not a signaling message
    }

    // Ignore fallback data messages in signaling handler
    if (data.type === 'data') return;

    if (data.type === 'sdp-offer') {
      console.log('[WebRTC] Received SDP offer');
      if (!this.peerConnection) {
        this._initiateWebRTC(false);
      }
      await this.peerConnection.setRemoteDescription(data.sdp);
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      this._sendSignaling({
        type: 'sdp-answer',
        sdp: this.peerConnection.localDescription.toJSON(),
      });
    } else if (data.type === 'sdp-answer') {
      console.log('[WebRTC] Received SDP answer');
      await this.peerConnection.setRemoteDescription(data.sdp);
    } else if (data.type === 'ice-candidate') {
      if (this.peerConnection && data.candidate) {
        await this.peerConnection.addIceCandidate(data.candidate).catch((err) =>
          console.warn('[WebRTC] Failed to add ICE candidate:', err)
        );
      }
    }
  }

  // -------------------------------------------------------
  // SignalR fallback
  // -------------------------------------------------------

  /**
   * Switch to routing all data messages through SignalR instead of WebRTC.
   */
  _switchToSignalRFallback() {
    if (this._fallbackActive) return;
    this._fallbackActive = true;
    this.connected = true;

    console.log('[WebRTC] SignalR fallback activated');

    // Listen for relayed data messages
    this._boundFallbackDataHandler = (peerId, rawData) => {
      try {
        const parsed = JSON.parse(rawData);
        if (parsed.type === 'data') {
          const bytes = Uint8Array.from(atob(parsed.payload), (c) => c.charCodeAt(0));
          const msg = this._decode(bytes.buffer);
          this.messageHandlers.forEach((h) => h(msg));
        }
      } catch {
        // Not a data relay message — ignore
      }
    };
    this.signalr.on('SignalingMessage', this._boundFallbackDataHandler);
  }

  /**
   * Send raw encoded bytes via SignalR as a base64 data relay message.
   * @param {Uint8Array} encoded
   */
  _sendViaSignalR(encoded) {
    const base64 = btoa(String.fromCharCode(...encoded));
    this.signalr
      .invoke(
        'RelaySignaling',
        this.channelId,
        JSON.stringify({ type: 'data', payload: base64 })
      )
      .catch((err) => console.error('[WebRTC] SignalR relay failed:', err));
  }

  // -------------------------------------------------------
  // Encoding / Decoding
  // -------------------------------------------------------

  /**
   * Encode a ProtocolMessage into a Uint8Array with a 1-byte prefix.
   * @param {{ type: string, payload: object }} msg
   * @returns {Uint8Array}
   */
  _encode(msg) {
    const prefix = prefixForMessage(msg);

    if (msg.type === 'CHUNK_DATA') {
      const chunkData = msg.payload.data;
      // Encode chunk index as 4-byte big-endian after prefix
      const result = new Uint8Array(1 + 4 + chunkData.length);
      result[0] = prefix;
      const view = new DataView(result.buffer);
      view.setUint32(1, msg.payload.chunkIndex, false);
      result.set(chunkData, 5);
      return result;
    }

    // Signed state variants — JSON payload
    const json = JSON.stringify(msg.payload);
    const bytes = new TextEncoder().encode(json);
    const result = new Uint8Array(1 + bytes.length);
    result[0] = prefix;
    result.set(bytes, 1);
    return result;
  }

  /**
   * Decode an ArrayBuffer received from the data channel into a ProtocolMessage.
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

    // All signed-state variants decode to SIGNED_STATE with a sub-type hint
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

export default WebRTCTransport;
export { PREFIX, ICE_SERVERS, WEBRTC_CONNECT_TIMEOUT };
