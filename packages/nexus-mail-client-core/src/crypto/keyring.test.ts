// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/keyring.test.ts
// Responsibility:   Implements keyring.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeAll, describe, expect, it } from 'vitest';
import { makeIdentity, type TestIdentity } from '../test-support/certificates.js';
import { KeyRing } from './keyring.js';
import { pgpGenerate } from './pgp.js';
import { CryptoError, type PeerKey } from './types.js';
import { openVault } from './vault.js';

const PASSPHRASE = 'dobre-haslo-1';

const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

let anna: { privateKey: string; publicKey: string };
let annaSecond: { privateKey: string; publicKey: string };
let ola: { privateKey: string; publicKey: string };
let smime: TestIdentity;
let smimeOther: TestIdentity;

beforeAll(async () => {
  anna = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
  annaSecond = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
  ola = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
  smime = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
  smimeOther = await makeIdentity({ name: 'Anna T', alternativeEmails: ['anna@example.pl'], serial: 2 });
}, 60_000);

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  try {
    await action();
  } catch (error) {
    return error instanceof CryptoError ? `${error.reason}:${error.detail.join(',')}` : `other: ${String(error)}`;
  }
  return undefined;
};

describe('own keys', () => {
  it('keeps an OpenPGP key with its public part and seals the secret with the vault', async () => {
    const storage = memory();
    const vault = { seal: (plain: string) => Promise.resolve(`sealed:${plain}`), open: (sealed: string) => Promise.resolve(sealed.slice(7)) };
    const ring = new KeyRing(storage, vault, 'acc');
    const key = await ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: false });
    expect(key).toMatchObject({ protocol: 'openpgp', emails: ['anna@example.pl'], published: false, active: true, backedUp: false });
    expect(key.publicKey).toContain('PUBLIC KEY');
    expect(key.sealedSecret).toBe(`sealed:${anna.privateKey}`);
    expect(storage.data.get('nexus-mail.crypto.acc')).toContain(key.id);
    expect(await ring.protectedSecret(key.id)).toBe(anna.privateKey);
  });

  it('refuses a public key as an own key, a key without an address and a key kept twice', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    expect(await reasonOf(() => ring.addOpenPgp({ privateKey: anna.publicKey, backedUp: true }))).toBe('invalid-key:');
    await ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: true });
    expect(await reasonOf(() => ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: true }))).toBe('invalid-key:already-present');
    const bare = await makeIdentity({ name: 'Bez adresu', serial: 3 });
    expect(
      await reasonOf(() => ring.addSmime({ certificates: bare.certificates, privateKey: bare.privateKey, passphrase: PASSPHRASE, backedUp: true })),
    ).toBe('invalid-key:no-address');
  });

  it('opens the private key of an S/MIME identity only with the passphrase it was sealed with', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const key = await ring.addSmime({
      certificates: smime.certificates,
      privateKey: smime.privateKey,
      passphrase: PASSPHRASE,
      backedUp: true,
    });
    expect(key).toMatchObject({ protocol: 'smime', emails: ['anna@example.pl'] });
    expect(await ring.smimePrivateKey(key.id, PASSPHRASE)).toBe(smime.privateKey);
    expect(await reasonOf(() => ring.smimePrivateKey(key.id, 'zle-haslo-9'))).toBe('wrong-passphrase:');
    expect(await reasonOf(() => ring.protectedSecret('missing'))).toBe('no-key:');
  });

  it('chooses the active key of an address per protocol and keeps one active', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const first = await ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: true });
    const second = await ring.addOpenPgp({ privateKey: annaSecond.privateKey, backedUp: true });
    const certificate = await ring.addSmime({ certificates: smime.certificates, privateKey: smime.privateKey, passphrase: PASSPHRASE, backedUp: true });
    expect([first.active, second.active, certificate.active]).toEqual([true, false, true]);
    expect(ring.ownFor('Anna@Example.pl', 'openpgp')?.id).toBe(first.id);
    ring.update(second.id, { active: true });
    expect(ring.ownKeys().map((key) => key.active)).toEqual([false, true, true]);
    expect(ring.ownFor('anna@example.pl', 'openpgp')?.id).toBe(second.id);
    expect(ring.ownFor('anna@example.pl', 'smime')?.id).toBe(certificate.id);
    ring.update(first.id, { published: true });
    ring.update('missing', { backedUp: true });
    expect(ring.ownKeys()[0]?.published).toBe(true);
    expect(ring.ownFor('nikt@example.pl', 'openpgp')).toBeNull();
  });

  it('falls back to the first key of an address when none is marked active', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const key = await ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: true });
    ring.update(key.id, { active: false });
    expect(ring.ownFor('anna@example.pl', 'openpgp')?.id).toBe(key.id);
  });

  it('removes an own key and clears the whole ring', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const key = await ring.addOpenPgp({ privateKey: anna.privateKey, backedUp: true });
    await ring.addPeer({ email: 'ola@example.pl', publicKey: ola.publicKey, protocol: 'openpgp', source: 'imported' });
    ring.removeOwn(key.id);
    expect(ring.ownKeys()).toEqual([]);
    expect(ring.peers()).toHaveLength(1);
    ring.setAutocrypt(true);
    ring.clear();
    expect(ring.peers()).toEqual([]);
    expect(ring.autocrypt()).toBe(false);
  });

  it('starts empty when the stored record is damaged or missing', () => {
    const storage = memory();
    const ring = new KeyRing(storage, openVault, 'acc');
    expect(ring.ownKeys()).toEqual([]);
    storage.data.set('nexus-mail.crypto.acc', '{not json');
    expect(ring.ownKeys()).toEqual([]);
    expect(ring.autocrypt()).toBe(false);
    storage.data.set('nexus-mail.crypto.acc', '{"autocrypt":true}');
    expect(ring.peers()).toEqual([]);
    expect(ring.autocrypt()).toBe(true);
  });
});

describe('keys of other people', () => {
  const add = (ring: KeyRing, source: PeerKey['source'], publicKey = ola.publicKey, email = 'Ola@Example.pl') =>
    ring.addPeer({ email, publicKey, protocol: 'openpgp', source });

  it('refreshes a key it already has and keeps what the person decided about it', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const first = await add(ring, 'imported');
    ring.setVerified(first, true);
    const again = await add(ring, 'autocrypt');
    expect(again).toMatchObject({ email: 'ola@example.pl', source: 'imported', verified: true });
    expect(ring.peers()).toHaveLength(1);
    const explicit = await ring.addPeer({ email: 'ola@example.pl', publicKey: ola.publicKey, protocol: 'openpgp', source: 'directory', verified: false });
    expect(explicit.verified).toBe(false);
    const message = new KeyRing(memory(), openVault, 'x');
    await add(message, 'message');
    expect((await add(message, 'directory')).source).toBe('directory');
  });

  it('prefers a verified key, then an imported one, then the newest', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const other = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
    const third = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
    const seen = await add(ring, 'autocrypt', other.publicKey);
    expect(ring.peerFor('ola@example.pl', 'openpgp')?.fingerprint).toBe(seen.fingerprint);
    const imported = await add(ring, 'imported');
    expect(ring.peerFor('OLA@example.pl', 'openpgp')?.fingerprint).toBe(imported.fingerprint);
    const verified = await add(ring, 'message', third.publicKey);
    ring.setVerified(verified, true);
    expect(ring.peerFor('ola@example.pl', 'openpgp')?.fingerprint).toBe(verified.fingerprint);
    expect(ring.peerFor('ola@example.pl', 'smime')).toBeNull();
  });

  it('prefers the newest of keys that only arrived by themselves', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const older = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
    await add(ring, 'autocrypt', older.publicKey);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const newer = await add(ring, 'directory');
    expect(ring.peerFor('ola@example.pl', 'openpgp')?.fingerprint).toBe(newer.fingerprint);
  });

  it('keeps certificates as PEM and removes a key by its identity', async () => {
    const ring = new KeyRing(memory(), openVault, 'acc');
    const peer = await ring.addPeer({ email: 'anna@example.pl', publicKey: smimeOther.certificates, protocol: 'smime', source: 'imported' });
    expect(peer.publicKey).toMatch(/^-----BEGIN CERTIFICATE-----/);
    ring.setVerified({ ...peer, fingerprint: 'other' }, true);
    expect(ring.peers()[0]?.verified).toBe(false);
    ring.removePeer({ ...peer, fingerprint: 'other' });
    expect(ring.peers()).toHaveLength(1);
    ring.removePeer(peer);
    expect(ring.peers()).toEqual([]);
  });

  it('drops the oldest keys that arrived by themselves beyond the limit, never imported or verified ones', async () => {
    const storage = memory();
    const ring = new KeyRing(storage, openVault, 'acc');
    const imported = await add(ring, 'imported');
    const template = (await add(ring, 'autocrypt', annaSecond.publicKey, 'anna@example.pl')) as PeerKey;
    const stored = JSON.parse(storage.data.get('nexus-mail.crypto.acc')!) as { peers: PeerKey[] };
    const bulk: PeerKey[] = Array.from({ length: 500 }, (_, index) => ({
      ...template,
      email: `bulk${String(index)}@example.pl`,
      seenAt: new Date(2020, 0, 1, 0, 0, index).toISOString(),
    }));
    storage.data.set('nexus-mail.crypto.acc', JSON.stringify({ ...stored, peers: [...stored.peers, ...bulk] }));
    await add(ring, 'autocrypt', anna.publicKey, 'newest@example.pl');
    const kept = ring.peers();
    expect(kept.filter((peer) => peer.source !== 'imported')).toHaveLength(500);
    expect(kept.some((peer) => peer.email === 'bulk0@example.pl')).toBe(false);
    expect(kept.some((peer) => peer.email === 'bulk499@example.pl')).toBe(true);
    expect(kept.some((peer) => peer.fingerprint === imported.fingerprint && peer.source === 'imported')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
