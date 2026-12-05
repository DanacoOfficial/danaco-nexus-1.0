// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/service-accounts/service-accounts.test.ts
// Responsibility:   Implements service-accounts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createHarness,
  HOME_EVENT_SECRET,
  HOME_SERVICE_TOKEN,
  type Harness,
} from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const home = { authorization: `Bearer ${HOME_SERVICE_TOKEN}` };
const events = { 'x-nexus-sekret': HOME_EVENT_SECRET };
const SUB = '6f1c2a54-7d6e-4a52-9d3b-0c1f4e8b9a10';

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

const sync = async () =>
  (await api().post('/v1/mailboxes/maintenance/sync-accounts').set(h.auth).expect(200)).body as {
    checked: number;
    removed: number;
    held: number;
    failed: number;
  };

const createFor = (sub: string, body: Record<string, unknown>) =>
  api().post(`/v1/service/accounts/${sub}/mailbox`).set(home).send(body);

describe('personal mailbox for a Nexus Home account', () => {
  it('creates <nazwa>@domain without a quota, a throttle list or a probation period', async () => {
    const created = await createFor(SUB, { nazwa: 'Ewa.Nowak', nazwa_wyswietlana: 'Ewa Nowak' }).expect(201);
    expect(created.body).toEqual({ id: expect.any(String), adres: 'ewa.nowak@example.com', sub: SUB });
    const mailbox = await api().get(`/v1/mailboxes/${created.body.id}`).set(h.auth).expect(200);
    expect(mailbox.body).toMatchObject({ ownerSubject: SUB, quotaBytes: 0, kind: 'user' });
    expect(h.stalwart.lookup.size).toBe(0);
    const mine = await api().get('/v1/mailboxes').query({ owner: SUB }).set(h.auth).expect(200);
    expect(mine.body).toHaveLength(1);
  });

  it('is idempotent per account: the same name answers 200, another name 409', async () => {
    const first = await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    const again = await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(200);
    expect(again.body).toEqual(first.body);
    const other = await createFor(SUB, { nazwa: 'ewa.inna' }).expect(409);
    expect(other.body.type).toContain('konto_ma_skrzynke');
    expect(h.stalwart.accounts.size).toBe(1);
  });

  it('creates one mailbox when the same request arrives twice at once', async () => {
    const [a, b] = await Promise.all([
      createFor(SUB, { nazwa: 'ewa.nowak' }),
      createFor(SUB, { nazwa: 'ewa.nowak' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(h.stalwart.accounts.size).toBe(1);
  });

  it('refuses a name that belongs to someone else (409) and one that breaks the rules (422)', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    const taken = await createFor(randomUUID(), { nazwa: 'ewa.nowak' }).expect(409);
    expect(taken.body.type).toContain('adres_zajety');
    const reserved = await createFor(randomUUID(), { nazwa: 'postmaster' }).expect(409);
    expect(reserved.body.type).toContain('adres_zajety');
    const malformed = await createFor(randomUUID(), { nazwa: 'ewa nowak' }).expect(422);
    expect(malformed.body.type).toContain('nazwa_niezgodna');
    await createFor(randomUUID(), { nazwa: 'ab' }).expect(400);
    await createFor(randomUUID(), { nazwa: 'ewa.dluga', inne: 1 }).expect(400);
  });

  it('answers only to the service token of Home', async () => {
    await api().post(`/v1/service/accounts/${SUB}/mailbox`).send({ nazwa: 'ewa.nowak' }).expect(401);
    await api()
      .post(`/v1/service/accounts/${SUB}/mailbox`)
      .set(h.auth)
      .send({ nazwa: 'ewa.nowak' })
      .expect(401);
    await api()
      .post(`/v1/service/accounts/${SUB}/mailbox`)
      .set({ authorization: 'Bearer wrong' })
      .send({ nazwa: 'ewa.nowak' })
      .expect(401);
    await api()
      .post(`/v1/service/accounts/${SUB}/mailbox`)
      .set(events)
      .send({ nazwa: 'ewa.nowak' })
      .expect(401);
    // The token of Home opens nothing else.
    await api().get('/v1/mailboxes').query({ owner: SUB }).set(home).expect(401);
    expect(h.stalwart.accounts.size).toBe(0);
  });
});

describe('account events of Nexus Home', () => {
  const send = (body: Record<string, unknown>, headers: Record<string, string> = events) =>
    api().post('/wewnetrzne/zdarzenia-konta').set(headers).send(body);
  const deleted = (sub = SUB) => ({
    id: randomUUID(),
    zdarzenie: 'konto_usuniete',
    sub,
    czas: '2026-10-12T10:00:00Z',
  });

  it('removes everything of a deleted account at once, the audit log included', async () => {
    const created = await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    const other = await createFor(randomUUID(), { nazwa: 'jan.inny' }).expect(201);
    await api()
      .put(`/v1/mailboxes/${created.body.id}/aliases`)
      .set(h.auth)
      .send({ aliases: ['ewa.biuro'] })
      .expect(200);
    h.stalwart.queue.push({
      id: 'q-1',
      returnPath: 'ewa.biuro@example.com',
      size: 10,
      createdAt: '2026-10-12T09:00:00Z',
      nextRetry: null,
      recipients: { 'x@remote.example': {} },
    });
    h.stalwart.queue.push({
      id: 'q-2',
      returnPath: 'jan.inny@example.com',
      size: 10,
      createdAt: '2026-10-12T09:00:00Z',
      nextRetry: null,
      recipients: { 'y@remote.example': {} },
    });
    await h.pool.query(
      `INSERT INTO push_devices (id, owner_subject, platform, token, device_client_id, secret_hash)
       VALUES ($1, $2, 'android', 'tok', 'dev-1', 'hash')`,
      [randomUUID(), SUB],
    );
    await h.pool.query(
      "INSERT INTO wkd_keys (address, domain, hash, owner_subject, public_key) VALUES ('ewa.nowak@example.com', 'example.com', 'hash', $1, 'k')",
      [SUB],
    );
    await h.pool.query('INSERT INTO booking_grants (owner_subject) VALUES ($1)', [SUB]);
    await h.pool.query(
      "INSERT INTO message_trace (at, event, sender, recipient) VALUES (now(), 'delivery.delivered', 'ewa.nowak@example.com', 'z@remote.example'), (now(), 'delivery.delivered', 'jan.inny@example.com', 'z@remote.example')",
    );
    await h.pool.query(
      "INSERT INTO security_events (at, event, account) VALUES (now(), 'auth.failed', 'ewa.nowak')",
    );

    const done = await send(deleted()).expect(200);
    expect(done.body).toMatchObject({ wykonano: true });

    expect([...h.stalwart.accounts.keys()]).toEqual([other.body.id]);
    expect(h.stalwart.queue.map((message) => message.id)).toEqual(['q-2']);
    for (const table of [
      'push_devices',
      'wkd_keys',
      'booking_grants',
      'mail_accounts',
      'external_accounts',
    ]) {
      expect(
        (
          await h.pool.query(
            `SELECT * FROM ${table} WHERE ${table === 'mail_accounts' ? 'subject' : 'owner_subject'} = $1`,
            [SUB],
          )
        ).rows,
      ).toEqual([]);
    }
    expect((await h.pool.query('SELECT sender FROM message_trace')).rows).toEqual([
      { sender: 'jan.inny@example.com' },
    ]);
    expect((await h.pool.query('SELECT * FROM security_events')).rows).toEqual([]);
    const audit = await h.pool.query<{ actor: string; action: string; target: string }>(
      "SELECT actor, action, target FROM audit_log WHERE target LIKE '%ewa%' OR actor = $1 OR action = 'account.purge'",
      [SUB],
    );
    expect(audit.rows).toEqual([{ actor: 'home', action: 'account.purge', target: 'account' }]);
    expect((await api().get('/v1/mailboxes').query({ owner: SUB }).set(h.auth).expect(200)).body).toEqual([]);
  });

  it('is idempotent: a repeated event finds nothing left and still answers 200', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    const event = deleted();
    await send(event).expect(200);
    await send(event).expect(200);
    expect(h.stalwart.accounts.size).toBe(0);
    await send(deleted(randomUUID())).expect(200);
  });

  it('keeps the address reserved after the deletion', async () => {
    const created = await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    await send(deleted()).expect(200);
    expect(h.stalwart.accounts.has(created.body.id)).toBe(false);
    const again = await createFor(randomUUID(), { nazwa: 'ewa.nowak' }).expect(409);
    expect(again.body.type).toContain('adres_zajety');
  });

  it('removes all but the mailbox under legal hold, answers 409 until the hold is lifted, then removes it', async () => {
    const created = await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    await api()
      .put(`/v1/mailboxes/${created.body.id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: true })
      .expect(200);
    await h.pool.query(
      `INSERT INTO push_devices (id, owner_subject, platform, token, device_client_id, secret_hash)
       VALUES ($1, $2, 'android', 'tok', 'dev-1', 'hash')`,
      [randomUUID(), SUB],
    );
    await h.pool.query(
      "INSERT INTO wkd_keys (address, domain, hash, owner_subject, public_key) VALUES ('ewa.nowak@example.com', 'example.com', 'hash', $1, 'k')",
      [SUB],
    );
    await h.pool.query('INSERT INTO booking_grants (owner_subject) VALUES ($1)', [SUB]);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const refused = await send(deleted()).expect(409);
      expect(refused.body.type).toContain('legal-hold');
    }

    // The mailbox stays with its mail; what belongs to the other functions of the account is gone.
    expect(h.stalwart.accounts.has(created.body.id)).toBe(true);
    for (const table of ['push_devices', 'wkd_keys', 'booking_grants']) {
      expect((await h.pool.query(`SELECT * FROM ${table} WHERE owner_subject = $1`, [SUB])).rows).toEqual([]);
    }
    expect(
      (await api().get('/v1/mailboxes').query({ owner: SUB }).set(h.auth).expect(200)).body,
    ).toHaveLength(1);
    // Nothing was removed, so the repeats left no record.
    expect((await h.pool.query("SELECT * FROM audit_log WHERE action = 'account.purge'")).rows).toEqual([]);

    await api()
      .put(`/v1/mailboxes/${created.body.id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: false })
      .expect(200);
    await send(deleted()).expect(200);
    expect(h.stalwart.accounts.size).toBe(0);
    const again = await createFor(randomUUID(), { nazwa: 'ewa.nowak' }).expect(409);
    expect(again.body.type).toContain('adres_zajety');
  });

  it('gives the address back to the pool when its reservation ends', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    await send(deleted()).expect(200);
    expect((await h.pool.query('SELECT address FROM released_addresses')).rows).toHaveLength(1);
    await sync();
    expect((await h.pool.query('SELECT address FROM released_addresses')).rows).toHaveLength(1);
    h.now.value = new Date(h.now.value.getTime() + 366 * 24 * 60 * 60 * 1000);
    await sync();
    expect((await h.pool.query('SELECT address FROM released_addresses')).rows).toEqual([]);
    await createFor(randomUUID(), { nazwa: 'ewa.nowak' }).expect(201);
  });

  it('leaves the mailbox and its mail when data above the free plan is to be removed', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    const done = await send({
      id: randomUUID(),
      zdarzenie: 'dane_ponad_plan_do_usuniecia',
      sub: SUB,
      czas: '2026-10-12T10:00:00Z',
      plan_docelowy: 'free',
      limity: { przestrzen_mb: 0 },
    }).expect(200);
    expect(done.body).toMatchObject({ wykonano: true });
    expect(h.stalwart.accounts.size).toBe(1);
    expect(
      (await api().get('/v1/mailboxes').query({ owner: SUB }).set(h.auth).expect(200)).body,
    ).toHaveLength(1);
  });

  it('refuses a wrong or missing secret (401) and an unknown or incomplete event (422)', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    await send(deleted(), {}).expect(401);
    await send(deleted(), { 'x-nexus-sekret': 'wrong' }).expect(401);
    await send(deleted(), home).expect(401);
    await send({ ...deleted(), zdarzenie: 'inne' }).expect(422);
    await send({ zdarzenie: 'konto_usuniete', sub: SUB }).expect(422);
    await send({ ...deleted(), id: 'not-a-uuid' }).expect(422);
    expect(h.stalwart.accounts.size).toBe(1);
  });
});

describe('name check and removal of an unsaved account for Home', () => {
  const check = (nazwa: string) =>
    api()
      .get(`/v1/service/addresses/${encodeURIComponent(nazwa)}`)
      .set(home);

  it('answers { dostepny, powod } from the rules of the address policy', async () => {
    expect((await check('Ewa.Nowak').expect(200)).body).toEqual({ dostepny: true, powod: null });
    expect((await check('ab').expect(200)).body).toEqual({ dostepny: false, powod: 'too-short' });
    expect((await check('postmaster').expect(200)).body).toEqual({ dostepny: false, powod: 'reserved' });
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    expect((await check('ewa.nowak').expect(200)).body).toEqual({ dostepny: false, powod: 'taken' });
    await api().get('/v1/service/addresses/ewa.nowak').set(h.auth).expect(401);
  });

  it('removes a freshly created mailbox when Home does not save the account', async () => {
    await createFor(SUB, { nazwa: 'ewa.nowak' }).expect(201);
    await api().delete(`/v1/service/accounts/${SUB}`).set(home).expect(204);
    await api().delete(`/v1/service/accounts/${SUB}`).set(home).expect(204);
    expect(h.stalwart.accounts.size).toBe(0);
    // A mailbox that never held mail is not reserved: the same name is free again for the retried registration.
    await createFor(randomUUID(), { nazwa: 'ewa.nowak' }).expect(201);
    await api().delete(`/v1/service/accounts/${SUB}`).set(h.auth).expect(401);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
