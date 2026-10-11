import { type Category, type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import type { MailAccount } from '../account.js';
import { type KeyValueStorage, loadCategories, loadIdentities } from './account-data.js';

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
        load: () => (fail ? Promise.reject(failure) : Promise.resolve({ categories: [category] })),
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
