import type { SupportedStorage } from "@supabase/supabase-js";

/** The subset of expo-secure-store that the session storage needs. */
export interface KeyValueSecureStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

// expo-secure-store warns above 2048 bytes per value and some Android devices
// fail to store larger values. A Supabase session is usually bigger than that.
const CHUNK_SIZE = 1800;

/**
 * Supabase session storage backed by the device keychain/keystore. Values are
 * split into chunks so a full session fits.
 */
export function createChunkedSecureStorage(store: KeyValueSecureStore): SupportedStorage {
  const countKey = (key: string) => `${key}.chunks`;
  const chunkKey = (key: string, index: number) => `${key}.${index}`;

  async function readCount(key: string) {
    const count = Number(await store.getItemAsync(countKey(key)));
    return Number.isInteger(count) && count > 0 ? count : 0;
  }

  async function removeItem(key: string) {
    const count = await readCount(key);
    await Promise.all(Array.from({ length: count }, (_, index) => store.deleteItemAsync(chunkKey(key, index))));
    await store.deleteItemAsync(countKey(key));
  }

  return {
    async getItem(key: string) {
      const count = await readCount(key);
      if (count === 0) return null;

      const chunks = await Promise.all(
        Array.from({ length: count }, (_, index) => store.getItemAsync(chunkKey(key, index)))
      );

      return chunks.some((chunk) => chunk === null) ? null : chunks.join("");
    },

    async setItem(key: string, value: string) {
      await removeItem(key);
      const count = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));

      for (let index = 0; index < count; index += 1) {
        await store.setItemAsync(chunkKey(key, index), value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE));
      }

      // Written last, so a half-written value is never read back.
      await store.setItemAsync(countKey(key), String(count));
    },

    removeItem
  };
}
