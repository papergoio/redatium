/**
 * State channel protocol messaging over WebRTC data channels.
 *
 * Supports two protocol versions:
 * - Legacy: flat JSON messages with 'type' at top level (STATE_PROPOSE, STATE_ACK, etc.)
 * - ForceMove: envelope messages { channelId, type, payload, timestamp }
 *
 * Binary Uint8Array messages are BitTorrent; UTF-8 JSON strings starting with '{' are
 * state channel messages.
 */

// =========================================================
// LEGACY MESSAGE TYPES (kept for backward compatibility)
// =========================================================

export const MSG_TYPES = {
  STATE_PROPOSE: 'STATE_PROPOSE',
  STATE_ACK: 'STATE_ACK',
  STATE_REJECT: 'STATE_REJECT',
  CHANNEL_CONCLUDE: 'CHANNEL_CONCLUDE',
  INITIAL_STATE_PROPOSE: 'INITIAL_STATE_PROPOSE',
  INITIAL_STATE_ACK: 'INITIAL_STATE_ACK',
  COOPERATIVE_CLOSE_PROPOSE: 'COOPERATIVE_CLOSE_PROPOSE',
  COOPERATIVE_CLOSE_ACK: 'COOPERATIVE_CLOSE_ACK',
};

// =========================================================
// FORCEMOVE MESSAGE TYPES
// =========================================================

export const FM_TYPES = {
  PROPOSE_CHANNEL: 'propose_channel',
  ACCEPT_CHANNEL: 'accept_channel',
  CONFIRM_FUNDING: 'confirm_funding',
  CHUNK_DELIVERY: 'chunk_delivery',
  PAYMENT_ACK: 'payment_ack',
  PROPOSE_CONCLUDE: 'propose_conclude',
  ACCEPT_CONCLUDE: 'accept_conclude',
};

const FM_TYPE_VALUES = Object.values(FM_TYPES);

// =========================================================
// FORCEMOVE STATE TYPES (matches mobile StateType enum)
// =========================================================

export const STATE_TYPE = {
  PRE_FUND_SETUP: 0,
  POST_FUND_SETUP: 1,
  GAME: 2,
  CONCLUDE: 3,
};

// =========================================================
// FORCEMOVE ENVELOPE HELPERS
// =========================================================

/**
 * Build a ForceMove protocol message envelope.
 */
function buildFMMessage(channelId, type, payload) {
  return {
    channelId,
    type,
    payload,
    timestamp: Date.now(),
  };
}

function safeSend(dataChannel, payload) {
  if (dataChannel.readyState !== 'open') {
    console.warn('[StateChannel] Cannot send, channel state:', dataChannel.readyState);
    return false;
  }
  dataChannel.send(JSON.stringify(payload, (_, v) => typeof v === 'bigint' ? v.toString() : v));
  return true;
}

// =========================================================
// FORCEMOVE SEND HELPERS
// =========================================================

/**
 * Send a propose_channel message (buyer → seller).
 * @param {RTCDataChannel} dataChannel
 * @param {string} channelId
 * @param {Object} channel - { buyer, seller, channelNonce, totalPrice, totalChunks }
 * @param {{ state: Object, signature: string }} signedState
 */
export function sendProposeChannel(dataChannel, channelId, channel, signedState, ephemeralAddress) {
  const msg = buildFMMessage(channelId, FM_TYPES.PROPOSE_CHANNEL, {
    channel,
    signedState,
    ephemeralAddress,
  });
  return safeSend(dataChannel, msg);
}

/**
 * Send an accept_channel message (seller → buyer).
 */
export function sendAcceptChannel(dataChannel, channelId, signedState, ephemeralAddress) {
  const msg = buildFMMessage(channelId, FM_TYPES.ACCEPT_CHANNEL, {
    signedState,
    ephemeralAddress,
  });
  return safeSend(dataChannel, msg);
}

/**
 * Send a confirm_funding message (either party).
 */
export function sendConfirmFunding(dataChannel, channelId, signedState) {
  const msg = buildFMMessage(channelId, FM_TYPES.CONFIRM_FUNDING, {
    signedState,
  });
  return safeSend(dataChannel, msg);
}

/**
 * Send a payment_ack message (buyer → seller after receiving chunk).
 */
export function sendPaymentAck(dataChannel, channelId, signedState) {
  const msg = buildFMMessage(channelId, FM_TYPES.PAYMENT_ACK, {
    signedState,
  });
  return safeSend(dataChannel, msg);
}

/**
 * Send a propose_conclude message (either party).
 */
export function sendProposeConclude(dataChannel, channelId, signedState, reason) {
  const msg = buildFMMessage(channelId, FM_TYPES.PROPOSE_CONCLUDE, {
    signedState,
    reason,
  });
  return safeSend(dataChannel, msg);
}

/**
 * Send an accept_conclude message (counterparty).
 */
export function sendAcceptConclude(dataChannel, channelId, signedState) {
  const msg = buildFMMessage(channelId, FM_TYPES.ACCEPT_CONCLUDE, {
    signedState,
  });
  return safeSend(dataChannel, msg);
}

// =========================================================
// FORCEMOVE PARSE / WAIT HELPERS
// =========================================================

/**
 * Parse a ForceMove protocol message.
 * Returns the parsed message if it matches the ForceMove envelope format, null otherwise.
 */
export function parseFMMessage(data) {
  if (typeof data !== 'string') return null;
  try {
    const msg = JSON.parse(data);
    if (
      msg &&
      typeof msg.channelId === 'string' &&
      typeof msg.type === 'string' &&
      msg.payload !== undefined &&
      typeof msg.timestamp === 'number' &&
      FM_TYPE_VALUES.includes(msg.type)
    ) {
      return msg;
    }
  } catch {
    // Not JSON
  }
  return null;
}

/**
 * Wait for a specific ForceMove message type on the data channel.
 * @param {RTCDataChannel} dataChannel
 * @param {string} messageType - One of FM_TYPES values
 * @param {number} [timeoutMs=30000]
 * @returns {Promise<Object>} The full envelope message
 */
export function waitForFMMessage(dataChannel, messageType, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timeout waiting for ${messageType}`));
    }, timeoutMs);

    const handler = (event) => {
      const msg = parseFMMessage(event.data);
      if (msg && msg.type === messageType) {
        cleanup();
        resolve(msg);
      }
    };

    const closeHandler = () => {
      cleanup();
      reject(new Error(`Channel closed while waiting for ${messageType}`));
    };

    const cleanup = () => {
      clearTimeout(timer);
      dataChannel.removeEventListener('message', handler);
      dataChannel.removeEventListener('close', closeHandler);
    };

    dataChannel.addEventListener('message', handler);
    dataChannel.addEventListener('close', closeHandler);
  });
}

// =========================================================
// LEGACY HELPERS (kept for backward compatibility)
// =========================================================

export function sendStatePropose(dataChannel, signedState) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.STATE_PROPOSE,
    state: signedState.state,
    signature: signedState.signature,
  });
}

export function sendStateAck(dataChannel, signedState) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.STATE_ACK,
    state: signedState.state,
    signature: signedState.signature,
  });
}

export function sendStateReject(dataChannel, reason) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.STATE_REJECT,
    reason,
  });
}

export function sendConclude(dataChannel, signedState) {
  const msg = {
    type: MSG_TYPES.CHANNEL_CONCLUDE,
    state: signedState.state,
    signature: signedState.signature,
  };
  if (signedState.walletCloseSignature) {
    msg.walletCloseSignature = signedState.walletCloseSignature;
  }
  return safeSend(dataChannel, msg);
}

export function sendInitialStatePropose(dataChannel, signedState) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.INITIAL_STATE_PROPOSE,
    state: signedState.state,
    signature: signedState.signature,
    walletSignature: signedState.walletSignature || '',
  });
}

export function sendInitialStateAck(dataChannel, signedState) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.INITIAL_STATE_ACK,
    state: signedState.state,
    signature: signedState.signature,
    walletSignature: signedState.walletSignature || '',
  });
}

export function sendCooperativeClosePropose(dataChannel, payload) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.COOPERATIVE_CLOSE_PROPOSE,
    channelId: payload.channelId,
    allocations: payload.allocations,
    walletCloseSignature: payload.walletCloseSignature,
    reason: payload.reason || '',
  });
}

export function sendCooperativeCloseAck(dataChannel, payload) {
  return safeSend(dataChannel, {
    type: MSG_TYPES.COOPERATIVE_CLOSE_ACK,
    channelId: payload.channelId,
    allocations: payload.allocations,
    walletCloseSignature: payload.walletCloseSignature,
    txHash: payload.txHash || '',
  });
}

/**
 * Parse a legacy or ForceMove message.
 * Returns the parsed message if it's a known type, null otherwise.
 */
export function parseMessage(data) {
  if (typeof data !== 'string') return null;
  try {
    const msg = JSON.parse(data);
    // Check ForceMove envelope first
    if (msg.channelId && msg.type && msg.payload !== undefined && msg.timestamp) {
      if (FM_TYPE_VALUES.includes(msg.type)) return msg;
    }
    // Check legacy format
    if (msg.type && Object.values(MSG_TYPES).includes(msg.type)) {
      return msg;
    }
  } catch {
    // Not JSON
  }
  return null;
}

/**
 * Wait for a legacy message type on the data channel.
 */
export function waitForMessage(dataChannel, messageType, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timeout waiting for ${messageType}`));
    }, timeoutMs);

    const handler = (event) => {
      const msg = parseMessage(event.data);
      if (msg && msg.type === messageType) {
        cleanup();
        resolve(msg);
      }
    };

    const closeHandler = () => {
      cleanup();
      reject(new Error(`Channel closed while waiting for ${messageType}`));
    };

    const cleanup = () => {
      clearTimeout(timer);
      dataChannel.removeEventListener('message', handler);
      dataChannel.removeEventListener('close', closeHandler);
    };

    dataChannel.addEventListener('message', handler);
    dataChannel.addEventListener('close', closeHandler);
  });
}
