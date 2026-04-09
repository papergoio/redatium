// Types
export { StateType, type ChannelState, type SignedState, type ChannelConfig, type Role } from './types.js';

// Encoding
export {
  EIP712_DOMAIN,
  CHANNEL_STATE_TYPE,
  DOMAIN_TYPE_HASH,
  CHANNEL_STATE_TYPE_HASH,
  computeChannelId,
  computeDomainSeparator,
  computeStructHash,
  hashState,
  hexToBytes,
  bytesToHex,
  encodeUint,
} from './encoding.js';

// Transitions
export { validTransition } from './transitions.js';

// Channel logic
export {
  getMover,
  createSetupStates,
  createGameState,
  createAckState,
  createConcludeStates,
} from './channel-logic.js';

// Adapter interfaces
export { type ISigner } from './signer-adapter.js';
export { type IChainAdapter, type GasEstimate, type ChannelOnChain } from './chain-adapter.js';
export { type ITransport, type ProtocolMessage } from './transport-adapter.js';
export { type IClock } from './clock.js';
