import { describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({
  values: new Map<string, string>(),
  getItemSync: vi.fn((key: string) => storage.values.get(key) ?? null),
  setItemSync: vi.fn((key: string, value: string) => void storage.values.set(key, value)),
  removeItemSync: vi.fn((key: string) => void storage.values.delete(key)),
}));
vi.mock('expo-sqlite/kv-store', () => ({ default: storage }));

const { kv } = await import('./kv');

describe('key-value storage of the app', () => {
  it('stores, reads and removes a value synchronously', () => {
    expect(kv.getItem('a')).toBeNull();
    kv.setItem('a', '1');
    expect(kv.getItem('a')).toBe('1');
    kv.removeItem('a');
    expect(kv.getItem('a')).toBeNull();
    expect(storage.setItemSync).toHaveBeenCalledWith('a', '1');
    expect(storage.removeItemSync).toHaveBeenCalledWith('a');
  });
});
