// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/service-accounts/service-accounts-failures.test.ts
// Responsibility:   Implements service-accounts-failures.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, HOME_SERVICE_TOKEN, type Harness } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const home = { authorization: `Bearer ${HOME_SERVICE_TOKEN}` };
const SUB = '6f1c2a54-7d6e-4a52-9d3b-0c1f4e8b9a10';

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});

afterEach(async () => {
  await h.app.close();
});

const create = (sub: string = SUB) =>
  api().post(`/v1/service/accounts/${sub}/mailbox`).set(home).send({ nazwa: 'ewa.nowak' });

describe('mailbox creation when the mail server refuses or does not answer', () => {
  it('reports a clash at the mail server as an address that is not available', async () => {
    h.stalwart.failNext = new StalwartError('Name exists', 'primaryKeyViolation', 409);
    const refused = await create().expect(409);
    expect(refused.body.type).toContain('adres_zajety');
    expect(h.stalwart.accounts.size).toBe(0);
  });

  it.each([
    ['answers with a server error', new StalwartError('Server error', 'http', 500)],
    ['cannot be reached', new StalwartError('fetch failed', 'network', 502, true)],
  ])(
    'answers 503 for Home when the mail server %s, so that Home does not create the account',
    async (_name, error) => {
      h.stalwart.failNext = error;
      const refused = await create().expect(503);
      expect(refused.body.type).toContain('serwer_poczty_niedostepny');
      expect(h.stalwart.accounts.size).toBe(0);
    },
  );

  it('does not turn a refusal of the request itself into an outage', async () => {
    h.stalwart.failNext = new StalwartError('Invalid name', 'invalidProperties', 422);
    const refused = await create().expect(422);
    expect(refused.body.type).toContain('mail-server/invalidProperties');
    expect(h.stalwart.accounts.size).toBe(0);
  });
});

describe('subjects and names that are not valid', () => {
  it('refuses a malformed subject when creating a mailbox and when removing an account', async () => {
    const created = await create('bad%20subject').expect(400);
    expect(created.body.type).toContain('invalid-subject');
    const removed = await api().delete('/v1/service/accounts/bad%20subject').set(home).expect(400);
    expect(removed.body.type).toContain('invalid-subject');
  });

  it('refuses a name longer than a mailbox name can be', async () => {
    const refused = await api()
      .get(`/v1/service/addresses/${'a'.repeat(65)}`)
      .set(home)
      .expect(400);
    expect(refused.body.type).toContain('invalid-name');
  });
});

describe('removing an account Home did not save', () => {
  it('answers 409 and keeps the mailbox while it is under legal hold', async () => {
    const created = await create().expect(201);
    await api()
      .put(`/v1/mailboxes/${created.body.id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: true })
      .expect(200);
    const refused = await api().delete(`/v1/service/accounts/${SUB}`).set(home).expect(409);
    expect(refused.body.type).toContain('legal-hold');
    expect(h.stalwart.accounts.has(created.body.id as string)).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
