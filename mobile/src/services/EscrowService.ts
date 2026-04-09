import crypto from 'crypto-browserify';
import { ethers } from 'ethers';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SECRET_PREFIX = '@redatium:escrow_secret:';

class EscrowService {
  /**
   * Store a secret in AsyncStorage keyed by purchase/request ID
   */
  async storeSecret(id: string, secret: Buffer): Promise<void> {
    await AsyncStorage.setItem(`${SECRET_PREFIX}${id}`, secret.toString('hex'));
  }

  /**
   * Retrieve a stored secret by purchase/request ID
   */
  async getStoredSecret(id: string): Promise<Buffer | null> {
    const hex = await AsyncStorage.getItem(`${SECRET_PREFIX}${id}`);
    if (!hex) return null;
    return Buffer.from(hex, 'hex');
  }

  /**
   * Remove a stored secret
   */
  async clearStoredSecret(id: string): Promise<void> {
    await AsyncStorage.removeItem(`${SECRET_PREFIX}${id}`);
  }

  /**
   * Generate a 32-byte random secret
   */
  generateSecret(): Buffer {
    return crypto.randomBytes(32);
  }

  /**
   * Compute hashLock = keccak256(secret)
   */
  computeHashLock(secret: Buffer): string {
    return ethers.utils.keccak256(secret);
  }

  /**
   * Split secret into N shards using deterministic XOR scheme.
   * Each shard is 32 bytes, derived via HMAC-SHA256(secret, index).
   * Given the same secret and numPieces, always produces the same shards.
   * The last shard = secret XOR (shard_1 XOR shard_2 XOR ... XOR shard_N-1)
   * Missing any single shard makes reconstruction impossible.
   */
  splitSecret(secret: Buffer, numPieces: number): Buffer[] {
    if (numPieces < 1) {
      throw new Error('Need at least 1 piece');
    }
    if (numPieces === 1) {
      return [Buffer.from(secret)];
    }

    const shards: Buffer[] = [];
    let xorAccumulator = Buffer.alloc(32, 0);

    for (let i = 0; i < numPieces - 1; i++) {
      // Deterministic shard: HMAC-SHA256(secret, "shard-<index>")
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(`shard-${i}`);
      const shard = hmac.digest();
      shards.push(shard);
      for (let j = 0; j < 32; j++) {
        xorAccumulator[j] ^= shard[j];
      }
    }

    const lastShard = Buffer.alloc(32);
    for (let j = 0; j < 32; j++) {
      lastShard[j] = secret[j] ^ xorAccumulator[j];
    }
    shards.push(lastShard);

    return shards;
  }

  /**
   * Reconstruct secret from shards by XORing all together
   */
  reconstructSecret(shards: Buffer[]): Buffer {
    const result = Buffer.alloc(32, 0);
    for (const shard of shards) {
      for (let j = 0; j < 32; j++) {
        result[j] ^= shard[j];
      }
    }
    return result;
  }
}

export const escrowService = new EscrowService();
