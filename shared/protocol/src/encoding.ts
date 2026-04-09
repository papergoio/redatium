import { keccak_256 } from '@noble/hashes/sha3.js';
import type { ChannelState } from './types.js';

// =========================================================
// Hex / Bytes helpers
// =========================================================

export function hexToBytes(hex: string): Uint8Array {
  const h = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (h.length % 2 !== 0) throw new Error('Hex string must have even length');
  const bytes = new Uint8Array(h.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(h.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '0x';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * ABI-encode an unsigned integer into a fixed-width big-endian byte array.
 * Always pads to 32 bytes for abi.encode compatibility.
 */
export function encodeUint(value: bigint | number): Uint8Array {
  const v = BigInt(value);
  if (v < 0n) throw new Error('encodeUint: value must be non-negative');
  const result = new Uint8Array(32);
  // Fill from the right (big-endian)
  let remaining = v;
  for (let i = 31; i >= 0; i--) {
    result[i] = Number(remaining & 0xFFn);
    remaining >>= 8n;
  }
  return result;
}

/**
 * ABI-encode a bytes32 value (left-padded to 32 bytes).
 */
function encodeBytes32(hex: string): Uint8Array {
  const bytes = hexToBytes(hex);
  if (bytes.length !== 32) throw new Error(`Expected 32 bytes, got ${bytes.length}`);
  return bytes;
}

/**
 * ABI-encode an address (left-padded to 32 bytes).
 */
function encodeAddress(addr: string): Uint8Array {
  const bytes = hexToBytes(addr);
  if (bytes.length !== 20) throw new Error(`Expected 20 bytes for address, got ${bytes.length}`);
  const result = new Uint8Array(32);
  result.set(bytes, 12); // left-pad with 12 zero bytes
  return result;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, a) => sum + a.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

function keccak256(data: Uint8Array): Uint8Array {
  return keccak_256(data);
}

function keccak256Hex(data: Uint8Array): string {
  return bytesToHex(keccak256(data));
}

// =========================================================
// EIP-712 constants
// =========================================================

export const EIP712_DOMAIN = {
  name: 'Redatium',
  version: '1',
  chainId: 11155111,        // Sepolia
} as const;

export const CHANNEL_STATE_TYPE = {
  ChannelState: [
    { name: 'channelId',     type: 'bytes32' },
    { name: 'stateType',     type: 'uint8' },
    { name: 'turnNum',       type: 'uint48' },
    { name: 'sellerBalance', type: 'uint128' },
    { name: 'buyerBalance',  type: 'uint128' },
    { name: 'chunkHash',     type: 'bytes32' },
    { name: 'chunkIndex',    type: 'uint32' },
    { name: 'totalChunks',   type: 'uint32' },
    { name: 'pricePerChunk', type: 'uint128' },
    { name: 'datasetId',     type: 'bytes32' },
  ],
};

// Pre-computed type hashes as strings
const DOMAIN_TYPE_STRING = 'EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)';
const CHANNEL_STATE_TYPE_STRING = 'ChannelState(bytes32 channelId,uint8 stateType,uint48 turnNum,uint128 sellerBalance,uint128 buyerBalance,bytes32 chunkHash,uint32 chunkIndex,uint32 totalChunks,uint128 pricePerChunk,bytes32 datasetId)';

export const DOMAIN_TYPE_HASH = keccak256(new TextEncoder().encode(DOMAIN_TYPE_STRING));
export const CHANNEL_STATE_TYPE_HASH = keccak256(new TextEncoder().encode(CHANNEL_STATE_TYPE_STRING));

// =========================================================
// Channel ID
// =========================================================

/**
 * Compute channelId = keccak256(abi.encodePacked(seller, buyer, nonce))
 * Matches contract: keccak256(abi.encodePacked(seller, buyer, channelNonce))
 *
 * abi.encodePacked for (address, address, uint256) = 20 + 20 + 32 = 72 bytes
 */
export function computeChannelId(seller: string, buyer: string, nonce: number): string {
  const sellerBytes = hexToBytes(seller); // 20 bytes
  const buyerBytes = hexToBytes(buyer);   // 20 bytes
  // uint256 nonce as 32 bytes big-endian
  const nonceBytes = new Uint8Array(32);
  let remaining = BigInt(nonce);
  for (let i = 31; i >= 0; i--) {
    nonceBytes[i] = Number(remaining & 0xFFn);
    remaining >>= 8n;
  }
  return keccak256Hex(concat(sellerBytes, buyerBytes, nonceBytes));
}

// =========================================================
// EIP-712 Domain Separator
// =========================================================

/**
 * Compute the EIP-712 domain separator.
 * domainSeparator = keccak256(abi.encode(
 *   DOMAIN_TYPE_HASH,
 *   keccak256(bytes(name)),
 *   keccak256(bytes(version)),
 *   chainId,
 *   verifyingContract
 * ))
 */
export function computeDomainSeparator(verifyingContract: string, chainId: number = EIP712_DOMAIN.chainId): string {
  const nameHash = keccak256(new TextEncoder().encode(EIP712_DOMAIN.name));
  const versionHash = keccak256(new TextEncoder().encode(EIP712_DOMAIN.version));

  const encoded = concat(
    DOMAIN_TYPE_HASH,
    nameHash,
    versionHash,
    encodeUint(chainId),
    encodeAddress(verifyingContract),
  );

  return keccak256Hex(encoded);
}

// =========================================================
// Struct Hash
// =========================================================

/**
 * Compute the EIP-712 struct hash for a ChannelState.
 * structHash = keccak256(abi.encode(
 *   CHANNEL_STATE_TYPE_HASH,
 *   state.channelId,
 *   state.stateType,
 *   state.turnNum,
 *   state.sellerBalance,
 *   state.buyerBalance,
 *   state.chunkHash,
 *   state.chunkIndex,
 *   state.totalChunks,
 *   state.pricePerChunk,
 *   state.datasetId
 * ))
 */
export function computeStructHash(state: ChannelState): string {
  const encoded = concat(
    CHANNEL_STATE_TYPE_HASH,
    encodeBytes32(state.channelId),
    encodeUint(state.stateType),
    encodeUint(state.turnNum),
    encodeUint(state.sellerBalance),
    encodeUint(state.buyerBalance),
    encodeBytes32(state.chunkHash),
    encodeUint(state.chunkIndex),
    encodeUint(state.totalChunks),
    encodeUint(state.pricePerChunk),
    encodeBytes32(state.datasetId),
  );

  return keccak256Hex(encoded);
}

// =========================================================
// Full EIP-712 Hash
// =========================================================

/**
 * Compute the full EIP-712 hash for signing/recovery.
 * hash = keccak256("\x19\x01" + domainSeparator + structHash)
 */
export function hashState(state: ChannelState, verifyingContract: string, chainId?: number): string {
  const domainSeparator = hexToBytes(computeDomainSeparator(verifyingContract, chainId));
  const structHash = hexToBytes(computeStructHash(state));

  const prefix = new Uint8Array([0x19, 0x01]);
  return keccak256Hex(concat(prefix, domainSeparator, structHash));
}
