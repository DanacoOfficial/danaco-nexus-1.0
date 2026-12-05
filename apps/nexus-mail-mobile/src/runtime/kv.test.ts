// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/kv.test.ts
// Responsibility:   Implements kv.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
