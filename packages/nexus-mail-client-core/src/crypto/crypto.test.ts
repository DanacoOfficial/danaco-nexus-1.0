// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/crypto.test.ts
// Responsibility:   Implements crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { autocryptHeader, parseAutocrypt, wkdAddresses, wkdName, zBase32 } from './directory.js';
import { KeyRing } from './keyring.js';
import { sessionProtector } from './compose.js';
import {
  bytesOf,
  contentEntity,
  decodedBody,
  entityBytes,
  headerParameter,
  mediaType,
  messageBytes,
  parseEntity,
  splitMultipart,
  textEntity,
  textOf,
} from './mime.js';
import { pgpDecrypt, pgpEncrypt, pgpGenerate, pgpMicalg, pgpSignDetached, pgpSummary, pgpVerifyDetached } from './pgp.js';
import { CryptoService } from './service.js';
import { CryptoError } from './types.js';
import { openVault, openWithPassphrase, sealWithPassphrase } from './vault.js';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('key directory', () => {
  it('names a key file as the specification does (z-base-32 of SHA-1 of the lower-case local part)', async () => {
    expect(await wkdName('Joe.Doe')).toBe('iy9q119eutrkn8s1mk4r39qejnbu3n5q');
    expect(zBase32(new Uint8Array([0]))).toBe('yy');
  });

  it('looks in the advanced and then the direct location, with the local part as a query', async () => {
    const [advanced, direct] = await wkdAddresses('Joe.Doe@Example.org');
    expect(advanced).toBe(
      'https://openpgpkey.example.org/.well-known/openpgpkey/example.org/hu/iy9q119eutrkn8s1mk4r39qejnbu3n5q?l=Joe.Doe',
    );
    expect(direct).toBe('https://example.org/.well-known/openpgpkey/hu/iy9q119eutrkn8s1mk4r39qejnbu3n5q?l=Joe.Doe');
  });

  it('reads an Autocrypt header of the sender only', () => {
    const header = 'addr=anna@x.pl; prefer-encrypt=mutual; keydata=AQID BAUG';
    const key = parseAutocrypt(header, 'Anna@x.pl');
    expect(key?.preferEncrypt).toBe('mutual');
    expect(Array.from(key?.key ?? [])).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseAutocrypt(header, 'ola@x.pl')).toBeNull();
    expect(parseAutocrypt('addr=anna@x.pl; _x=1; keydata=AQID', 'anna@x.pl')).not.toBeNull();
    expect(parseAutocrypt('addr=anna@x.pl; unknown=1; keydata=AQID', 'anna@x.pl')).toBeNull();
  });
});

describe('MIME', () => {
  it('splits a multipart body into the exact bytes of its parts', () => {
    const entity = contentEntity({ text: 'Dzień dobry', html: '<p>Dzień dobry</p>', files: [] });
    const bytes = entityBytes(entity);
    const parsed = parseEntity(bytes);
    expect(mediaType(parsed.headers.get('content-type'))).toBe('multipart/alternative');
    const parts = splitMultipart(parsed.body, headerParameter(parsed.headers.get('content-type') ?? '', 'boundary') ?? '');
    expect(parts).toHaveLength(2);
    expect(textOf(decodedBody(parseEntity(parts[0] ?? new Uint8Array())))).toBe('Dzień dobry');
  });

  it('keeps a text part decodable when it holds non-ASCII text and long lines', () => {
    const text = `${'ąę '.repeat(60)}\nkoniec `;
    const parsed = parseEntity(entityBytes(contentEntity({ text, files: [] })));
    expect(textOf(decodedBody(parsed)).replace(/\r\n/g, '\n')).toBe(text.replace(/ $/, ' '));
  });
});

describe('vault', () => {
  it('seals a text with a passphrase and refuses another one', async () => {
    const sealed = await sealWithPassphrase('tajne', 'hasło-do-klucza');
    expect(sealed).not.toContain('tajne');
    expect(await openWithPassphrase(sealed, 'hasło-do-klucza')).toBe('tajne');
    await expect(openWithPassphrase(sealed, 'inne')).rejects.toMatchObject({ reason: 'wrong-passphrase' });
  });
});

describe('OpenPGP', () => {
  it('encrypts to a key, signs, and opens it again only with the passphrase', async () => {
    const pair = await pgpGenerate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    const summary = await pgpSummary(pair.publicKey);
    expect(summary.emails).toEqual(['anna@x.pl']);
    const armored = await pgpEncrypt({
      data: bytesOf('Treść'),
      recipients: [pair.publicKey],
      sign: { armored: pair.privateKey, passphrase: 'dobre-haslo-1' },
    });
    const opened = await pgpDecrypt({
      armored,
      secrets: [{ armored: pair.privateKey, passphrase: 'dobre-haslo-1' }],
      verifyWith: [pair.publicKey],
    });
    expect(textOf(opened.data)).toBe('Treść');
    expect(opened.signatures.every((signature) => signature.valid)).toBe(true);
    await expect(
      pgpDecrypt({ armored, secrets: [{ armored: pair.privateKey, passphrase: 'zle' }], verifyWith: [] }),
    ).rejects.toMatchObject({ reason: 'wrong-passphrase' });
  });

  it('checks a detached signature and notices a changed content', async () => {
    const pair = await pgpGenerate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    const signature = await pgpSignDetached(bytesOf('Treść'), { armored: pair.privateKey, passphrase: 'dobre-haslo-1' });
    const good = await pgpVerifyDetached({ data: bytesOf('Treść'), signature, keys: [pair.publicKey] });
    const bad = await pgpVerifyDetached({ data: bytesOf('Inna treść'), signature, keys: [pair.publicKey] });
    expect(good.every((entry) => entry.valid)).toBe(true);
    expect(bad.some((entry) => entry.valid)).toBe(false);
  });

  it('puts the key into an Autocrypt header that parses back', async () => {
    const pair = await pgpGenerate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    const header = await autocryptHeader('anna@x.pl', pair.publicKey);
    expect(parseAutocrypt(header, 'anna@x.pl')?.preferEncrypt).toBe('mutual');
  });
});

describe('poprawki z debugowania', () => {
  it('odrzuca zapieczętowany tekst z mniejszą liczbą iteracji, niż zapisujemy', async () => {
    const sealed = JSON.parse(await sealWithPassphrase('tajne', 'hasło-do-klucza')) as { i: number };
    sealed.i = 1000;
    await expect(openWithPassphrase(JSON.stringify(sealed), 'hasło-do-klucza')).rejects.toMatchObject({
      reason: 'damaged',
    });
  });

  it('wiadomość tylko z UDW dostaje poprawny nagłówek To', () => {
    const bytes = messageBytes({ from: 'anna@x.pl', to: [], subject: 'T' }, textEntity('x'));
    expect(textOf(bytes)).toContain('To: undisclosed-recipients:;');
  });

  it('nazwa nadawcy z polskimi literami idzie jako słowo kodowane', async () => {
    const ring = new KeyRing(memory(), openVault, 'a1');
    const crypto = new CryptoService({ ring, askPassphrase: () => Promise.resolve('dobre-haslo-1') });
    const key = await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    crypto.confirmBackup(key.id);
    const protect = sessionProtector({
      service: crypto,
      identities: () => [{ id: 'i1', name: 'Zażółć Gęślą', email: 'anna@x.pl' } as never],
      loadBlob: () => Promise.resolve(new Uint8Array(0)),
    });
    const sealed = await protect(
      {
        identityId: 'i1',
        to: 'anna@x.pl',
        cc: '',
        bcc: '',
        subject: 'T',
        text: 'x',
        attachments: [],
        protection: { encrypt: true, sign: false, protocol: 'openpgp' },
      } as unknown as Parameters<typeof protect>[0],
      'send',
    );
    expect(textOf(sealed?.message ?? new Uint8Array(0))).toContain('From: =?UTF-8?B?');
  });

  it('nagłówek Autocrypt w zwykłej wiadomości tylko za zgodą osoby', async () => {
    const ring = new KeyRing(memory(), openVault, 'a1');
    const crypto = new CryptoService({ ring, askPassphrase: () => Promise.resolve('dobre-haslo-1') });
    await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    expect(await crypto.autocryptForPlain('anna@x.pl')).toBeNull();
    crypto.setAutocrypt(true);
    const header = await crypto.autocryptForPlain('anna@x.pl');
    expect(header).toContain('addr=anna@x.pl');
    expect(header).not.toContain('\r\n');
    expect(await crypto.autocryptForPlain('inny@x.pl')).toBeNull();
  });

  it('micalg podpisu PGP/MIME to skrót użyty w podpisie', async () => {
    const pair = await pgpGenerate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    const signature = await pgpSignDetached(bytesOf('x'), { armored: pair.privateKey, passphrase: 'dobre-haslo-1' });
    expect(await pgpMicalg(signature)).toMatch(/^pgp-sha(256|384|512)$/);
  });

  it('adres, dla którego osoba ma klucz, nie wymaga wyszukiwania', async () => {
    const ring = new KeyRing(memory(), openVault, 'a1');
    const crypto = new CryptoService({ ring, askPassphrase: () => Promise.resolve('dobre-haslo-1') });
    await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    const [entry] = await crypto.recipientKeys(['Anna@x.pl'], 'openpgp');
    expect(entry?.key).toContain('BEGIN PGP PUBLIC KEY BLOCK');
  });
});

describe('CryptoService', () => {
  function service() {
    const ring = new KeyRing(memory(), openVault, 'a1');
    return Promise.resolve(new CryptoService({ ring, askPassphrase: () => Promise.resolve('dobre-haslo-1') }));
  }

  it('does not use a key whose backup the person has not confirmed', async () => {
    const crypto = await service();
    await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    await expect(
      crypto.protect(
        { headers: { from: 'anna@x.pl', to: ['anna@x.pl'], subject: 'T' }, content: { text: 'x', files: [] } },
        { encrypt: true, sign: false, protocol: 'openpgp' },
        { sender: 'anna@x.pl', recipients: ['anna@x.pl'], draft: false },
      ),
    ).rejects.toMatchObject({ reason: 'locked', detail: ['backup'] });
  });

  it('encrypts a message to the sender and a known recipient and opens it as PGP/MIME', async () => {
    const crypto = await service();
    const key = await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    crypto.confirmBackup(key.id);
    const bytes = await crypto.protect(
      {
        headers: { from: 'anna@x.pl', to: ['anna@x.pl'], subject: 'Tajne' },
        content: { text: 'Poufna treść', files: [] },
      },
      { encrypt: true, sign: true, protocol: 'openpgp' },
      { sender: 'anna@x.pl', recipients: ['anna@x.pl'], draft: false },
    );
    expect(textOf(bytes)).toContain('multipart/encrypted');
    expect(textOf(bytes)).not.toContain('Poufna treść');
    const opened = await crypto.open(bytes, 'anna@x.pl');
    expect(opened?.text).toContain('Poufna treść');
    expect(opened?.encrypted).toBe(true);
    expect(opened?.signature.state).toBe('valid');
  });

  it('refuses to encrypt for a recipient without a key and names the address', async () => {
    const crypto = await service();
    const key = await crypto.generate({ name: 'Anna', email: 'anna@x.pl', passphrase: 'dobre-haslo-1' });
    crypto.confirmBackup(key.id);
    const failure = await crypto
      .protect(
        { headers: { from: 'anna@x.pl', to: ['ola@nigdzie.invalid'], subject: 'T' }, content: { text: 'x', files: [] } },
        { encrypt: true, sign: false, protocol: 'openpgp' },
        { sender: 'anna@x.pl', recipients: ['ola@nigdzie.invalid'], draft: false },
      )
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(CryptoError);
    expect((failure as CryptoError).detail).toEqual(['ola@nigdzie.invalid']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
