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
    expect(free.body).toEqual({
      address: 'jan.kowalski@example.com',
      available: true,
      reason: null,
      reasonCode: null,
    });
    const reserved = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'admin', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(reserved.body).toMatchObject({
      available: false,
      reason: 'This name is reserved.',
      reasonCode: 'reserved',
    });
    await createMailbox();
    const taken = await api()
      .get('/v1/mailboxes/availability')
      .query({ localPart: 'jan.kowalski', domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(taken.body).toMatchObject({
      available: false,
      reason: 'This address is not available.',
      reasonCode: 'taken',
    });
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
    // The dropped alias stays reserved for the grace period, so another mailbox cannot take its mail.
    await api()
      .put(`/v1/mailboxes/${other.id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['jan.k@example.com'] })
      .expect(409);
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

describe('account sync with Nexus Home', () => {
  const sync = async () =>
    (await api().post('/v1/mailboxes/maintenance/sync-accounts').set(h.auth).expect(200)).body as {
      checked: number;
      removed: number;
      held: number;
      failed: number;
    };

  it('removes the mailboxes of accounts Home no longer knows and keeps the others', async () => {
    await createMailbox('jan.kowalski', 'subject-1');
    await createMailbox('jan.nowak', 'subject-1');
    await createMailbox('anna.nowak', 'subject-2');
    await createMailbox('ola.nowak', 'subject-4');
    h.home.deleted.add('subject-1');
    h.home.locked.add('subject-4');
    await api().post('/v1/mailboxes/maintenance/sync-accounts').expect(401);
    expect(await sync()).toEqual({ checked: 3, removed: 2, held: 0, failed: 0 });
    const left = await api().get('/v1/mailboxes').query({ owner: 'subject-1' }).set(h.auth).expect(200);
    expect(left.body).toEqual([]);
    const locked = await api().get('/v1/mailboxes').query({ owner: 'subject-4' }).set(h.auth).expect(200);
    expect(locked.body).toHaveLength(1);
    const audit = await h.pool.query<{ actor: string }>(
      "SELECT actor FROM audit_log WHERE action = 'mailbox.delete'",
    );
    expect(audit.rows.map((row) => row.actor)).toEqual(['account-sync', 'account-sync']);
  });

  it('removes the groups and self-service domains of a deleted account', async () => {
    const group = await api()
      .post('/v1/domains/example.com/lists')
      .set(h.auth)
      .send({ localPart: 'zespol', recipients: ['a@example.com'] })
      .expect(201);
    await api().post('/v1/domains').set(h.auth).send({ name: 'customer.example' }).expect(201);
    await api().post('/v1/domains').set(h.auth).send({ name: 'shared.example' }).expect(201);
    await h.pool.query(
      "INSERT INTO list_owners (list_id, address, domain, owner_subject) VALUES ($1, 'zespol@example.com', 'example.com', 'subject-9')",
      [group.body.id],
    );
    await h.pool.query(
      "INSERT INTO domain_owners (domain, owner_subject) VALUES ('customer.example', 'subject-9'), ('example.com', 'subject-9')",
    );
    await createMailbox('anna.nowak', 'subject-2');
    h.home.deleted.add('subject-9');
    expect(await sync()).toEqual({ checked: 2, removed: 0, held: 0, failed: 0 });
    const domains = await api().get('/v1/domains').set(h.auth).expect(200);
    // example.com still holds another account's mailbox, so it stays.
    expect(domains.body.map((domain: { name: string }) => domain.name).sort()).toEqual([
      'example.com',
      'shared.example',
    ]);
    expect((await api().get('/v1/domains/example.com/lists').set(h.auth).expect(200)).body).toEqual([]);
    const owners = await h.pool.query("SELECT domain FROM domain_owners WHERE owner_subject = 'subject-9'");
    expect(owners.rows).toEqual([{ domain: 'example.com' }]);
    expect((await h.pool.query('SELECT * FROM list_owners')).rows).toEqual([]);
  });

  it('asks Home about each account once per interval, then again after it', async () => {
    await createMailbox('jan.kowalski', 'subject-1');
    expect(await sync()).toMatchObject({ checked: 1 });
    expect(await sync()).toMatchObject({ checked: 0 });
    h.now.value = new Date(h.now.value.getTime() + 25 * 60 * 60 * 1000);
    expect(await sync()).toMatchObject({ checked: 1 });
    expect(h.home.asked).toEqual(['subject-1', 'subject-1']);
  });

  it('asks again only after the whole interval has passed', async () => {
    await createMailbox('jan.kowalski', 'subject-1');
    await sync();
    const start = h.now.value.getTime();
    h.now.value = new Date(start + 24 * 60 * 60 * 1000 - 60 * 1000);
    expect(await sync()).toMatchObject({ checked: 0 });
    h.now.value = new Date(start + 24 * 60 * 60 * 1000 + 60 * 1000);
    expect(await sync()).toMatchObject({ checked: 1 });
  });

  it('counts a refusal other than a legal hold as a failure', async () => {
    const { DomainProblem } = await import('../problem.js');
    await createMailbox('jan.kowalski', 'subject-1');
    h.home.bySubject = () => Promise.reject(new DomainProblem(502, 'home-unavailable', 'Home failed'));
    expect(await sync()).toEqual({ checked: 0, removed: 0, held: 0, failed: 1 });
  });

  it('checks at most a batch of accounts per run, oldest check first', async () => {
    await h.app.close();
    h = await createHarness({ ACCOUNT_SYNC_BATCH_SIZE: '2' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    for (const subject of ['subject-a', 'subject-b', 'subject-c']) await createMailbox(subject, subject);
    expect(await sync()).toMatchObject({ checked: 2 });
    expect(await sync()).toMatchObject({ checked: 1 });
    h.now.value = new Date(h.now.value.getTime() + 25 * 60 * 60 * 1000);
    expect(await sync()).toMatchObject({ checked: 2 });
    expect(new Set(h.home.asked.slice(0, 3))).toEqual(new Set(['subject-a', 'subject-b', 'subject-c']));
  });

  it('keeps every mailbox while one of them is under legal hold and counts Home failures', async () => {
    const held = await createMailbox('jan.kowalski', 'subject-3');
    await createMailbox('jan.nowak', 'subject-3');
    await api().put(`/v1/mailboxes/${held.id}/legal-hold`).set(h.auth).send({ enabled: true }).expect(200);
    h.home.deleted.add('subject-3');
    expect(await sync()).toEqual({ checked: 0, removed: 0, held: 1, failed: 0 });
    const left = await api().get('/v1/mailboxes').query({ owner: 'subject-3' }).set(h.auth).expect(200);
    expect(left.body).toHaveLength(2);

    await createMailbox('anna.nowak', 'subject-5');
    h.home.failing = true;
    expect(await sync()).toEqual({ checked: 0, removed: 0, held: 0, failed: 1 });
    h.home.failing = false;
    expect(await sync()).toEqual({ checked: 1, removed: 0, held: 0, failed: 0 });
  });
});

describe('self-service mailboxes (Account Center)', () => {
  async function selfHarness() {
    await h.app.close();
    h = await createHarness({ SELF_SERVICE_DOMAINS: 'Example.com', SELF_SERVICE_MAX_MAILBOXES: '2' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  }
  const as = (subject: string, scope = 'nexus.mail') => ({
    authorization: `Bearer ${userToken(subject, scope)}`,
  });
  /** Records the person's first use of Nexus Mail and moves past the new-account period. */
  async function knownFor8Days(subject: string) {
    await api()
      .post('/v1/me/mailboxes')
      .set(as(subject))
      .send({ localPart: 'nope', domain: 'example.net' })
      .expect(403);
    h.now.value = new Date(h.now.value.getTime() + 8 * 24 * 60 * 60 * 1000);
  }

  it('lets a person check, create and list their own mailboxes up to the limit', async () => {
    await selfHarness();
    await knownFor8Days('u-ewa');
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

  it('allows a single mailbox during the first days of using Nexus Mail', async () => {
    await selfHarness();
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-new'))
      .send({ localPart: 'first', domain: 'example.com' })
      .expect(201);
    const second = await api()
      .post('/v1/me/mailboxes')
      .set(as('u-new'))
      .send({ localPart: 'second', domain: 'example.com' })
      .expect(409);
    expect(second.body).toMatchObject({ limit: 1, newAccount: true });
    h.now.value = new Date(h.now.value.getTime() + 24 * 60 * 60 * 1000);
    const dayLater = await api()
      .post('/v1/me/mailboxes')
      .set(as('u-new'))
      .send({ localPart: 'second', domain: 'example.com' })
      .expect(409);
    expect(dayLater.body).toMatchObject({ newAccount: true });
    h.now.value = new Date(h.now.value.getTime() + 6 * 24 * 60 * 60 * 1000);
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-new'))
      .send({ localPart: 'second', domain: 'example.com' })
      .expect(201);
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
    const otherScope = await api().get('/v1/me/mailboxes').set(as('u-ewa', 'nexus.sync')).expect(401);
    expect(otherScope.body.type).toContain('unauthorized');
    // A person's token is not a service token.
    await api().get('/v1/mailboxes?owner=u-ewa').set(as('u-ewa')).expect(401);
  });
});
