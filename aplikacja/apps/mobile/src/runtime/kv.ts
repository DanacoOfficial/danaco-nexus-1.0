import Storage from 'expo-sqlite/kv-store';

/** Small synchronous key-value storage of the app (settings, the id of this device, push registration). */
export const kv = {
  getItem: (key: string): string | null => Storage.getItemSync(key),
  setItem: (key: string, value: string): void => {
    Storage.setItemSync(key, value);
  },
  removeItem: (key: string): void => {
    Storage.removeItemSync(key);
  },
};
