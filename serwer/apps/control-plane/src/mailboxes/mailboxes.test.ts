import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import { checkLocalPart, confusableSkeleton } from './address-policy.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

async function createMailbox(localPart = 'jan.kowalski', owner = 'user-1') {
  const response = await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .set('x-nexus-actor', owner)
    .send({ localPart, domain: 'example.com', ownerSubject: owner, displayName: 'Jan Kowalski' })
    .expect(201);
  return response.body as { id: string; address: string };
}

describe('address policy', () => {
  it.each([
    ['ab', 'too-short'],
    ['a'.repeat(41), 'too-long'],
    ['jan kowalski', 'invalid-characters'],
    ['żaneta', 'invalid-characters'],
    ['.jan', 'invalid-dots'],
    ['jan..kowalski', 'invalid-dots'],
    ['jan-', 'invalid-dots'],
    ['12345', 'numeric-only'],
    ['postmaster', 'reserved'],
    ['Abuse', 'reserved'],
    ['adrnin', 'confusable'],
    ['p0stmaster', 'confusable'],
    ['no.reply', 'confusable'],
    ['jan.kowalski', null],
    ['anna_nowak-2', null],
  ])('%s -> %s', (value, expected) => {
    expect(checkLocalPart(value)).toBe(expected);
  });

  it('folds look-alike characters', () => {
    expect(confusableSkeleton('rn1-0')).toBe(confusableSkeleton('ml.o'));
  });
});

describe('mailboxes', () => {
  it('reports availability while the user types', async () => {
    const free = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'Jan.Kowalski', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(free.body).toEqual({ address: 'jan.kowalski@example.com', available: true, reason: null });
    const reserved = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'admin', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(reserved.body).toMatchObject({ available: false, reason: 'This name is reserved.' });
    await createMailbox();
    const taken = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'jan.kowalski', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(taken.body).toMatchObject({ available: false, reason: 'This address is not available.' });
    await api().get('/v1/mailboxes/availability').query({ domain: 'example.com' }).set(h.auth).expect(400);
  });

  it('creates a mailbox on the mail server with probation throttling and audit', async () => {
    const mailbox = await createMailbox();
    expect(mailbox).toMatchObject({
      address: 'jan.kowalski@example.com',
      kind: 'user',
      ownerSubject: 'user-1',
      quotaBytes: h.config.DEFAULT_QUOTA_BYTES,
      probationUntil: '2026-09-29T10:00:00.000Z',
      suspended: false,
      aliases: [],
    });
    expect(h.stalwart.lookup.get('new-accounts')).toEqual(new Set(['jan.kowalski@example.com']));
    expect(h.stalwart.reloads).toBe(1);
    const duplicate = await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'jan.kowalski', domain: 'example.com', ownerSubject: 'user-2' })
      .expect(409);
    expect(duplicate.body).toMatchObject({
      address: 'jan.kowalski@example.com',
      type: expect.stringContaining('address-unavailable'),
    });
    const owned = await api().get('/v1/mailboxes').query({ owner: 'user-1' }).set(h.auth).expect(200);
    expect(owned.body.map((entry: { address: string }) => entry.address)).toEqual([
      'jan.kowalski@example.com',
    ]);
  });

  it('creates mailboxes without probation when the period is zero', async () => {
    await h.app.close();
    h = await createHarness({ PROBATION_DAYS: '0' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const mailbox = await createMailbox();
    expect(mailbox).toMatchObject({ probationUntil: null });
    expect(h.stalwart.lookup.size).toBe(0);
    await api().delete(`/v1/mailboxes/${mailbox.id}`).set(h.auth).expect(204);
    expect(h.stalwart.reloads).toBe(0);
  });

  it('changes quota, suspension and legal hold', async () => {
    const { id } = await createMailbox();
    const quota = await api()
      .put(`/v1/mailboxes/${id}/quota`)
      .set(h.auth)
      .send({ quotaBytes: 1000 })
      .expect(200);
    expect(quota.body.quotaBytes).toBe(1000);
    const suspended = await api()
      .put(`/v1/mailboxes/${id}/suspended`)
      .set(h.auth)
      .send({ enabled: true })
      .expect(200);
    expect(suspended.body.suspended).toBe(true);
    const resumed = await api()
      .put(`/v1/mailboxes/${id}/suspended`)
      .set(h.auth)
      .send({ enabled: false })
      .expect(200);
    expect(resumed.body.suspended).toBe(false);
    const held = await api()
      .put(`/v1/mailboxes/${id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: true })
      .expect(200);
    expect(held.body.legalHold).toBe(true);
    const blocked = await api().delete(`/v1/mailboxes/${id}`).set(h.auth).expect(409);
    expect(blocked.body.type).toContain('legal-hold');
    await api().put(`/v1/mailboxes/${id}/legal-hold`).set(h.auth).send({ enabled: false }).expect(200);
    await api().put(`/v1/mailboxes/${id}/quota`).set(h.auth).send({ quotaBytes: -1 }).expect(400);
    await api().get('/v1/mailboxes/unknown').set(h.auth).expect(404);
  });

  it('manages aliases under the same availability rules', async () => {
    const { id } = await createMailbox();
    const other = await createMailbox('anna.nowak', 'user-2');
    const updated = await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jan.k@example.com', 'jan.kowalski@example.com'] })
      .expect(200);
    expect(updated.body.aliases).toEqual(['jan.k@example.com']);
    await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jk'] })
      .expect(409);
    const replaced = await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jk2'] })
      .expect(200);
    expect(replaced.body.aliases).toEqual(['jk2@example.com']);
    // Keeping an existing alias does not trip over its own reservation.
    await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jk2', 'kowalski'] })
      .expect(200);
    const stolen = await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: [other.address] })
      .expect(409);
    expect(stolen.body.type).toContain('address-unavailable');
    await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['x@unknown.example'] })
      .expect(404);
  });

  it('keeps deleted addresses and aliases reserved for the grace period', async () => {
    const { id } = await createMailbox();
    await api()
      .put(`/v1/mailboxes/${id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jkow'] })
      .expect(200);
    await api().delete(`/v1/mailboxes/${id}`).set(h.auth).expect(204);
    expect(h.stalwart.accounts.size).toBe(0);
    expect(h.stalwart.lookup.get('new-accounts')?.size).toBe(0);
    for (const localPart of ['jan.kowalski', 'jkow']) {
      const check = await api()
        .get('/v1/mailboxes/availability')
        .query({ localPart, domain: 'example.com' })
        .set(h.auth)
        .expect(200);
      expect(check.body.available).toBe(false);
    }
    h.now.value = new Date(h.now.value.getTime() + 366 * 24 * 60 * 60 * 1000);
    const later = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'jan.kowalski', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(later.body.available).toBe(true);
    await api().delete(`/v1/mailboxes/${id}`).set(h.auth).expect(404);
  });

  it('shows server-side state even when the mail server lost the account or an alias domain', async () => {
    const { id } = await createMailbox();
    h.stalwart.accounts.get(id)!.aliases.push({ name: 'ghost', domainId: 'd-unknown', enabled: true });
    const view = await api().get(`/v1/mailboxes/${id}`).set(h.auth).expect(200);
    expect(view.body.aliases).toEqual([]);
    h.stalwart.accounts.delete(id);
    const orphan = await api().get(`/v1/mailboxes/${id}`).set(h.auth).expect(200);
    expect(orphan.body).toMatchObject({ usedBytes: 0, quotaBytes: 0, suspended: false, aliases: [] });
  });

  it('lifts the new-account limit when probation ends', async () => {
    await createMailbox();
    const early = await api().post('/v1/mailboxes/maintenance/end-probations').set(h.auth).expect(200);
    expect(early.body).toEqual({ released: [] });
    h.now.value = new Date(h.now.value.getTime() + 15 * 24 * 60 * 60 * 1000);
    const released = await api().post('/v1/mailboxes/maintenance/end-probations').set(h.auth).expect(200);
    expect(released.body).toEqual({ released: ['jan.kowalski@example.com'] });
    expect(h.stalwart.lookup.get('new-accounts')?.size).toBe(0);
    const again = await api().post('/v1/mailboxes/maintenance/end-probations').set(h.auth).expect(200);
    expect(again.body.released).toEqual([]);
  });
});

describe('account lifecycle', () => {
  it('removes every mailbox of a deleted account when Nexus Accounts asks', async () => {
    const { ACCOUNTS_JWT_DOUBLE } = await import('../test-support/harness.js');
    await createMailbox('jan.kowalski', 'subject-1');
    await createMailbox('jan.nowak', 'subject-1');
    await createMailbox('anna.nowak', 'subject-2');
    await api().delete('/internal/accounts/subject-1').set({ authorization: 'Bearer x.y.z' }).expect(401);
    await api()
      .delete('/internal/accounts/subject-1')
      .set({ authorization: `Bearer ${ACCOUNTS_JWT_DOUBLE}` })
      .expect(204);
    const left = await api().get('/v1/mailboxes').query({ owner: 'subject-1' }).set(h.auth).expect(200);
    expect(left.body).toEqual([]);
    const audit = await h.pool.query<{ actor: string }>(
      "SELECT actor FROM audit_log WHERE action = 'mailbox.delete'",
    );
    expect(audit.rows.map((row) => row.actor)).toEqual(['nexus-accounts', 'nexus-accounts']);
    // Nothing to delete is still a success, so retries are idempotent.
    await api().delete('/internal/accounts/subject-1').set(h.auth).expect(204);
  });

  it('refuses while any mailbox of the account is under legal hold', async () => {
    const held = await createMailbox('jan.kowalski', 'subject-3');
    await createMailbox('jan.nowak', 'subject-3');
    await api().put(`/v1/mailboxes/${held.id}/legal-hold`).set(h.auth).send({ enabled: true }).expect(200);
    await api().delete('/internal/accounts/subject-3').set(h.auth).expect(409);
    const left = await api().get('/v1/mailboxes').query({ owner: 'subject-3' }).set(h.auth).expect(200);
    expect(left.body).toHaveLength(2);
  });
});

describe('self-service mailboxes (Account Center)', () => {
  async function selfHarness() {
    await h.app.close();
    h = await createHarness({ SELF_SERVICE_DOMAINS: 'Example.com', SELF_SERVICE_MAX_MAILBOXES: '2' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  }
  const as = (subject: string, scope = 'mailboxes') => ({
    authorization: `Bearer ${userToken(subject, scope)}`,
  });

  it('lets a person check, create and list their own mailboxes up to the limit', async () => {
    await selfHarness();
    const free = await api()
      .get('/v1/me/mailboxes/availability?localPart=Ewa&domain=example.com')
      .set(as('u-ewa'))
      .expect(200);
    expect(free.body).toMatchObject({ address: 'ewa@example.com', available: true });
    const created = await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa', domain: 'EXAMPLE.com', ownerSubject: 'someone-else' })
      .expect(201);
    expect(created.body).toMatchObject({ address: 'ewa@example.com', ownerSubject: 'u-ewa' });
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa.nowak', domain: 'example.com' })
      .expect(201);
    const limited = await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa.trzecia', domain: 'example.com' })
      .expect(409);
    expect(limited.body).toMatchObject({ type: expect.stringContaining('mailbox-limit'), limit: 2 });
    const mine = await api().get('/v1/me/mailboxes').set(as('u-ewa')).expect(200);
    expect(mine.body.map((mailbox: { address: string }) => mailbox.address).sort()).toEqual([
      'ewa.nowak@example.com',
      'ewa@example.com',
    ]);
    expect((await api().get('/v1/me/mailboxes').set(as('u-other')).expect(200)).body).toEqual([]);
    const audit = await h.pool.query<{ actor: string }>(
      "SELECT actor FROM audit_log WHERE action = 'mailbox.create'",
    );
    expect(audit.rows.every((row) => row.actor === 'u-ewa')).toBe(true);
  });

  it('allows young accounts and tokens without a creation time a single mailbox', async () => {
    await selfHarness();
    for (const account of ['young', 'unknown'] as const) {
      const auth = { authorization: `Bearer ${userToken(`u-${account}`, 'mailboxes', account)}` };
      await api()
        .post('/v1/me/mailboxes')
        .set(auth)
        .send({ localPart: `first.${account}`, domain: 'example.com' })
        .expect(201);
      const second = await api()
        .post('/v1/me/mailboxes')
        .set(auth)
        .send({ localPart: `second.${account}`, domain: 'example.com' })
        .expect(409);
      expect(second.body).toMatchObject({ limit: 1, newAccount: true });
    }
  });

  it('lets a person manage aliases of their own mailbox only', async () => {
    await selfHarness();
    const created = await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa', domain: 'example.com' })
      .expect(201);
    const id = (created.body as { id: string }).id;
    const updated = await api()
      .put(`/v1/me/mailboxes/${id}/aliases`)
      .set(as('u-ewa'))
      .send({ aliases: ['ewa.nowak', 'ewa.biuro@example.com'] })
      .expect(200);
    expect((updated.body as { aliases: string[] }).aliases.sort()).toEqual([
      'ewa.biuro@example.com',
      'ewa.nowak@example.com',
    ]);
    await api().put(`/v1/me/mailboxes/${id}/aliases`).set(as('u-other')).send({ aliases: [] }).expect(404);
    await api().put('/v1/me/mailboxes/unknown/aliases').set(as('u-ewa')).send({ aliases: [] }).expect(404);
    await api()
      .put(`/v1/me/mailboxes/${id}/aliases`)
      .set(as('u-ewa'))
      .send({ aliases: ['x@example.net'] })
      .expect(403);
    const tooMany = Array.from({ length: 11 }, (_, index) => `alias${index}`);
    await api().put(`/v1/me/mailboxes/${id}/aliases`).set(as('u-ewa')).send({ aliases: tooMany }).expect(409);
  });

  it('refuses other domains, missing or wrong tokens and service tokens', async () => {
    await selfHarness();
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa', domain: 'example.net' })
      .expect(403);
    await api().get('/v1/me/mailboxes').expect(401);
    await api().get('/v1/me/mailboxes').set({ authorization: 'Bearer not-a-jwt' }).expect(401);
    await api().get('/v1/me/mailboxes').set(h.auth).expect(401);
    await api().get('/v1/me/mailboxes').set(as('u-ewa', 'mail')).expect(403);
    // A person's token is not a service token.
    await api().get('/v1/mailboxes?owner=u-ewa').set(as('u-ewa')).expect(401);
  });
});
