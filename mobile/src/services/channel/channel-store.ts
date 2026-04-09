/**
 * Channel Store (Mobile)
 *
 * Persists channel state to AsyncStorage.
 * Handles bigint serialization transparently.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'redatium-channel:';

export const channelStore = {
  async save(channelId: string, data: any): Promise<void> {
    await AsyncStorage.setItem(
      PREFIX + channelId,
      JSON.stringify(data, (_, v) =>
        typeof v === 'bigint' ? v.toString() + 'n' : v,
      ),
    );
  },

  async load(channelId: string): Promise<any | null> {
    const raw = await AsyncStorage.getItem(PREFIX + channelId);
    if (!raw) return null;
    return JSON.parse(raw, (_, v) =>
      typeof v === 'string' && /^\d+n$/.test(v)
        ? BigInt(v.slice(0, -1))
        : v,
    );
  },

  async delete(channelId: string): Promise<void> {
    await AsyncStorage.removeItem(PREFIX + channelId);
  },

  async listAll(): Promise<any[]> {
    const keys = await AsyncStorage.getAllKeys();
    const channelKeys = keys.filter(k => k.startsWith(PREFIX));
    const results: any[] = [];
    for (const key of channelKeys) {
      const raw = await AsyncStorage.getItem(key);
      if (raw) {
        const data = JSON.parse(raw, (_, v) =>
          typeof v === 'string' && /^\d+n$/.test(v)
            ? BigInt(v.slice(0, -1))
            : v,
        );
        results.push({ channelId: key.slice(PREFIX.length), ...data });
      }
    }
    return results;
  },
};
