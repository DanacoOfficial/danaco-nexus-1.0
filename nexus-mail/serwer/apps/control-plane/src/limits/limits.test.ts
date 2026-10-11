import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const organization = randomUUID();

beforeEach(async () => {
  h = await createHarness();
  await api().put(`/v1/organizations/${organization}`).set(h.auth).send({ name: 'Firma' }).expect(204);
  await api()
    .post('/v1/domains')
    .set(h.auth)
    .send({ name: 'firma.example', organizationId: organization })
    .expect(201);
  await api()
    .post('/v1/domains')
    .set(h.auth)
    .send({ name: 'firma.test', organizationId: organization })
    .expect(201);
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

async function createMailbox(localPart: string, domain = 'firma.example') {
  const response = await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart, domain, ownerSubject: `owner-${localPart}` })
    .expect(201);
  return response.body as { id: string; address: string };
}

describe('sending limits of an organization', () => {
  it('starts without limits and stores the ones that are set, with an audit entry', async () => {
    const empty = await api().get(`/v1/organizations/${organization}/limits`).set(h.auth).expect(200);
    expect(empty.body).toEqual({ dailyRecipients: null, maxMessageBytes: null, maxRecipients: null });
    const limits = { dailyRecipients: 500, maxMessageBytes: 10_485_760, maxRecipients: 50 };
    await api()
      .put(`/v1/organizations/${organization}/limits`)
      .set(h.auth)
      .set('x-nexus-actor', 'admin-1')
      .send(limits)
      .expect(200);
    const stored = await api().get(`/v1/organizations/${organization}/limits`).set(h.auth).expect(200);
    expect(stored.body).toEqual(limits);
    const audit = await api().get('/v1/audit').set(h.auth).expect(200);
    expect(JSON.stringify(audit.body)).toContain('organization.limits');
  });

  it('pushes one rule covering every domain of the organization to the mail server', async () => {
    await api()
      .put(`/v1/organizations/${organization}/limits`)
      .set(h.auth)
      .send({ dailyRecipients: 500, maxMessageBytes: null, maxRecipients: null })
      .expect(200);
    expect(h.stalwart.sendingLimitRules).toHaveLength(1);
    expect(h.stalwart.sendingLimitRules[0]).toMatchObject({
      condition: "(sender_domain == 'firma.example' || sender_domain == 'firma.test')",
      dailyRecipients: 500,
    });
  });

  it('removes the rule again when every limit is cleared', async () => {
    const limits = { dailyRecipients: 500, maxMessageBytes: null, maxRecipients: null };
    await api().put(`/v1/organizations/${organization}/limits`).set(h.auth).send(limits).expect(200);
    await api()
      .put(`/v1/organizations/${organization}/limits`)
      .set(h.auth)
      .send({ dailyRecipients: null, maxMessageBytes: null, maxRecipients: null })
      .expect(200);
    expect(h.stalwart.sendingLimitRules).toEqual([]);
  });

  it('refuses values outside the allowed range and unknown organizations', async () => {
    const put = (id: string, body: object) =>
      api().put(`/v1/organizations/${id}/limits`).set(h.auth).send(body);
    await put(organization, { dailyRecipients: 0, maxMessageBytes: null, maxRecipients: null }).expect(400);
    await put(organization, { dailyRecipients: null, maxMessageBytes: 10, maxRecipients: null }).expect(400);
    await put(organization, { dailyRecipients: null, maxMessageBytes: null, maxRecipients: 5000 }).expect(
      400,
    );
    await put(randomUUID(), { dailyRecipients: 5, maxMessageBytes: null, maxRecipients: null }).expect(404);
    await api().get(`/v1/organizations/${randomUUID()}/limits`).set(h.auth).expect(404);
  });
});

describe('sending limits of a mailbox', () => {
  it('stores them per mailbox and puts the mailbox rule before the organization rule', async () => {
    const mailbox = await createMailbox('anna');
    await api()
      .put(`/v1/organizations/${organization}/limits`)
      .set(h.auth)
      .send({ dailyRecipients: 500, maxMessageBytes: null, maxRecipients: null })
      .expect(200);
    const limits = { dailyRecipients: 20, maxMessageBytes: 2_097_152, maxRecipients: 5 };
    await api().put(`/v1/mailboxes/${mailbox.id}/limits`).set(h.auth).send(limits).expect(200);
    expect((await api().get(`/v1/mailboxes/${mailbox.id}/limits`).set(h.auth).expect(200)).body).toEqual(
      limits,
    );
    expect(h.stalwart.sendingLimitRules.map((rule) => rule.condition)).toEqual([
      "authenticated_as == 'anna@firma.example'",
      "(sender_domain == 'firma.example' || sender_domain == 'firma.test')",
    ]);
  });

  it('forgets the limits of a deleted mailbox', async () => {
    const mailbox = await createMailbox('anna');
    await api()
      .put(`/v1/mailboxes/${mailbox.id}/limits`)
      .set(h.auth)
      .send({ dailyRecipients: 20, maxMessageBytes: null, maxRecipients: null })
      .expect(200);
    await api().delete(`/v1/mailboxes/${mailbox.id}`).set(h.auth).expect(204);
    const applied = await api().post('/v1/limits/apply').set(h.auth).expect(200);
    expect(applied.body).toEqual({ rules: 0 });
  });

  it('answers 404 for a mailbox that does not exist', async () => {
    await api().get('/v1/mailboxes/unknown/limits').set(h.auth).expect(404);
    await api()
      .put('/v1/mailboxes/unknown/limits')
      .set(h.auth)
      .send({ dailyRecipients: 20, maxMessageBytes: null, maxRecipients: null })
      .expect(404);
  });
});
