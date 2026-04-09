/**
 * StateStorageService
 *
 * Persistent storage for state channel data using AsyncStorage.
 * Schema matches the ForceMove protocol with full state history,
 * ephemeral key references, and delegation tracking.
 *
 * Storage schema per spec Section 8.3.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Channel, SignedState, ChannelState } from './StateChannelEngine';
import type { SignedDelegation } from './EphemeralKeyManager';

// =========================================================
// TYPES
// =========================================================

export type ChannelStatus =
  | 'proposed'
  | 'accepted'
  | 'funding'
  | 'funded'
  | 'active'
  | 'concluding'
  | 'concluded'
  | 'disputed'
  | 'withdrawn'
  | 'closed';

export interface ChannelStore {
  channelId: string;
  channel: Channel;
  role: 'buyer' | 'seller';
  ephemeralKey: string;             // encrypted ephemeral private key (hex)
  delegation: SignedDelegation;
  stateHistory: SignedState[];
  receivedChunks: number[];
  status: ChannelStatus;
  createdAt: number;
  updatedAt: number;
}

// =========================================================
// LEGACY TYPES (for backward compatibility during migration)
// =========================================================

export interface StoredSignedState {
  channelId: string;
  turnNum: number;
  allocation0: string;
  allocation1: string;
  isFinal: boolean;
  appDataJson?: string;
  signature0: string;
  signature1: string;
  walletSignature0?: string;
  walletSignature1?: string;
  walletDisputeTurnNum?: number;
  savedAt: number;
}

export interface StoredChannelInfo {
  channelId: string;
  participant0: string;
  participant1: string;
  channelType: string;
  status: string;
  savedAt: number;
}

// =========================================================
// STORAGE KEYS
// =========================================================

const CHANNEL_STORE_PREFIX = '@redatium:channel_store:';
const CHANNEL_INDEX_KEY = '@redatium:channel_index';

// Legacy prefixes (kept for migration / backward compatibility)
const LEGACY_STATE_PREFIX = '@redatium:channel_state:';
const LEGACY_INFO_PREFIX = '@redatium:channel_info:';

// =========================================================
// STATE STORAGE SERVICE
// =========================================================

class StateStorageService {
  // =========================================================
  // NEW API: ChannelStore CRUD
  // =========================================================

  /**
   * Save a full channel store record.
   */
  async saveChannelStore(store: ChannelStore): Promise<void> {
    try {
      const key = `${CHANNEL_STORE_PREFIX}${store.channelId}`;
      store.updatedAt = Date.now();
      await AsyncStorage.setItem(key, JSON.stringify(store));
      await this._addToIndex(store.channelId);
      console.log('[StateStorage] Saved channel store:', store.channelId, 'status:', store.status);
    } catch (err) {
      console.warn('[StateStorage] Failed to save channel store:', err);
    }
  }

  /**
   * Load a channel store by channelId.
   */
  async getChannelStore(channelId: string): Promise<ChannelStore | null> {
    try {
      const key = `${CHANNEL_STORE_PREFIX}${channelId}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[StateStorage] Failed to get channel store:', err);
      return null;
    }
  }

  /**
   * Update specific fields of a channel store.
   */
  async updateChannelStore(
    channelId: string,
    updates: Partial<Pick<ChannelStore, 'status' | 'stateHistory' | 'receivedChunks' | 'ephemeralKey' | 'delegation'>>,
  ): Promise<void> {
    try {
      const existing = await this.getChannelStore(channelId);
      if (!existing) {
        console.warn('[StateStorage] Cannot update non-existent channel store:', channelId);
        return;
      }

      const updated: ChannelStore = {
        ...existing,
        ...updates,
        updatedAt: Date.now(),
      };

      const key = `${CHANNEL_STORE_PREFIX}${channelId}`;
      await AsyncStorage.setItem(key, JSON.stringify(updated));
      console.log('[StateStorage] Updated channel store:', channelId, 'fields:', Object.keys(updates).join(', '));
    } catch (err) {
      console.warn('[StateStorage] Failed to update channel store:', err);
    }
  }

  /**
   * Append a signed state to the channel's state history.
   */
  async appendState(channelId: string, signedState: SignedState): Promise<void> {
    try {
      const store = await this.getChannelStore(channelId);
      if (!store) {
        console.warn('[StateStorage] Cannot append state to non-existent channel:', channelId);
        return;
      }

      store.stateHistory.push(signedState);
      store.updatedAt = Date.now();

      const key = `${CHANNEL_STORE_PREFIX}${channelId}`;
      await AsyncStorage.setItem(key, JSON.stringify(store));
      console.log('[StateStorage] Appended state, turnNum:', signedState.state.turnNum, 'history length:', store.stateHistory.length);
    } catch (err) {
      console.warn('[StateStorage] Failed to append state:', err);
    }
  }

  /**
   * Record a received chunk index.
   */
  async addReceivedChunk(channelId: string, chunkIndex: number): Promise<void> {
    try {
      const store = await this.getChannelStore(channelId);
      if (!store) return;

      if (!store.receivedChunks.includes(chunkIndex)) {
        store.receivedChunks.push(chunkIndex);
        store.receivedChunks.sort((a, b) => a - b);
        store.updatedAt = Date.now();

        const key = `${CHANNEL_STORE_PREFIX}${channelId}`;
        await AsyncStorage.setItem(key, JSON.stringify(store));
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to add received chunk:', err);
    }
  }

  /**
   * Get the latest signed state from a channel's history.
   */
  async getLatestSignedState(channelId: string): Promise<SignedState | null> {
    const store = await this.getChannelStore(channelId);
    if (!store || store.stateHistory.length === 0) return null;
    return store.stateHistory[store.stateHistory.length - 1];
  }

  /**
   * List all stored channel IDs.
   */
  async getAllChannelIds(): Promise<string[]> {
    try {
      const data = await AsyncStorage.getItem(CHANNEL_INDEX_KEY);
      return data ? JSON.parse(data) : [];
    } catch (err) {
      console.warn('[StateStorage] Failed to list channels:', err);
      return [];
    }
  }

  /**
   * List all channel stores.
   */
  async getAllChannelStores(): Promise<ChannelStore[]> {
    const ids = await this.getAllChannelIds();
    const stores: ChannelStore[] = [];
    for (const id of ids) {
      const store = await this.getChannelStore(id);
      if (store) stores.push(store);
    }
    return stores;
  }

  /**
   * Remove a channel store.
   */
  async removeChannelStore(channelId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${CHANNEL_STORE_PREFIX}${channelId}`);
      await this._removeFromIndex(channelId);
      console.log('[StateStorage] Removed channel store:', channelId);
    } catch (err) {
      console.warn('[StateStorage] Failed to remove channel store:', err);
    }
  }

  /**
   * Clear all channel stores.
   */
  async clearAllChannelStores(): Promise<void> {
    try {
      const ids = await this.getAllChannelIds();
      const keys = ids.map(id => `${CHANNEL_STORE_PREFIX}${id}`);
      keys.push(CHANNEL_INDEX_KEY);
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(keys);
        console.log('[StateStorage] Cleared all channel stores:', ids.length, 'channels');
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to clear all channel stores:', err);
    }
  }

  // =========================================================
  // LEGACY API (backward compatibility for callers not yet migrated)
  // =========================================================

  /**
   * @deprecated Use saveChannelStore + appendState instead.
   * Saves a signed state in the legacy format.
   */
  async saveLatestState(channelId: string, signedState: StoredSignedState): Promise<void> {
    try {
      const key = `${LEGACY_STATE_PREFIX}${channelId}`;
      const hasBothSigs = !!signedState.signature0 && !!signedState.signature1;
      const existing = await this.getLatestState(channelId);

      if (hasBothSigs) {
        const data: any = { ...signedState, savedAt: Date.now() };
        if (!data.walletSignature0 && existing?.walletSignature0) {
          data.walletSignature0 = existing.walletSignature0;
        }
        if (!data.walletSignature1 && existing?.walletSignature1) {
          data.walletSignature1 = existing.walletSignature1;
        }
        if (!data.walletDisputeTurnNum && existing?.walletDisputeTurnNum) {
          data.walletDisputeTurnNum = existing.walletDisputeTurnNum;
        }
        await AsyncStorage.setItem(key, JSON.stringify(data));
        console.log('[StateStorage] Saved co-signed state for channel:', channelId, 'turnNum:', signedState.turnNum);
      } else {
        if (existing?.signature0 && existing?.signature1) {
          return;
        }
        const data = { ...signedState, savedAt: Date.now() };
        await AsyncStorage.setItem(key, JSON.stringify(data));
        console.log('[StateStorage] Saved state for channel:', channelId, 'turnNum:', signedState.turnNum);
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to save state:', err);
    }
  }

  /**
   * @deprecated Use getLatestSignedState instead.
   * Gets the latest state in legacy format.
   */
  async getLatestState(channelId: string): Promise<StoredSignedState | null> {
    try {
      const key = `${LEGACY_STATE_PREFIX}${channelId}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[StateStorage] Failed to get state:', err);
      return null;
    }
  }

  /**
   * @deprecated Use saveChannelStore instead.
   */
  async saveChannelInfo(channelId: string, channelInfo: StoredChannelInfo): Promise<void> {
    try {
      const key = `${LEGACY_INFO_PREFIX}${channelId}`;
      const data = { ...channelInfo, savedAt: Date.now() };
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (err) {
      console.warn('[StateStorage] Failed to save channel info:', err);
    }
  }

  /**
   * @deprecated Use getChannelStore instead.
   */
  async getChannelInfo(channelId: string): Promise<StoredChannelInfo | null> {
    try {
      const key = `${LEGACY_INFO_PREFIX}${channelId}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[StateStorage] Failed to get channel info:', err);
      return null;
    }
  }

  /**
   * @deprecated Use getAllChannelIds instead.
   */
  async getAllChannels(): Promise<string[]> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      return allKeys
        .filter(k => k.startsWith(LEGACY_INFO_PREFIX))
        .map(k => k.replace(LEGACY_INFO_PREFIX, ''));
    } catch (err) {
      console.warn('[StateStorage] Failed to list channels:', err);
      return [];
    }
  }

  /**
   * @deprecated Use removeChannelStore instead.
   */
  async clearChannel(channelId: string): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        `${LEGACY_STATE_PREFIX}${channelId}`,
        `${LEGACY_INFO_PREFIX}${channelId}`,
        `${CHANNEL_STORE_PREFIX}${channelId}`,
      ]);
      await this._removeFromIndex(channelId);
      console.log('[StateStorage] Cleared data for channel:', channelId);
    } catch (err) {
      console.warn('[StateStorage] Failed to clear channel:', err);
    }
  }

  /**
   * @deprecated Use clearAllChannelStores instead.
   */
  async clearAllChannels(): Promise<void> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const channelKeys = allKeys.filter(
        k =>
          k.startsWith(LEGACY_STATE_PREFIX) ||
          k.startsWith(LEGACY_INFO_PREFIX) ||
          k.startsWith(CHANNEL_STORE_PREFIX) ||
          k === CHANNEL_INDEX_KEY,
      );
      if (channelKeys.length > 0) {
        await AsyncStorage.multiRemove(channelKeys);
        console.log('[StateStorage] Cleared all channel data:', channelKeys.length, 'keys');
      } else {
        console.log('[StateStorage] No channel data to clear');
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to clear all channels:', err);
    }
  }

  // =========================================================
  // PRIVATE HELPERS
  // =========================================================

  private async _addToIndex(channelId: string): Promise<void> {
    try {
      const ids = await this.getAllChannelIds();
      if (!ids.includes(channelId)) {
        ids.push(channelId);
        await AsyncStorage.setItem(CHANNEL_INDEX_KEY, JSON.stringify(ids));
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to update index:', err);
    }
  }

  private async _removeFromIndex(channelId: string): Promise<void> {
    try {
      const ids = await this.getAllChannelIds();
      const filtered = ids.filter(id => id !== channelId);
      await AsyncStorage.setItem(CHANNEL_INDEX_KEY, JSON.stringify(filtered));
    } catch (err) {
      console.warn('[StateStorage] Failed to update index:', err);
    }
  }
}

export default new StateStorageService();
