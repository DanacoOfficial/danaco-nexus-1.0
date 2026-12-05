// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/account-data.test.ts
// Responsibility:   Implements account-data.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Category, type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import type { MailAccount } from '../account.js';
import {
  forgetRememberedData,
  type KeyValueStorage,
  loadCategories,
  loadIdentities,
  loadUserSettings,
} from './account-data.js';

function memory(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

const identity = { id: 'i1', name: 'Ola', email: 'ola@example.pl' } as Identity;
const category: Category = { id: 'praca', name: 'Praca', color: 'blue' };

function account(failure: unknown): MailAccount {
  const fail = failure !== null;
  return {
    mail: {
      accountId: 'a1',
      identities: () => (fail ? Promise.reject(failure) : Promise.resolve({ list: [identity] })),
    },
    settings: () =>
      Promise.resolve({
        load: () =>
          fail ? Promise.reject(failure) : Promise.resolve({ categories: [category], undoSeconds: 30, receiptPolicy: 'always' }),
      }),
  } as unknown as MailAccount;
}

describe('identities and categories that survive a lost connection', () => {
  it('remembers what the server answered and returns it when the network fails', async () => {
    const storage = memory();
    expect(await loadIdentities(account(null), storage)).toEqual([identity]);
    expect(await loadIdentities(account(new JmapNetworkError(new Error('down'))), storage)).toEqual([identity]);
    expect(await loadCategories(account(null), storage)).toEqual([category]);
    expect(await loadCategories(account(new JmapNetworkError(new Error('down'))), storage)).toEqual([category]);
  });

  it('returns nothing when nothing was remembered', async () => {
    const offline = account(new JmapNetworkError(new Error('down')));
    expect(await loadIdentities(offline, memory())).toEqual([]);
    expect(await loadCategories(offline, memory())).toEqual([]);
  });

  it('does not hide other failures', async () => {
    await expect(loadIdentities(account(new Error('refused')), memory())).rejects.toThrow('refused');
  });
});

describe('the settings of the person that survive a lost connection', () => {
  it('remembers what the server answered and gives it back when the network fails', async () => {
    const storage = memory();
    expect(await loadUserSettings(account(null), storage)).toMatchObject({ undoSeconds: 30, receiptPolicy: 'always' });
    const offline = await loadUserSettings(account(new JmapNetworkError(new Error('down'))), storage);
    expect(offline).toMatchObject({ undoSeconds: 30, receiptPolicy: 'always', categories: [category] });
  });

  it('gives the defaults when nothing was remembered', async () => {
    const offline = await loadUserSettings(account(new JmapNetworkError(new Error('down'))), memory());
    expect(offline).toMatchObject({ undoSeconds: 10, receiptPolicy: 'ask', phishingReportAddress: '', weekStartsOn: 1 });
  });

  it('does not hide other failures', async () => {
    await expect(loadUserSettings(account(new Error('refused')), memory())).rejects.toThrow('refused');
  });
});

describe('forgetRememberedData', () => {
  it('removes everything kept of the account and nothing of another one', async () => {
    const storage = memory();
    await loadIdentities(account(null), storage);
    await loadCategories(account(null), storage);
    await loadUserSettings(account(null), storage);
    storage.setItem('nexus-mail.settings.other', '{}');
    forgetRememberedData({ removeItem: (key) => void storage.data.delete(key) }, 'a1');
    expect([...storage.data.keys()]).toEqual(['nexus-mail.settings.other']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
