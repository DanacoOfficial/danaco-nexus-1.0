// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/directory.test.ts
// Responsibility:   Implements directory.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { KeyDirectoryClient, lookupWkd, parseAutocrypt, wkdAddresses } from './directory.js';
import { pgpGenerate, pgpPublicBinary } from './pgp.js';
import { CryptoError } from './types.js';

let binaryKey: Uint8Array;

beforeAll(async () => {
  const pair = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: 'dobre-haslo-1' });
  binaryKey = await pgpPublicBinary(pair.publicKey);
}, 30_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('locations in a key directory', () => {
  it('refuses an address without a local part or without an at sign', async () => {
    await expect(wkdAddresses('nobody')).rejects.toMatchObject({ reason: 'directory', detail: ['address'] });
    await expect(wkdAddresses('@example.pl')).rejects.toBeInstanceOf(CryptoError);
  });

  it('writes the local part into the query, encoded', async () => {
    const [advanced] = await wkdAddresses('a+b@Example.PL');
    expect(advanced).toMatch(/^https:\/\/openpgpkey\.example\.pl\/\.well-known\/openpgpkey\/example\.pl\/hu\/[a-z0-9]+\?l=a%2Bb$/);
  });
});

describe('looking a key up', () => {
  it('takes the first location that serves a key and sends no credentials or referrer', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetchImpl = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      return Promise.resolve(calls.length === 1 ? new Response('', { status: 404 }) : new Response(binaryKey.slice().buffer));
    });
    const found = await lookupWkd('anna@example.pl', fetchImpl as unknown as typeof fetch);
    expect(found).toEqual(binaryKey);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.[1]).toMatchObject({ redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer' });
  });

  it('ignores answers that are not keys and locations that fail', async () => {
    const answers = [() => Promise.reject(new Error('refused')), () => Promise.resolve(new Response('<html>no</html>'))];
    const fetchImpl = vi.fn(() => answers.shift()!());
    expect(await lookupWkd('anna@example.pl', fetchImpl as unknown as typeof fetch)).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const empty = vi.fn(() => Promise.resolve(new Response(new Uint8Array(0))));
    expect(await lookupWkd('anna@example.pl', empty as unknown as typeof fetch)).toBeNull();
  });

  it('uses the global fetch when none is given', async () => {
    const global = vi.fn(() => Promise.resolve(new Response(binaryKey.slice().buffer)));
    vi.stubGlobal('fetch', global);
    expect(await lookupWkd('anna@example.pl')).toEqual(binaryKey);
    expect(global).toHaveBeenCalledTimes(1);
  });
});

describe('Autocrypt header', () => {
  const keydata = 'AQID';

  it('reads a header folded over several lines and the preference', () => {
    const parsed = parseAutocrypt('addr=Anna@Example.pl;\r\n prefer-encrypt=mutual;\r\n keydata=AQ\r\n ID', 'anna@example.pl');
    expect(parsed).toMatchObject({ addr: 'anna@example.pl', preferEncrypt: 'mutual' });
    expect(Array.from(parsed!.key)).toEqual([1, 2, 3]);
    expect(parseAutocrypt(`addr=anna@example.pl; prefer-encrypt=nopreference; keydata=${keydata}`, 'anna@example.pl')?.preferEncrypt).toBe(
      'nopreference',
    );
    expect(parseAutocrypt(`addr=anna@example.pl; keydata=${keydata}`, 'anna@example.pl')?.preferEncrypt).toBe('nopreference');
  });

  it('rejects a header that is missing, incomplete, for another sender or damaged', () => {
    expect(parseAutocrypt(null, 'anna@example.pl')).toBeNull();
    expect(parseAutocrypt(undefined, 'anna@example.pl')).toBeNull();
    expect(parseAutocrypt('', 'anna@example.pl')).toBeNull();
    expect(parseAutocrypt('keydata=AQID', 'anna@example.pl')).toBeNull();
    expect(parseAutocrypt('addr=anna@example.pl', 'anna@example.pl')).toBeNull();
    expect(parseAutocrypt('noequals; addr=anna@example.pl; keydata=AQID', 'anna@example.pl')).not.toBeNull();
    expect(parseAutocrypt(`addr=anna@example.pl; keydata=${keydata}`, 'ola@example.pl')).toBeNull();
    expect(parseAutocrypt('addr=anna@example.pl; keydata=@@@', 'anna@example.pl')).toBeNull();
  });
});

describe('publishing in the key directory of the server', () => {
  const endpoint = (fetchImpl: typeof fetch, over: Partial<ConstructorParameters<typeof KeyDirectoryClient>[0]> = {}) =>
    new KeyDirectoryClient({ url: 'https://poczta.example.pl/v1/me/openpgp-keys/', token: () => Promise.resolve('tok'), fetch: fetchImpl, ...over });

  it('puts the binary key under the address with the token of the person', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    const pair = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: 'dobre-haslo-1' });
    await endpoint(fetchImpl as unknown as typeof fetch, { headers: { 'x-csrf': '1' } }).publish('anna+x@example.pl', pair.publicKey);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://poczta.example.pl/v1/me/openpgp-keys/anna%2Bx%40example.pl');
    expect(init.method).toBe('PUT');
    expect(init.headers).toMatchObject({ accept: 'application/json', 'x-csrf': '1', authorization: 'Bearer tok', 'content-type': 'application/json' });
    const body = JSON.parse(init.body as string) as { key: string };
    expect(Array.from(atob(body.key), (char) => char.charCodeAt(0))).toEqual(Array.from(await pgpPublicBinary(pair.publicKey)));
  });

  it('withdraws a key without a body', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    await endpoint(fetchImpl as unknown as typeof fetch).withdraw('anna@example.pl');
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
    expect(init.headers).not.toHaveProperty('content-type');
  });

  it('sends no authorization when the session is held by the server, and uses the global fetch by default', async () => {
    const global = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', global);
    await new KeyDirectoryClient({ url: 'https://x/keys', token: null }).withdraw('a@x.pl');
    const [, init] = global.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('authorization');
  });

  it('stops when the person has to sign in again or the server refuses', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 403 })));
    await expect(endpoint(fetchImpl as unknown as typeof fetch, { token: () => Promise.resolve(null) }).withdraw('a@x.pl')).rejects.toMatchObject({
      reason: 'directory',
      detail: ['signed-out'],
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(endpoint(fetchImpl as unknown as typeof fetch).withdraw('a@x.pl')).rejects.toMatchObject({ reason: 'directory', detail: ['403'] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
