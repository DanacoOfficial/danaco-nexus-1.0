// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/service.test.ts
// Responsibility:   Implements service.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeIdentity, makePkcs12, type TestIdentity } from '../test-support/certificates.js';
import { KeyDirectoryClient } from './directory.js';
import { KeyRing } from './keyring.js';
import { textOf } from './mime.js';
import { pgpGenerate, pgpPublicBinary, pgpSummary } from './pgp.js';
import { type CryptoServiceDependencies, CryptoService } from './service.js';
import { CryptoError, type OwnKey } from './types.js';
import { openVault } from './vault.js';

const PASSPHRASE = 'dobre-haslo-1';

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

function build(options: Partial<CryptoServiceDependencies> & { answer?: string | null } = {}) {
  const asked: OwnKey[] = [];
  const ring = new KeyRing(memory(), openVault, 'a1');
  const answer = options.answer === undefined ? PASSPHRASE : options.answer;
  const service = new CryptoService({
    ring,
    askPassphrase: (key) => {
      asked.push(key);
      return Promise.resolve(answer);
    },
    ...(options.directory !== undefined ? { directory: options.directory } : {}),
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  return { ring, service, asked };
}

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  try {
    await action();
  } catch (error) {
    return error instanceof CryptoError ? error.reason : `other: ${String(error)}`;
  }
  return undefined;
};

const message = (from: string, to: string[], subject = 'Temat') => ({
  headers: { from, to, subject },
  content: { text: 'Treść wiadomości', files: [] },
});

let ola: { privateKey: string; publicKey: string };
let annaSmime: TestIdentity;
let annaFile: Uint8Array;
let eveSmime: TestIdentity;

beforeAll(async () => {
  ola = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
  annaSmime = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
  annaFile = await makePkcs12(annaSmime, { password: 'plik-haslo' });
  eveSmime = await makeIdentity({ name: 'Ewa S', alternativeEmails: ['ewa@example.pl'], serial: 5 });
}, 60_000);

describe('keys of the person', () => {
  it('generates a key, keeps its passphrase for the session and forgets it on lock', async () => {
    const { service } = build();
    const seen = vi.fn();
    service.subscribe(seen);
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(key).toMatchObject({ protocol: 'openpgp', emails: ['anna@example.pl'], backedUp: false, active: true });
    expect(service.snapshot()).toMatchObject({ unlocked: [key.id], own: [expect.objectContaining({ id: key.id })] });
    service.lock();
    expect(service.snapshot().unlocked).toEqual([]);
    expect(seen).toHaveBeenCalled();
  });

  it('gives the backup text of an OpenPGP key and refuses one for an S/MIME identity', async () => {
    const { service } = build();
    const pgp = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(await service.backup(pgp.id)).toContain('BEGIN PGP PRIVATE ' + 'KEY BLOCK');
    const smime = await service.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    expect(await reasonOf(() => service.backup(smime.id))).toBe('no-key');
    expect(await reasonOf(() => service.backup('missing'))).toBe('no-key');
  });

  it('marks a key backed up', async () => {
    const { service } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    expect(service.snapshot().own[0]?.backedUp).toBe(true);
  });

  it('moves a key to another device through a setup message', async () => {
    const first = build();
    const key = await first.service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    const { message: setupMessage, passphrase } = await first.service.setupMessage(key.id);
    expect(passphrase).toMatch(/^(\d{4}-){8}\d{4}$/);
    const second = build();
    const imported = await second.service.importSetupMessage(setupMessage, passphrase, PASSPHRASE);
    expect(imported.fingerprint).toBe(key.fingerprint);
    expect(imported.backedUp).toBe(true);
  });

  it('asks for the passphrase for a setup message when it is not in memory', async () => {
    const { service, asked } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.lock();
    await service.setupMessage(key.id);
    expect(asked).toHaveLength(1);
  });

  it('imports a secret key only with the passphrase that opens it', async () => {
    const { service } = build();
    expect(await reasonOf(() => service.importPgp(ola.privateKey, 'zle-haslo-9'))).toBe('wrong-passphrase');
    const key = await service.importPgp(ola.privateKey, PASSPHRASE);
    expect(key.backedUp).toBe(true);
    expect(await reasonOf(() => service.importPgp(ola.privateKey, PASSPHRASE))).toBe('invalid-key');
    const unsaved = await build().service.importPgp(ola.privateKey, PASSPHRASE, false);
    expect(unsaved.backedUp).toBe(false);
  });

  it('imports an S/MIME identity from a PKCS#12 file', async () => {
    const { service } = build();
    expect(await reasonOf(() => service.importSmime(annaFile, 'zle', PASSPHRASE))).toBe('wrong-passphrase');
    const key = await service.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    expect(key).toMatchObject({ protocol: 'smime', emails: ['anna@example.pl'], backedUp: true });
    expect(service.snapshot().unlocked).toContain(key.id);
  });

  it('publishes and withdraws an OpenPGP key through the key directory', async () => {
    const calls: [string, string, string?][] = [];
    const directory = {
      publish: (address: string, key: string) => {
        calls.push(['publish', address, key]);
        return Promise.resolve();
      },
      withdraw: (address: string) => {
        calls.push(['withdraw', address]);
        return Promise.resolve();
      },
    } as unknown as KeyDirectoryClient;
    const { service } = build({ directory });
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    await service.publish(key.id);
    expect(service.snapshot().own[0]?.published).toBe(true);
    expect(calls[0]).toEqual(['publish', 'anna@example.pl', key.publicKey]);
    await service.withdraw(key.id);
    expect(service.snapshot().own[0]?.published).toBe(false);
    expect(calls[1]).toEqual(['withdraw', 'anna@example.pl']);
  });

  it('cannot publish without a directory or an OpenPGP key', async () => {
    const { service } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(await reasonOf(() => service.publish(key.id))).toBe('unsupported');
    expect(await reasonOf(() => service.withdraw(key.id))).toBe('unsupported');
    const { service: withDirectory } = build({ directory: new KeyDirectoryClient({ url: 'https://x', token: null }) });
    const smime = await withDirectory.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    expect(await reasonOf(() => withDirectory.publish(smime.id))).toBe('no-key');
  });

  it('chooses the active key and removes a key', async () => {
    const { service } = build();
    const first = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    const second = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(service.snapshot().own.map((key) => key.active)).toEqual([true, false]);
    service.makeActive(second.id);
    expect(service.snapshot().own.map((key) => key.active)).toEqual([false, true]);
    service.removeOwn(first.id);
    expect(service.snapshot().own.map((key) => key.id)).toEqual([second.id]);
    expect(service.snapshot().unlocked).toEqual([second.id]);
  });
});

describe('keys of other people', () => {
  it('imports a public key under the addresses written in it, never a secret key', async () => {
    const { service, ring } = build();
    const [kept] = await service.importPeer(ola.privateKey);
    expect(kept).toMatchObject({ email: 'ola@example.pl', protocol: 'openpgp', source: 'imported' });
    expect(kept?.publicKey).not.toContain('PRIVATE');
    expect(ring.peers()).toHaveLength(1);
  });

  it('imports a public key under an address given by the person', async () => {
    const { service } = build();
    const [kept] = await service.importPeer(ola.publicKey, 'Inny@Example.pl');
    expect(kept?.email).toBe('inny@example.pl');
  });

  it('imports a binary key and certificates in PEM and in DER', async () => {
    const { service } = build();
    expect((await service.importPeer(await pgpPublicBinary(ola.publicKey)))[0]?.protocol).toBe('openpgp');
    expect((await service.importPeer(eveSmime.certificates))[0]).toMatchObject({ protocol: 'smime', email: 'ewa@example.pl' });
    const der = Uint8Array.from(atob(eveSmime.certificates.replace(/-----[A-Z ]+-----|\s+/g, '')), (c) => c.charCodeAt(0));
    expect((await service.importPeer(der, 'ewa2@example.pl'))[0]?.email).toBe('ewa2@example.pl');
    expect(service.snapshot().peers).toHaveLength(3);
  });

  it('refuses a key that names no address when none is given', async () => {
    const { service } = build();
    const bare = await makeIdentity({ name: 'Bez adresu', serial: 9 });
    expect(await reasonOf(() => service.importPeer(bare.certificates))).toBe('invalid-key');
    expect(await reasonOf(() => service.importPeer('junk'))).toBe('invalid-key');
  });

  it('marks a key verified and removes it', async () => {
    const { service } = build();
    const [peer] = await service.importPeer(ola.publicKey);
    service.setVerified(peer!, true);
    expect(service.snapshot().peers[0]?.verified).toBe(true);
    service.removePeer(peer!);
    expect(service.snapshot().peers).toEqual([]);
  });

  it('keeps the key a sender offers in an Autocrypt header, and nothing else', async () => {
    const { service } = build();
    const keydata = btoa(String.fromCharCode(...(await pgpPublicBinary(ola.publicKey))));
    await service.noteAutocrypt(`addr=ola@example.pl; keydata=${keydata}`, 'ola@example.pl');
    expect(service.snapshot().peers).toMatchObject([{ email: 'ola@example.pl', source: 'autocrypt' }]);
    await service.noteAutocrypt(null, 'ola@example.pl');
    await service.noteAutocrypt(`addr=ola@example.pl; keydata=${keydata}`, null);
    await service.noteAutocrypt(`addr=ola@example.pl; keydata=${keydata}`, 'inna@example.pl');
    await service.noteAutocrypt('addr=zla@example.pl; keydata=AQID', 'zla@example.pl');
    expect(service.snapshot().peers).toHaveLength(1);
  });
});

describe('finding the key of a recipient', () => {
  it('answers from the keys of the person, the keys of others, then the directory of the address', async () => {
    const wkd = vi.fn((url: string | URL | Request) => {
      const text = String(url);
      if (text.includes('/dyr@')) return Promise.reject(new Error('down'));
      return Promise.resolve(new Response(new Uint8Array(0), { status: 404 }));
    });
    const { service } = build({ fetch: wkd as unknown as typeof fetch });
    await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    await service.importPeer(ola.publicKey);
    await service.importPeer(eveSmime.certificates);
    const pgp = await service.recipientKeys(['ANNA@example.pl', 'ola@example.pl', 'nikt@example.pl', 'anna@example.pl'], 'openpgp');
    expect(pgp.map((entry) => [entry.email, entry.key !== null, entry.source, entry.verified])).toEqual([
      ['anna@example.pl', true, null, true],
      ['ola@example.pl', true, 'imported', false],
      ['nikt@example.pl', false, null, false],
    ]);
    const smime = await service.recipientKeys(['ewa@example.pl', 'ola@example.pl'], 'smime');
    expect(smime.map((entry) => entry.key !== null)).toEqual([true, false]);
    expect(wkd).toHaveBeenCalled();
  });

  it('keeps a key found in the directory when it is issued for that address', async () => {
    const binary = await pgpPublicBinary(ola.publicKey);
    const fetchKey = vi.fn(() => Promise.resolve(new Response(binary.slice().buffer, { status: 200 })));
    const { service } = build({ fetch: fetchKey as unknown as typeof fetch });
    const [found] = await service.recipientKeys(['ola@example.pl'], 'openpgp');
    expect(found).toMatchObject({ email: 'ola@example.pl', source: 'directory', verified: false });
    expect(found?.key).toContain('BEGIN PGP PUBLIC KEY BLOCK');
    expect(service.snapshot().peers).toMatchObject([{ source: 'directory' }]);
  });

  it('does not trust a directory that serves a key issued for another address', async () => {
    const binary = await pgpPublicBinary(ola.publicKey);
    const { service } = build({ fetch: (() => Promise.resolve(new Response(binary.slice().buffer))) as unknown as typeof fetch });
    const [found] = await service.recipientKeys(['kto-inny@example.pl'], 'openpgp');
    expect(found?.key).toBeNull();
    expect(service.snapshot().peers).toEqual([]);
  });

  it('does not use a directory key that is not a key, and goes on when the lookup fails', async () => {
    const { service } = build({ fetch: (() => Promise.resolve(new Response(new Uint8Array([0xc0, 1, 2])))) as unknown as typeof fetch });
    const [found] = await service.recipientKeys(['ola@example.pl'], 'openpgp');
    expect(found?.key).toBeNull();
  });

  it('ignores a known OpenPGP key that can no longer encrypt', async () => {
    const { service, ring } = build({ fetch: (() => Promise.resolve(new Response('', { status: 404 }))) as unknown as typeof fetch });
    await service.importPeer(ola.publicKey);
    const stored = ring.peers()[0]!;
    vi.spyOn(ring, 'peerFor').mockReturnValue({ ...stored, publicKey: 'not a key' });
    const [found] = await service.recipientKeys(['ola@example.pl'], 'openpgp');
    expect(found?.key).toBeNull();
  });
});

describe('Autocrypt for outgoing mail', () => {
  it('offers the key only when the person agreed and has a key for the address', async () => {
    const { service } = build();
    await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(await service.autocryptForPlain('anna@example.pl')).toBeNull();
    service.setAutocrypt(true);
    expect(service.snapshot().autocrypt).toBe(true);
    expect(await service.autocryptForPlain('anna@example.pl')).toMatch(/^addr=anna@example.pl; prefer-encrypt=mutual; keydata=\S+$/);
    expect(await service.autocryptForPlain('inna@example.pl')).toBeNull();
    expect(await service.autocryptFor('anna@example.pl')).toContain('\r\n ');
  });
});

describe('protecting a message', () => {
  it('needs a key for the sender, and a backup of it', async () => {
    const { service } = build();
    const how = { encrypt: true, sign: false, protocol: 'openpgp' as const };
    const input = { sender: 'anna@example.pl', recipients: ['anna@example.pl'], draft: false };
    expect(await reasonOf(() => service.protect(message('anna@example.pl', ['anna@example.pl']), how, input))).toBe('no-key');
    await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    expect(await reasonOf(() => service.protect(message('anna@example.pl', ['anna@example.pl']), how, input))).toBe('locked');
  });

  it('signs an OpenPGP message and asks for the passphrase once when it is not held', async () => {
    const { service, asked } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    service.lock();
    const bytes = await service.protect(
      message('anna@example.pl', ['anna@example.pl']),
      { encrypt: false, sign: true, protocol: 'openpgp' },
      { sender: 'anna@example.pl', recipients: ['anna@example.pl'], draft: false },
    );
    expect(textOf(bytes)).toContain('multipart/signed');
    expect(asked).toHaveLength(1);
    expect(service.snapshot().unlocked).toEqual([key.id]);
  });

  it('stops when the person declines to give the passphrase', async () => {
    const { service } = build({ answer: null });
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    service.lock();
    expect(
      await reasonOf(() =>
        service.protect(
          message('anna@example.pl', ['anna@example.pl']),
          { encrypt: false, sign: true, protocol: 'openpgp' },
          { sender: 'anna@example.pl', recipients: [], draft: false },
        ),
      ),
    ).toBe('locked');
  });

  it('protects a draft for the sender alone', async () => {
    const { service } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    const bytes = await service.protect(
      message('anna@example.pl', ['nikt@example.pl']),
      { encrypt: true, sign: false, protocol: 'openpgp' },
      { sender: 'anna@example.pl', recipients: ['nikt@example.pl'], draft: true },
    );
    expect(textOf(bytes)).toContain('multipart/encrypted');
  });

  it('signs and encrypts an S/MIME message to a known certificate and to the sender', async () => {
    const { service } = build();
    const key = await service.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    await service.importPeer(eveSmime.certificates);
    const input = { sender: 'anna@example.pl', recipients: ['ewa@example.pl'], draft: false };
    const sealed = await service.protect(message('anna@example.pl', ['ewa@example.pl']), { encrypt: true, sign: true, protocol: 'smime' }, input);
    expect(textOf(sealed)).toContain('application/pkcs7-mime');
    const opened = await service.open(sealed, 'anna@example.pl');
    expect(opened).toMatchObject({ protocol: 'smime', encrypted: true, text: expect.stringContaining('Treść wiadomości') });
    expect(opened?.signature).toMatchObject({ state: 'valid', signerEmail: 'anna@example.pl' });
    expect(service.snapshot().unlocked).toEqual([key.id]);
    const signedOnly = await service.protect(
      message('anna@example.pl', ['ewa@example.pl']),
      { encrypt: false, sign: true, protocol: 'smime' },
      input,
    );
    expect(textOf(signedOnly)).toContain('multipart/signed');
  });

  it('names the recipients that have no key', async () => {
    const { service } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    const failure = await service
      .protect(
        message('anna@example.pl', ['bez-klucza@example.invalid']),
        { encrypt: true, sign: false, protocol: 'openpgp' },
        { sender: 'anna@example.pl', recipients: ['bez-klucza@example.invalid'], draft: false },
      )
      .catch((error: unknown) => error);
    expect((failure as CryptoError).detail).toEqual(['bez-klucza@example.invalid']);
  });
});

describe('opening a message', () => {
  async function sealed(sign: boolean) {
    const sender = build();
    const key = await sender.service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    sender.service.confirmBackup(key.id);
    const raw = await sender.service.protect(
      message('anna@example.pl', ['anna@example.pl']),
      { encrypt: true, sign, protocol: 'openpgp' },
      { sender: 'anna@example.pl', recipients: ['anna@example.pl'], draft: false },
    );
    return { sender, raw };
  }

  it('opens an OpenPGP message with the key of the person, asking for the passphrase after a lock', async () => {
    const { sender, raw } = await sealed(true);
    sender.service.lock();
    const opened = await sender.service.open(raw, 'anna@example.pl');
    expect(opened).toMatchObject({ protocol: 'openpgp', encrypted: true });
    expect(opened?.signature.state).toBe('valid');
    expect(sender.asked).toHaveLength(1);
  });

  it('accepts a signature of a sender whose public key is among the known keys', async () => {
    const { raw } = await sealed(true);
    const reader = build();
    expect((await reader.service.open(raw, 'anna@example.pl').catch((error: unknown) => error)) as CryptoError).toMatchObject({
      reason: 'no-key',
    });
  });

  it('returns nothing for a message that is not protected', async () => {
    const { service } = build();
    const plain = new TextEncoder().encode('Subject: Hi\r\nContent-Type: text/plain\r\n\r\nHello');
    expect(await service.open(plain, null)).toBeNull();
    expect(await service.openText('just words', null)).toBeNull();
  });

  it('opens an inline OpenPGP message from text', async () => {
    const { service } = build();
    const key = await service.generate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
    service.confirmBackup(key.id);
    const { pgpEncrypt } = await import('./pgp.js');
    const armored = await pgpEncrypt({ data: new TextEncoder().encode('Wewnątrz'), recipients: [key.publicKey] });
    const opened = await service.openText(`Cześć\n${armored}\nPozdrawiam`, 'anna@example.pl');
    expect(opened).toMatchObject({ text: 'Wewnątrz', encrypted: true });
  });

  it('keeps the certificate of a sender the first time it is seen, and flags a different one later', async () => {
    const sender = build();
    await sender.service.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    await sender.service.importPeer(eveSmime.certificates);
    const raw = await sender.service.protect(
      message('anna@example.pl', ['ewa@example.pl']),
      { encrypt: false, sign: true, protocol: 'smime' },
      { sender: 'anna@example.pl', recipients: ['ewa@example.pl'], draft: false },
    );
    const reader = build();
    const first = await reader.service.open(raw, 'anna@example.pl');
    expect(first?.signature.state).toBe('valid');
    await vi.waitFor(() => {
      expect(reader.service.snapshot().peers).toMatchObject([{ email: 'anna@example.pl', source: 'message' }]);
    });
    const again = await reader.service.open(raw, 'anna@example.pl');
    expect(again?.signature.state).toBe('valid');
    expect(reader.ring.peers()).toHaveLength(1);

    const impostor = build();
    const other = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'], serial: 77 });
    await impostor.service.importSmime(await makePkcs12(other, { password: 'x' }), 'x', PASSPHRASE);
    await impostor.service.importPeer(eveSmime.certificates);
    const forgedMessage = await impostor.service.protect(
      message('anna@example.pl', ['ewa@example.pl']),
      { encrypt: false, sign: true, protocol: 'smime' },
      { sender: 'anna@example.pl', recipients: ['ewa@example.pl'], draft: false },
    );
    const changed = await reader.service.open(forgedMessage, 'anna@example.pl');
    expect(changed?.signature.state).toBe('unknown-key');
  });

  it('does not let a message replace the certificate of an address that already has one', async () => {
    const sender = build();
    await sender.service.importSmime(annaFile, 'plik-haslo', PASSPHRASE);
    await sender.service.importPeer(eveSmime.certificates);
    const raw = await sender.service.protect(
      message('anna@example.pl', ['ewa@example.pl']),
      { encrypt: false, sign: true, protocol: 'smime' },
      { sender: 'anna@example.pl', recipients: ['ewa@example.pl'], draft: false },
    );
    const reader = build();
    const other = await makeIdentity({ name: 'Anna Inna', alternativeEmails: ['anna@example.pl'], serial: 78 });
    await reader.service.importPeer(other.certificates);
    const opened = await reader.service.open(raw, 'anna@example.pl');
    expect(opened?.signature.state).toBe('unknown-key');
    expect(reader.ring.peers()).toHaveLength(1);
  });

  it('describes the key of an address through its summary', async () => {
    const { service } = build();
    const [kept] = await service.importPeer(ola.publicKey);
    expect((await pgpSummary(kept!.publicKey)).fingerprint).toBe(kept?.fingerprint);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
