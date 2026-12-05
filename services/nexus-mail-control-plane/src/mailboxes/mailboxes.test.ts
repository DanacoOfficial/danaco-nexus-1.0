// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/mailboxes.test.ts
// Responsibility:   Implements mailboxes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

  it('creates a mailbox on the mail server without a quota or a throttle list and with audit', async () => {
    const mailbox = await createMailbox();
    expect(mailbox).toMatchObject({
      address: 'jan.kowalski@example.com',
      kind: 'user',
      ownerSubject: 'user-1',
      quotaBytes: 0,
      suspended: false,
      aliases: [],
    });
    expect(mailbox).not.toHaveProperty('probationUntil');
    expect(h.stalwart.lookup.size).toBe(0);
    expect(h.stalwart.reloads).toBe(0);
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

  it('deletes a mailbox without touching any lookup list', async () => {
    const mailbox = await createMailbox();
    await api().delete(`/v1/mailboxes/${mailbox.id}`).set(h.auth).expect(204);
    expect(h.stalwart.lookup.size).toBe(0);
    expect(h.stalwart.reloads).toBe(0);
  });

  it('changes suspension and legal hold', async () => {
    const { id } = await createMailbox();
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
    // The entries naming the deleted mailboxes go too; only the neutral record of the removal stays.
    const audit = await h.pool.query<{ actor: string; action: string; target: string }>(
      "SELECT actor, action, target FROM audit_log WHERE action IN ('mailbox.delete', 'account.purge')",
    );
    expect(audit.rows).toEqual([{ actor: 'account-sync', action: 'account.purge', target: 'account' }]);
    const details = await h.pool.query<{ details: { mailboxes: number } }>(
      "SELECT details FROM audit_log WHERE action = 'account.purge'",
    );
    expect(details.rows[0]?.details.mailboxes).toBe(2);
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
    // example.com stays for the other mailbox but has no owner any more, so the sync does not find the account again.
    expect(owners.rows).toEqual([]);
    expect(await sync()).toMatchObject({ checked: 0, failed: 0 });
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

  it('removes the mailboxes of a deleted account but the one under legal hold, and counts Home failures', async () => {
    const held = await createMailbox('jan.kowalski', 'subject-3');
    await createMailbox('jan.nowak', 'subject-3');
    await api().put(`/v1/mailboxes/${held.id}/legal-hold`).set(h.auth).send({ enabled: true }).expect(200);
    h.home.deleted.add('subject-3');
    expect(await sync()).toEqual({ checked: 0, removed: 1, held: 1, failed: 0 });
    const left = await api().get('/v1/mailboxes').query({ owner: 'subject-3' }).set(h.auth).expect(200);
    expect(left.body.map((mailbox: { id: string }) => mailbox.id)).toEqual([held.id]);

    await createMailbox('anna.nowak', 'subject-5');
    h.home.failing = true;
    expect(await sync()).toEqual({ checked: 0, removed: 0, held: 0, failed: 1 });
    h.home.failing = false;
    expect(await sync()).toEqual({ checked: 1, removed: 0, held: 0, failed: 0 });
  });
});

describe('mailboxes of a person (Account Center)', () => {
  async function selfHarness() {
    await h.app.close();
    h = await createHarness({ SELF_SERVICE_DOMAINS: 'Example.com' });
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  }
  const as = (subject: string, scope = 'nexus.mail') => ({
    authorization: `Bearer ${userToken(subject, scope)}`,
  });

  it('lists only the mailboxes of the person and gives them no way to create one', async () => {
    await selfHarness();
    await createMailbox('ewa', 'u-ewa');
    const mine = await api().get('/v1/me/mailboxes').set(as('u-ewa')).expect(200);
    expect(mine.body.map((mailbox: { address: string }) => mailbox.address)).toEqual(['ewa@example.com']);
    expect((await api().get('/v1/me/mailboxes').set(as('u-other')).expect(200)).body).toEqual([]);
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-new'))
      .send({ localPart: 'first', domain: 'example.com' })
      .expect(404);
    await api()
      .get('/v1/me/mailboxes/availability?localPart=Ewa&domain=example.com')
      .set(as('u-ewa'))
      .expect(404);
    await api().get('/v1/me/captcha').set(as('u-ewa')).expect(404);
  });

  it('lets a person manage aliases of their own mailbox only', async () => {
    await selfHarness();
    const { id } = await createMailbox('ewa', 'u-ewa');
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

  it('refuses missing or wrong tokens and service tokens', async () => {
    await selfHarness();
    await api().get('/v1/me/mailboxes').expect(401);
    await api().get('/v1/me/mailboxes').set({ authorization: 'Bearer not-a-jwt' }).expect(401);
    await api().get('/v1/me/mailboxes').set(h.auth).expect(401);
    const otherScope = await api().get('/v1/me/mailboxes').set(as('u-ewa', 'nexus.sync')).expect(401);
    expect(otherScope.body.type).toContain('unauthorized');
    // A person's token is not a service token.
    await api().get('/v1/mailboxes?owner=u-ewa').set(as('u-ewa')).expect(401);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
