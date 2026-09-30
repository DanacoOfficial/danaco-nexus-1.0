import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';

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
