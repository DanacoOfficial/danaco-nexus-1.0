// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/wkd/wkd.test.ts
// Responsibility:   Implements wkd.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import { wkdHash, zBase32 } from './wkd.service.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

/** A binary public-key packet (tag 6, new format) with 40 octets of body. */
// A public-key packet (tag 6, new format) with a one-octet length of 128. Its bytes also read as UTF-8 (C6 80), because
// pg-mem of the unit tests passes bytea through a string; PostgreSQL keeps any bytes.
const KEY = Buffer.concat([Buffer.from([0xc6, 0x80]), Buffer.alloc(128, 7)]);
const KEY_BASE64 = KEY.toString('base64');

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart: 'jan', domain: 'example.com', ownerSubject: 'konto-jan' })
    .expect(201);
});
afterEach(async () => {
  await h.app.close();
});

describe('Web Key Directory names', () => {
  it('encodes in z-base-32 and hashes the lower-case local part (example of the specification)', () => {
    // 0x61 = 01100 001(00): letters 12 and 4 of the z-base-32 alphabet.
    expect(zBase32(Buffer.from('a'))).toBe('cr');
    expect(wkdHash('Joe.Doe')).toBe('iy9q119eutrkn8s1mk4r39qejnbu3n5q');
  });
});

describe('publishing keys', () => {
  it('needs a person token and a mailbox of the person', async () => {
    await api().put('/v1/me/openpgp-keys/jan@example.com').send({ key: KEY_BASE64 }).expect(401);
    await api()
      .put('/v1/me/openpgp-keys/jan@example.com')
      .set(as('konto-ola'))
      .send({ key: KEY_BASE64 })
      .expect(404);
  });

  it('accepts a binary public key only', async () => {
    const armored = Buffer.from('-----BEGIN PGP PUBLIC KEY BLOCK-----\n'.repeat(3)).toString('base64');
    const refused = await api()
      .put('/v1/me/openpgp-keys/jan@example.com')
      .set(as('konto-jan'))
      .send({ key: armored })
      .expect(422);
    expect(refused.body.type).toContain('invalid-key');
    await api().put('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).send({ key: '###' }).expect(400);
  });

  it('lists, replaces and withdraws the key', async () => {
    await api().put('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).send({ key: KEY_BASE64 }).expect(200);
    await api().put('/v1/me/openpgp-keys/JAN@example.com').set(as('konto-jan')).send({ key: KEY_BASE64 }).expect(200);
    const list = await api().get('/v1/me/openpgp-keys').set(as('konto-jan')).expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].address).toBe('jan@example.com');
    await api().delete('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).expect(204);
    await api().delete('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).expect(404);
  });
});

describe('the directory', () => {
  const directory = (path: string, host = 'openpgpkey.example.com') =>
    api().get(`/.well-known/openpgpkey/example.com/${path}`).set('Host', host);

  it('serves the published key by hash on the directory host of a verified domain', async () => {
    await api().put('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).send({ key: KEY_BASE64 }).expect(200);
    const response = await directory(`hu/${wkdHash('jan')}`).buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        done(null, Buffer.concat(chunks));
      });
    });
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/octet-stream');
    expect(response.headers['access-control-allow-origin']).toBe('*');
    expect((response.body as Buffer).equals(KEY)).toBe(true);
  });

  it('answers 404 for an unknown hash, a wrong host and a withdrawn key', async () => {
    await directory(`hu/${wkdHash('nobody')}`).expect(404);
    await directory('hu/not-a-hash').expect(404);
    await api().put('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).send({ key: KEY_BASE64 }).expect(200);
    await directory(`hu/${wkdHash('jan')}`, 'mta-sts.example.com').expect(404);
    await directory(`hu/${wkdHash('jan')}`, 'openpgpkey.other.example').expect(404);
    await api().delete('/v1/me/openpgp-keys/jan@example.com').set(as('konto-jan')).expect(204);
    await directory(`hu/${wkdHash('jan')}`).expect(404);
  });

  it('lets a browser of any origin read the directory, also when the key is missing', async () => {
    const missing = await directory(`hu/${wkdHash('nobody')}`).set('origin', 'https://poczta.example').expect(404);
    expect(missing.headers['access-control-allow-origin']).toBe('*');
    const policy = await directory('policy').set('origin', 'https://poczta.example').expect(200);
    expect(policy.headers['access-control-allow-origin']).toBe('*');
    // A plain GET needs no preflight, so the directory has no OPTIONS answer of its own.
  });

  it('serves an empty policy file', async () => {
    const response = await directory('policy').expect(200);
    expect(response.text).toBe('');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
