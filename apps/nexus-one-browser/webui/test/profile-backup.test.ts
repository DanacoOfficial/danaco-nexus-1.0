// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/profile-backup.test.ts
// Responsibility:   Implements profile-backup.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupError,
  collectBackup,
  decryptBackup,
  encryptBackup,
  fromBase64,
  KDF_ITERATIONS,
  parseBackupData,
  restoreBackup,
  toBase64,
  type BackupData,
} from '../src/profile-backup.js';
import { FakeBridge } from './support.js';

/** Lowest iteration count the format accepts, so the tests stay fast. */
const FAST = 100_000;
const PASSWORD = 'correct horse battery';

const DATA: BackupData = {
  createdAt: '2026-10-12T10:00:00.000Z',
  profileKind: 'personal',
  darkVariant: 'midnight',
  collections: [
    {
      name: 'Travel',
      items: [
        {
          id: 'i1',
          kind: 'page',
          title: 'Kraków',
          url: 'https://example.com/krakow',
          text: 'Wawel i Rynek',
          createdAt: '2026-09-30T10:00:00.000Z',
        },
        { id: 'i2', kind: 'note', title: 'Note', url: '', text: 'Pack light', createdAt: '' },
      ],
    },
  ],
  workspaces: [{ name: 'Work', tabs: [{ url: 'https://a.example/', title: 'A', pinned: true }] }],
};

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof BackupError) return error.code;
    throw error;
  }
  return 'ok';
}

describe('encrypted profile backup', () => {
  it('uses the recommended key derivation by default', () => {
    expect(KDF_ITERATIONS).toBeGreaterThanOrEqual(600_000);
    expect(BACKUP_VERSION).toBe(2);
  });

  it('round-trips the data and keeps the content out of the file', async () => {
    const file = await encryptBackup(DATA, PASSWORD, FAST);
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.kdf).toMatchObject({ name: 'PBKDF2', hash: 'SHA-256', iterations: FAST });
    expect(file.cipher.name).toBe('AES-GCM');
    expect(fromBase64(file.kdf.salt)).toHaveLength(16);
    expect(fromBase64(file.cipher.iv)).toHaveLength(12);
    const text = JSON.stringify(file);
    expect(text).not.toContain('Kraków');
    expect(text).not.toContain('Pack light');
    expect(atob(file.data)).not.toContain('Wawel');

    const restored = await decryptBackup(JSON.parse(text), PASSWORD);
    expect(restored.collections[0]?.items.map((i) => i.text)).toEqual([
      'Wawel i Rynek',
      'Pack light',
    ]);
    expect(restored.workspaces).toEqual(DATA.workspaces);
    expect(restored).toMatchObject({ profileKind: 'personal', darkVariant: 'midnight' });
  });

  it('draws a new salt and IV for every file', async () => {
    const first = await encryptBackup(DATA, PASSWORD, FAST);
    const second = await encryptBackup(DATA, PASSWORD, FAST);
    expect(first.kdf.salt).not.toBe(second.kdf.salt);
    expect(first.cipher.iv).not.toBe(second.cipher.iv);
    expect(first.data).not.toBe(second.data);
  });

  it('refuses a short password before any work', async () => {
    expect(await code(encryptBackup(DATA, 'short', FAST))).toBe('password_short');
    expect(await code(encryptBackup(DATA, '1234567890 1', FAST))).toBe('ok');
    // Characters, not UTF-16 units, are counted.
    expect(await code(encryptBackup(DATA, 'żółć żółć żółć', FAST))).toBe('ok');
  });

  it('treats a wrong password, a changed header and changed data alike', async () => {
    const file = await encryptBackup(DATA, PASSWORD, FAST);
    expect(await code(decryptBackup(file, 'another password!'))).toBe('wrong_password');

    const iterations = { ...file, kdf: { ...file.kdf, iterations: FAST + 1 } };
    expect(await code(decryptBackup(iterations, PASSWORD))).toBe('wrong_password');

    const bytes = fromBase64(file.data);
    bytes[0] = (bytes[0] ?? 0) ^ 1;
    expect(await code(decryptBackup({ ...file, data: toBase64(bytes) }, PASSWORD))).toBe(
      'wrong_password',
    );
    expect(await code(decryptBackup(file, PASSWORD))).toBe('ok');
  });

  it('normalises the password, so composed and decomposed letters match', async () => {
    const file = await encryptBackup(DATA, 'zażółć gęślą jaźń', FAST);
    const decomposed = 'zażółć gęślą jaźń'.normalize('NFD');
    expect(decomposed).not.toBe('zażółć gęślą jaźń');
    expect(await code(decryptBackup(file, decomposed))).toBe('ok');
  });

  it('refuses files that are not a backup or carry a hostile header', async () => {
    const file = await encryptBackup(DATA, PASSWORD, FAST);
    const bad: unknown[] = [
      null,
      'text',
      [],
      {},
      { ...file, format: 'other' },
      { ...file, version: 1 },
      { ...file, data: 42 },
      { ...file, kdf: { ...file.kdf, name: 'scrypt' } },
      { ...file, kdf: { ...file.kdf, hash: 'SHA-1' } },
      // Too few iterations weaken the key; too many stall the page.
      { ...file, kdf: { ...file.kdf, iterations: 1000 } },
      { ...file, kdf: { ...file.kdf, iterations: 50_000_000 } },
      { ...file, kdf: { ...file.kdf, iterations: 100_000.5 } },
      { ...file, kdf: { ...file.kdf, salt: toBase64(new Uint8Array(4)) } },
      { ...file, cipher: { ...file.cipher, iv: toBase64(new Uint8Array(8)) } },
      { ...file, cipher: { ...file.cipher, name: 'AES-CBC' } },
      { ...file, kdf: { ...file.kdf, salt: '***' } },
    ];
    for (const entry of bad) {
      expect(await code(decryptBackup(entry, PASSWORD))).toBe('invalid');
    }
  });

  it('refuses content that does not fit the format even with the right password', async () => {
    const wrongShape = await encryptBackup({ nope: true } as unknown as BackupData, PASSWORD, FAST);
    expect(await code(decryptBackup(wrongShape, PASSWORD))).toBe('invalid');
    const noJson = await encryptBackup('{broken' as unknown as BackupData, PASSWORD, FAST);
    expect(await code(decryptBackup(noJson, PASSWORD))).toBe('invalid');
  });
});

describe('backup content', () => {
  const valid = () => structuredClone(DATA) as unknown as Record<string, unknown>;

  it('accepts what a backup carries and refuses everything else', () => {
    expect(parseBackupData(valid()).collections).toHaveLength(1);
    const cases: ((data: Record<string, unknown>) => void)[] = [
      (d) => (d['profileKind'] = 'admin'),
      (d) => (d['darkVariant'] = 'light'),
      (d) => (d['createdAt'] = 5),
      (d) => (d['collections'] = 'x'),
      (d) => (d['collections'] = Array.from({ length: 501 }, () => ({ name: 'c', items: [] }))),
      (d) => (d['workspaces'] = Array.from({ length: 51 }, () => ({ name: 'w', tabs: [] }))),
      (d) => (d['collections'] = [{ name: '', items: [] }]),
      (d) =>
        (d['collections'] = [
          { name: 'c', items: [{ kind: 'video', title: '', url: '', text: '' }] },
        ]),
      (d) =>
        (d['collections'] = [
          { name: 'c', items: [{ kind: 'page', title: 1, url: '', text: '' }] },
        ]),
      (d) => (d['workspaces'] = [{ name: 'w', tabs: [{ url: 5, title: '' }] }]),
      // Entries that are not objects at all, at every level of the content.
      (d) => (d['collections'] = [5]),
      (d) => (d['collections'] = [{ name: 'c', items: [null] }]),
      (d) => (d['workspaces'] = ['w']),
      (d) => (d['workspaces'] = [{ name: 'w', tabs: [true] }]),
      (d) =>
        (d['workspaces'] = [
          {
            name: 'w',
            tabs: Array.from({ length: 201 }, () => ({ url: 'https://a.example/', title: '' })),
          },
        ]),
    ];
    for (const mutate of cases) {
      const data = valid();
      mutate(data);
      expect(() => parseBackupData(data)).toThrow(BackupError);
    }
    expect(() => parseBackupData(null)).toThrow(BackupError);
  });

  it('takes an item without the time it was added as one added at an unknown time', () => {
    const data = valid();
    data['collections'] = [
      { name: 'c', items: [{ kind: 'note', title: 'Note', url: '', text: 'Pack light' }] },
    ];
    expect(parseBackupData(data).collections[0]?.items[0]?.createdAt).toBe('');
  });
});

describe('collecting and restoring', () => {
  let bridge: FakeBridge;
  beforeEach(() => {
    bridge = new FakeBridge();
  });

  it('collects the Nexus data of the profile', async () => {
    bridge.collections = [{ id: 'c1', name: 'Travel', items: [] }];
    bridge.workspaces = [{ id: 'w1', name: 'Work', updatedAt: '', tabs: [] }];
    bridge.darkVariant = 'amoled';
    const data = await collectBackup(bridge, new Date('2026-10-12T10:00:00.000Z'));
    expect(data).toEqual({
      createdAt: '2026-10-12T10:00:00.000Z',
      profileKind: 'personal',
      darkVariant: 'amoled',
      collections: [{ name: 'Travel', items: [] }],
      workspaces: [{ name: 'Work', tabs: [] }],
    });
  });

  it('restores into an empty profile', async () => {
    const summary = await restoreBackup(bridge, DATA);
    expect(summary).toEqual({ collections: 1, workspaces: 1, profileKept: false });
    expect(bridge.collections).toHaveLength(1);
    expect(bridge.collections[0]?.items.map((i) => i.title)).toEqual(['Kraków', 'Note']);
    expect(bridge.workspaces[0]).toMatchObject({ name: 'Work', tabs: DATA.workspaces[0]?.tabs });
    expect(bridge.darkVariant).toBe('midnight');
  });

  it('merges into a collection of the same name without duplicates', async () => {
    await restoreBackup(bridge, DATA);
    bridge.collections[0]!.items.pop();
    const again = await restoreBackup(bridge, DATA);
    expect(again.collections).toBe(1);
    expect(bridge.collections).toHaveLength(1);
    expect(bridge.collections[0]?.items.map((i) => i.title)).toEqual(['Kraków', 'Note']);
    expect(bridge.createCollection).toHaveBeenCalledTimes(1);
  });

  it('replaces a workspace of the same name instead of adding one', async () => {
    await restoreBackup(bridge, DATA);
    await restoreBackup(bridge, DATA);
    expect(bridge.workspaces).toHaveLength(1);
  });

  it('keeps the profile kind of a managed profile and restores the rest', async () => {
    bridge.profileKind = 'business';
    const summary = await restoreBackup(bridge, { ...DATA, profileKind: 'family' });
    expect(summary.profileKept).toBe(true);
    expect(bridge.profileKind).toBe('business');
    expect(bridge.collections).toHaveLength(1);
  });

  it('skips a workspace the browser refuses and restores the others', async () => {
    const { BridgeError } = await import('../src/browser-bridge.js');
    bridge.importWorkspace.mockRejectedValueOnce(new BridgeError('invalid_request', 'no pages'));
    const data: BackupData = {
      ...DATA,
      workspaces: [
        { name: 'Empty', tabs: [] },
        { name: 'Work', tabs: [{ url: 'https://a.example/', title: 'A', pinned: false }] },
      ],
    };
    const summary = await restoreBackup(bridge, data);
    expect(summary.workspaces).toBe(1);
    expect(bridge.workspaces.map((w) => w.name)).toEqual(['Work']);
  });

  it('passes a storage failure on instead of hiding it', async () => {
    bridge.importWorkspace.mockRejectedValueOnce(new Error('prefs'));
    await expect(restoreBackup(bridge, DATA)).rejects.toThrow('prefs');
    bridge.setDarkVariant.mockRejectedValueOnce(new Error('theme'));
    await expect(restoreBackup(bridge, DATA)).rejects.toThrow('theme');
    bridge.setProfileKind.mockRejectedValueOnce(new Error('prefs'));
    await expect(restoreBackup(bridge, DATA)).rejects.toThrow('prefs');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
