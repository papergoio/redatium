/**
 * Channel Store (Webapp)
 *
 * Persists channel state to IndexedDB using the `idb` library.
 * Handles bigint serialization transparently.
 */
import { openDB } from 'idb';

const DB_NAME = 'redatium-channels';
const DB_VERSION = 1;
const STORE_NAME = 'channels';

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

/**
 * Custom serializer that converts bigint values to tagged strings.
 */
function serialize(data) {
  return JSON.parse(JSON.stringify(data, (_, v) =>
    typeof v === 'bigint' ? v.toString() + 'n' : v
  ));
}

/**
 * Custom deserializer that restores tagged strings back to bigint.
 */
function deserialize(data) {
  if (!data) return null;
  return JSON.parse(JSON.stringify(data), (_, v) =>
    typeof v === 'string' && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v
  );
}

export const channelStore = {
  async save(channelId, data) {
    const db = await getDb();
    await db.put(STORE_NAME, serialize(data), channelId);
  },

  async load(channelId) {
    const db = await getDb();
    const raw = await db.get(STORE_NAME, channelId);
    return raw ? deserialize(raw) : null;
  },

  async delete(channelId) {
    const db = await getDb();
    await db.delete(STORE_NAME, channelId);
  },

  async listAll() {
    const db = await getDb();
    const keys = await db.getAllKeys(STORE_NAME);
    const results = [];
    for (const key of keys) {
      const raw = await db.get(STORE_NAME, key);
      results.push({ channelId: key, ...deserialize(raw) });
    }
    return results;
  },
};
