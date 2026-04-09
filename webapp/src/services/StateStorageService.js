const CHANNEL_STATE_PREFIX = 'redatium_channel_state:';
const CHANNEL_INFO_PREFIX = 'redatium_channel_info:';

class StateStorageService {
  saveLatestState(channelId, signedState) {
    try {
      const key = `${CHANNEL_STATE_PREFIX}${channelId}`;
      const hasBothSigs = !!signedState.signature0 && !!signedState.signature1;

      if (hasBothSigs) {
        // Co-signed state: always save (this is the dispute-safe state)
        // Preserve wallet signatures from initial state if not provided in this update
        const existing = this.getLatestState(channelId);
        const data = { ...signedState, savedAt: Date.now() };
        if (!data.walletSignature0 && existing?.walletSignature0) {
          data.walletSignature0 = existing.walletSignature0;
        }
        if (!data.walletSignature1 && existing?.walletSignature1) {
          data.walletSignature1 = existing.walletSignature1;
        }
        if (!data.walletDisputeTurnNum && existing?.walletDisputeTurnNum) {
          data.walletDisputeTurnNum = existing.walletDisputeTurnNum;
        }
        localStorage.setItem(key, JSON.stringify(data));
        console.log('[StateStorage] Saved co-signed state for channel:', channelId, 'turnNum:', signedState.turnNum);
      } else {
        // Single-signed state: don't overwrite a co-signed state
        // The co-signed state is what we need for on-chain disputes
        const existing = this.getLatestState(channelId);
        if (existing?.signature0 && existing?.signature1) {
          // Keep the existing co-signed state
          return;
        }
        const data = { ...signedState, savedAt: Date.now() };
        localStorage.setItem(key, JSON.stringify(data));
        console.log('[StateStorage] Saved state for channel:', channelId, 'turnNum:', signedState.turnNum);
      }
    } catch (err) {
      console.warn('[StateStorage] Failed to save state:', err);
    }
  }

  getLatestState(channelId) {
    try {
      const key = `${CHANNEL_STATE_PREFIX}${channelId}`;
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[StateStorage] Failed to get state:', err);
      return null;
    }
  }

  saveChannelInfo(channelId, channelInfo) {
    try {
      const key = `${CHANNEL_INFO_PREFIX}${channelId}`;
      const data = { ...channelInfo, savedAt: Date.now() };
      localStorage.setItem(key, JSON.stringify(data));
    } catch (err) {
      console.warn('[StateStorage] Failed to save channel info:', err);
    }
  }

  getChannelInfo(channelId) {
    try {
      const key = `${CHANNEL_INFO_PREFIX}${channelId}`;
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn('[StateStorage] Failed to get channel info:', err);
      return null;
    }
  }

  getAllChannels() {
    try {
      const channels = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(CHANNEL_INFO_PREFIX)) {
          channels.push(key.replace(CHANNEL_INFO_PREFIX, ''));
        }
      }
      return channels;
    } catch (err) {
      console.warn('[StateStorage] Failed to list channels:', err);
      return [];
    }
  }

  clearChannel(channelId) {
    try {
      localStorage.removeItem(`${CHANNEL_STATE_PREFIX}${channelId}`);
      localStorage.removeItem(`${CHANNEL_INFO_PREFIX}${channelId}`);
      console.log('[StateStorage] Cleared data for channel:', channelId);
    } catch (err) {
      console.warn('[StateStorage] Failed to clear channel:', err);
    }
  }
}

export default new StateStorageService();
