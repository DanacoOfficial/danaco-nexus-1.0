// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailing-lists/mailing-lists.test.ts
// Responsibility:   Implements mailing-lists.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

describe('mailing lists', () => {
  it('creates, updates and deletes a distribution list', async () => {
    const created = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({
        localPart: 'Zespol',
        recipients: ['B@example.com', 'a@example.com', 'a@example.com'],
        description: 'Zespół',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      address: 'zespol@example.com',
      recipients: ['a@example.com', 'b@example.com'],
      description: 'Zespół',
    });
    const listed = await api().get('/v1/domains/example.com/lists').set(h.auth).expect(200);
    expect(listed.body).toEqual([created.body]);

    const updated = await api()
      .put(`/v1/domains/example.com/lists/${created.body.id}/recipients`)
      .set(h.auth)
      .send({ recipients: ['c@example.org'] })
      .expect(200);
    expect(updated.body.recipients).toEqual(['c@example.org']);

    await api().delete(`/v1/domains/example.com/lists/${created.body.id}`).set(h.auth).expect(204);
    expect(h.stalwart.lists.size).toBe(0);
    // The address of a deleted group is reserved for the grace period, like a mailbox address.
    const again = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({ localPart: 'zespol', recipients: [] })
      .expect(409);
    expect(again.body.type).toContain('address-unavailable');
  });

  it('applies address rules to list names and recipients', async () => {
    const reserved = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({ localPart: 'abuse', recipients: [] })
      .expect(409);
    expect(reserved.body.detail).toBe('This name is reserved.');
    await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'zespol', domain: 'example.com', ownerSubject: 'u1' })
      .expect(201);
    const taken = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({ localPart: 'zespol', recipients: [] })
      .expect(409);
    expect(taken.body.detail).toBe('This address is not available.');
    const invalid = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({ localPart: 'projekt', recipients: ['not-an-address'] })
      .expect(400);
    expect(invalid.body.type).toContain('invalid-recipient');
  });

  it('answers 404 for lists of another domain or unknown ids', async () => {
    await h.app.close();
    h = await createHarness({ SYSTEM_DOMAINS: 'example.com,example.net' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.net' }).expect(201);
    const created = await api()
      .post('/v1/domains/example.net/lists')
      .set(h.auth)
      .send({ localPart: 'projekt', recipients: [] })
      .expect(201);
    await api()
      .put(`/v1/domains/example.com/lists/${created.body.id}/recipients`)
      .set(h.auth)
      .send({ recipients: [] })
      .expect(404);
    await api().delete('/v1/domains/example.com/lists/missing').set(h.auth).expect(404);
    const listed = await api().get('/v1/domains/example.net/lists').set(h.auth).expect(200);
    expect(listed.body).toEqual([
      { id: created.body.id, address: 'projekt@example.net', recipients: [], description: null },
    ]);
  });
});

describe('self-service groups (Account Center)', () => {
  async function selfHarness() {
    await h.app.close();
    h = await createHarness({
      SELF_SERVICE_DOMAINS: 'example.com',
      SELF_SERVICE_MAX_LISTS: '1',
      SELF_SERVICE_MAX_LIST_MEMBERS: '2',
    });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  }
  const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

  it('lets a person create, change and delete their own group within limits', async () => {
    await selfHarness();
    const created = await api()
      .post('/v1/me/lists')
      .set(as('u-ewa'))
      .send({ localPart: 'rodzina.nowak', domain: 'Example.com', recipients: ['a@example.org'] })
      .expect(201);
    const id = (created.body as { id: string }).id;
    expect((await api().get('/v1/me/lists').set(as('u-ewa')).expect(200)).body).toMatchObject([
      { address: 'rodzina.nowak@example.com', recipients: ['a@example.org'] },
    ]);
    expect((await api().get('/v1/me/lists').set(as('u-other')).expect(200)).body).toEqual([]);
    await api()
      .post('/v1/me/lists')
      .set(as('u-ewa'))
      .send({ localPart: 'druga.grupa', domain: 'example.com', recipients: [] })
      .expect(409);
    await api()
      .put(`/v1/me/lists/${id}/recipients`)
      .set(as('u-ewa'))
      .send({ recipients: ['a@example.org', 'b@example.org', 'c@example.org'] })
      .expect(409);
    const changed = await api()
      .put(`/v1/me/lists/${id}/recipients`)
      .set(as('u-ewa'))
      .send({ recipients: ['b@example.org'] })
      .expect(200);
    expect(changed.body).toMatchObject({ recipients: ['b@example.org'] });
    await api().put(`/v1/me/lists/${id}/recipients`).set(as('u-other')).send({ recipients: [] }).expect(404);
    await api().delete(`/v1/me/lists/${id}`).set(as('u-other')).expect(404);
    await api().delete(`/v1/me/lists/${id}`).set(as('u-ewa')).expect(204);
    expect((await api().get('/v1/me/lists').set(as('u-ewa')).expect(200)).body).toEqual([]);
  });

  it('refuses other domains and oversized groups', async () => {
    await selfHarness();
    await api()
      .post('/v1/me/lists')
      .set(as('u-ewa'))
      .send({ localPart: 'grupa', domain: 'example.net', recipients: [] })
      .expect(403);
    await api()
      .post('/v1/me/lists')
      .set(as('u-ewa'))
      .send({ localPart: 'grupa', domain: 'example.com', recipients: ['a@x.pl', 'b@x.pl', 'c@x.pl'] })
      .expect(409);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
