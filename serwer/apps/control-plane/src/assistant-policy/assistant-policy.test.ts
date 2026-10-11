import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';

const ORGANIZATION = '0b1f6f0e-3b8a-4e57-9a53-5d1f0f3c9a11';
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
  await api().put(`/v1/organizations/${ORGANIZATION}`).set(h.auth).send({ name: 'Firma' }).expect(204);
  await h.pool.query(
    "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('firma.example', $1, 'customer', 't', now())",
    [ORGANIZATION],
  );
  await h.pool.query(
    "INSERT INTO mailboxes (id, address, domain, kind, owner_subject) VALUES ('m1', 'jan@firma.example', 'firma.example', 'user', 'member')",
  );
});
afterEach(async () => {
  await h.app.close();
});

describe('assistant policy', () => {
  it('lets cloud models be used until someone restricts them', async () => {
    const response = await api().get('/v1/me/assistant-policy').set(as('member')).expect(200);
    expect(response.body).toEqual({ localOnly: false, organizationLocalOnly: false, userLocalOnly: false });
  });

  it('applies the person’s own choice', async () => {
    const response = await api()
      .put('/v1/me/assistant-policy')
      .set(as('member'))
      .send({ localOnly: true })
      .expect(200);
    expect(response.body).toEqual({ localOnly: true, organizationLocalOnly: false, userLocalOnly: true });
    const back = await api()
      .put('/v1/me/assistant-policy')
      .set(as('member'))
      .send({ localOnly: false })
      .expect(200);
    expect(back.body.localOnly).toBe(false);
    await api().put('/v1/me/assistant-policy').set(as('member')).send({ localOnly: 'yes' }).expect(400);
  });

  it('applies the organization rule to every member and the member cannot lift it', async () => {
    const stored = await api()
      .put(`/v1/organizations/${ORGANIZATION}/assistant-policy`)
      .set(h.auth)
      .send({ localOnly: true })
      .expect(200);
    expect(stored.body).toEqual({ localOnly: true });
    expect((await api().get(`/v1/organizations/${ORGANIZATION}/assistant-policy`).set(h.auth)).body).toEqual({
      localOnly: true,
    });
    const member = await api().get('/v1/me/assistant-policy').set(as('member')).expect(200);
    expect(member.body).toEqual({ localOnly: true, organizationLocalOnly: true, userLocalOnly: false });
    const lifted = await api()
      .put('/v1/me/assistant-policy')
      .set(as('member'))
      .send({ localOnly: false })
      .expect(200);
    expect(lifted.body.localOnly).toBe(true);
    expect((await api().get('/v1/me/assistant-policy').set(as('outsider'))).body.localOnly).toBe(false);
  });

  it('knows only existing organizations and records changes in the audit log', async () => {
    const missing = '5d0e2a60-1f6c-4c0f-8a4c-9a7e6b0f1d22';
    await api().get(`/v1/organizations/${missing}/assistant-policy`).set(h.auth).expect(404);
    await api()
      .put(`/v1/organizations/${missing}/assistant-policy`)
      .set(h.auth)
      .send({ localOnly: true })
      .expect(404);
    await api()
      .put(`/v1/organizations/${ORGANIZATION}/assistant-policy`)
      .set(h.auth)
      .send({ localOnly: true })
      .expect(200);
    await api().put('/v1/me/assistant-policy').set(as('member')).send({ localOnly: true }).expect(200);
    const audit = await h.pool.query<{ action: string }>(
      "SELECT action FROM audit_log WHERE action LIKE '%assistant%' ORDER BY id",
    );
    expect(audit.rows.map((row) => row.action)).toEqual([
      'organization.assistant-policy',
      'assistant.preference',
    ]);
    await api().get('/v1/me/assistant-policy').expect(401);
    await api().get(`/v1/organizations/${ORGANIZATION}/assistant-policy`).expect(401);
  });
});
