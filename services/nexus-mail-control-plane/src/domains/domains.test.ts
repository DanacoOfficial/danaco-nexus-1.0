// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/domains.test.ts
// Responsibility:   Implements domains.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { generateMailZone } from '@nexus-mail/dns-zone';
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import { nextSequence, selectorNames } from './dkim.js';

let h: Harness;

beforeEach(async () => {
  h = await createHarness();
});
afterEach(async () => {
  await h.app.close();
});

const api = () => request(h.app.getHttpServer());

async function publishAll(domain: string): Promise<void> {
  const { body } = await api().get(`/v1/domains/${domain}/dns`).set(h.auth).expect(200);
  h.dns.publish((body.records as ReturnType<typeof generateMailZone>).map((entry) => entry.record));
}

describe('domains', () => {
  it('rejects calls without a valid service token', async () => {
    const response = await api().get('/v1/domains').expect(401);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toMatchObject({ status: 401, type: expect.stringContaining('unauthorized') });
    await api()
      .get('/v1/domains')
      .set({ authorization: `Bearer ${'x'.repeat(40)}` })
      .expect(401);
    await api().get('/v1/domains').set({ authorization: 'Basic abc' }).expect(401);
  });

  it('rejects a malformed actor header', async () => {
    await api().get('/v1/domains').set(h.auth).set('x-nexus-actor', 'bad actor!').expect(400);
  });

  it('creates a system domain that is verified and signs at once', async () => {
    const { body } = await api()
      .post('/v1/domains')
      .set(h.auth)
      .set('x-nexus-actor', 'admin@example.com')
      .send({ name: 'Example.COM.' })
      .expect(201);
    expect(body).toMatchObject({ name: 'example.com', kind: 'system', verified: true });
    expect(body.dkim).toEqual([
      { selector: 'nm202609e', algorithm: 'ed25519-sha256', stage: 'active' },
      { selector: 'nm202609r', algorithm: 'rsa-sha256', stage: 'active' },
    ]);
    expect([...h.stalwart.dkim.values()].map((key) => key.stage)).toEqual(['active', 'active']);
    const list = await api().get('/v1/domains').set(h.auth).expect(200);
    expect(list.body).toHaveLength(1);
    const audit = await h.pool.query<{ actor: string; action: string }>(
      'SELECT actor, action FROM audit_log',
    );
    expect(audit.rows).toEqual([{ actor: 'admin@example.com', action: 'domain.create' }]);
  });

  it('adopts a system domain the mail server already serves and gives it keys when it has none', async () => {
    h.stalwart.domains.set('example.com', 'd-served');
    h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
    const { body } = await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    expect(body).toMatchObject({ name: 'example.com', kind: 'system', verified: true });
    expect(body.dkim).toHaveLength(2);
    expect(h.stalwart.dkim.size).toBe(2);
    const audit = await h.pool.query<{ details: Record<string, unknown> }>('SELECT details FROM audit_log');
    expect(audit.rows).toEqual([{ details: { organizationId: null, adopted: true } }]);
  });

  it('does not adopt a customer domain the mail server already serves', async () => {
    h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
    await api().post('/v1/domains').set(h.auth).send({ name: 'customer.example' }).expect(409);
    const list = await api().get('/v1/domains').set(h.auth).expect(200);
    expect(list.body).toEqual([]);
  });

  it('refuses duplicates and invalid names', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const duplicate = await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(409);
    expect(duplicate.body.type).toContain('domain-exists');
    const invalid = await api().post('/v1/domains').set(h.auth).send({ name: 'not a domain' }).expect(400);
    expect(invalid.body.type).toContain('invalid-domain');
    const schema = await api().post('/v1/domains').set(h.auth).send({ name: 5 }).expect(400);
    expect(schema.body.errors[0].pointer).toBe('/name');
    await api().get('/v1/domains/missing.example').set(h.auth).expect(404);
  });

  it('verifies a customer domain from its DNS records before serving it and activating its keys', async () => {
    const created = await api()
      .post('/v1/domains')
      .set(h.auth)
      .send({ name: 'customer.example' })
      .expect(201);
    expect(created.body).toMatchObject({ kind: 'customer', verified: false, dkim: [] });
    // An unverified domain is not local to the mail server: mail for it keeps its real route.
    expect(h.stalwart.domains.has('customer.example')).toBe(false);

    const dns = await api().get('/v1/domains/customer.example/dns').set(h.auth).expect(200);
    expect(dns.body.zoneFile).toContain('nexus-mail-verification=');
    expect(dns.body.records.some((entry: { purpose: string }) => entry.purpose === 'ownership')).toBe(true);

    const missing = await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(missing.body.ready).toBe(false);
    expect(
      missing.body.checks.find((check: { purpose: string }) => check.purpose === 'ownership').status,
    ).toBe('missing');
    await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'jan', domain: 'customer.example', ownerSubject: 'u1' })
      .expect(409);

    await publishAll('customer.example');
    const verified = await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(verified.body.ready).toBe(true);
    expect(h.stalwart.domains.has('customer.example')).toBe(true);
    const owned = await api().get('/v1/domains/customer.example').set(h.auth).expect(200);
    expect(owned.body.verified).toBe(true);
    expect(owned.body.dkim.map((key: { stage: string }) => key.stage)).toEqual(['pending', 'pending']);

    // The keys sign once their records are published and checked again.
    const zone = await api().get('/v1/domains/customer.example/dns').set(h.auth).expect(200);
    h.dns.publish(
      (zone.body.records as ReturnType<typeof generateMailZone>)
        .filter((entry) => entry.purpose === 'dkim')
        .map((entry) => entry.record),
    );
    await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    const view = await api().get('/v1/domains/customer.example').set(h.auth).expect(200);
    expect(view.body.dkim.map((key: { stage: string }) => key.stage)).toEqual(['active', 'active']);
    // A further verification changes nothing.
    await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(h.stalwart.dkim.size).toBe(2);
  });

  it('refuses a customer domain the mail server already serves and removes an unverified one', async () => {
    await h.stalwart.createDomain('served.example');
    const served = await api().post('/v1/domains').set(h.auth).send({ name: 'served.example' }).expect(409);
    expect(served.body.type).toContain('domain-exists');
    await api().post('/v1/domains').set(h.auth).send({ name: 'gmail.com' }).expect(201);
    expect(h.stalwart.domains.has('gmail.com')).toBe(false);
    await api().delete('/v1/domains/gmail.com').set(h.auth).expect(204);
    expect((await api().get('/v1/domains').set(h.auth).expect(200)).body).toEqual([]);
  });

  it('reports resolver failures as check errors', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'customer.example' }).expect(201);
    h.dns.failing = true;
    const result = await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(result.body.ready).toBe(false);
    expect(result.body.checks[0]).toMatchObject({ status: 'error', detail: 'resolver timeout' });
  });

  it('rotates DKIM keys once the new records are published and withdraws the old ones later', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const rotating = await api().post('/v1/domains/example.com/dkim/rotate').set(h.auth).expect(200);
    expect(
      rotating.body.dkim.map((key: { selector: string; stage: string }) => `${key.selector}:${key.stage}`),
    ).toEqual(['nm202609e:active', 'nm202609e-1:pending', 'nm202609r:active', 'nm202609r-1:pending']);
    await api().post('/v1/domains/example.com/dkim/rotate').set(h.auth).expect(409);

    // Not published yet: nothing moves.
    const waiting = await api().post('/v1/domains/example.com/dkim/advance').set(h.auth).expect(200);
    expect(waiting.body.dkim.filter((key: { stage: string }) => key.stage === 'pending')).toHaveLength(2);

    await publishAll('example.com');
    // The periodic job advances every verified domain; the unverified one is skipped.
    await api().post('/v1/domains').set(h.auth).send({ name: 'customer.example' }).expect(201);
    const job = await api().post('/v1/domains/maintenance/advance-dkim').set(h.auth).expect(200);
    expect(job.body).toEqual({ domains: 1, failed: 0 });
    await api().post('/v1/domains/maintenance/advance-dkim').expect(401);
    const promoted = await api().get('/v1/domains/example.com').set(h.auth).expect(200);
    expect(
      promoted.body.dkim.map((key: { selector: string; stage: string }) => `${key.selector}:${key.stage}`),
    ).toEqual(['nm202609e:retiring', 'nm202609e-1:active', 'nm202609r:retiring', 'nm202609r-1:active']);

    h.now.value = new Date(h.now.value.getTime() + 24 * 60 * 60 * 1000);
    const early = await api().post('/v1/domains/example.com/dkim/advance').set(h.auth).expect(200);
    expect(early.body.dkim).toHaveLength(4);

    h.now.value = new Date(h.now.value.getTime() + 7 * 24 * 60 * 60 * 1000);
    const withdrawn = await api().post('/v1/domains/example.com/dkim/advance').set(h.auth).expect(200);
    expect(withdrawn.body.dkim.map((key: { selector: string }) => key.selector)).toEqual([
      'nm202609e-1',
      'nm202609r-1',
    ]);
    expect(h.stalwart.dkim.size).toBe(2);
  });

  it('deletes only domains without mailboxes', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    const mailbox = await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'jan.kowalski', domain: 'example.com', ownerSubject: 'u1' })
      .expect(201);
    const blocked = await api().delete('/v1/domains/example.com').set(h.auth).expect(409);
    expect(blocked.body.type).toContain('domain-in-use');
    await api().delete(`/v1/mailboxes/${mailbox.body.id}`).set(h.auth).expect(204);
    await api().delete('/v1/domains/example.com').set(h.auth).expect(204);
    expect(h.stalwart.domains.size).toBe(0);
    expect(h.stalwart.dkim.size).toBe(0);
  });

  it('maps mail server failures to Problem Details without leaking upstream errors', async () => {
    const { StalwartError } = await import('@nexus-mail/stalwart-client');
    h.stalwart.failNext = new StalwartError('Mail server rejected the credentials', 'unauthorized', 401);
    const response = await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(502);
    expect(response.body).toMatchObject({
      title: 'Mail server unavailable',
      type: expect.stringContaining('unauthorized'),
    });
    expect(JSON.stringify(response.body)).not.toContain('credentials');
    h.stalwart.failNext = new StalwartError('Could not create x:Domain: exists', 'primaryKeyViolation', 409);
    const conflict = await api().post('/v1/domains').set(h.auth).send({ name: 'other.example' }).expect(409);
    expect(conflict.body.detail).toContain('exists');
  });
});

describe('dkim selectors', () => {
  it('skips selectors already used in the same month', () => {
    const now = new Date('2026-01-05T00:00:00Z');
    expect(selectorNames(now, 0)).toEqual({ rsa: 'nm202601r', ed25519: 'nm202601e' });
    expect(nextSequence(now, [])).toBe(0);
    expect(nextSequence(now, [{ selector: 'nm202601r' }, { selector: 'nm202601r-1' }])).toBe(2);
  });
});

describe('self-service custom domains (Account Center)', () => {
  const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

  it('adds a domain, shows the DNS wizard, verifies it and allows mailboxes there', async () => {
    await h.app.close();
    h = await createHarness({ SELF_SERVICE_MAX_DOMAINS: '1' });
    const created = await api()
      .post('/v1/me/domains')
      .set(as('u-ewa'))
      .send({ name: 'Nowak.Example' })
      .expect(201);
    expect(created.body).toMatchObject({ name: 'nowak.example', kind: 'customer', verified: false });
    await api().post('/v1/me/domains').set(as('u-ewa')).send({ name: 'druga.example' }).expect(409);
    await api().post('/v1/me/domains').set(as('u-other')).send({ name: 'example.com' }).expect(409);
    expect((await api().get('/v1/me/domains').set(as('u-ewa')).expect(200)).body).toMatchObject([
      { name: 'nowak.example' },
    ]);
    expect((await api().get('/v1/me/domains').set(as('u-other')).expect(200)).body).toEqual([]);

    const wizard = await api().get('/v1/me/domains/nowak.example/dns').set(as('u-ewa')).expect(200);
    expect(wizard.body.zoneFile).toContain('nowak.example');
    await api().get('/v1/me/domains/nowak.example/dns').set(as('u-other')).expect(404);
    h.dns.publish((wizard.body.records as ReturnType<typeof generateMailZone>).map((entry) => entry.record));
    const verified = await api().post('/v1/me/domains/nowak.example/verify').set(as('u-ewa')).expect(200);
    expect(verified.body).toMatchObject({ ready: true });
    await api().post('/v1/me/domains/nowak.example/verify').set(as('u-other')).expect(404);

    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-ewa'))
      .send({ localPart: 'ewa', domain: 'nowak.example' })
      .expect(404);
    await api()
      .post('/v1/me/mailboxes')
      .set(as('u-other'))
      .send({ localPart: 'intruz', domain: 'nowak.example' })
      .expect(404);

    await api().delete('/v1/me/domains/nowak.example').set(as('u-other')).expect(404);
  });

  it('removes a domain without mailboxes', async () => {
    await api().post('/v1/me/domains').set(as('u-ewa')).send({ name: 'pusta.example' }).expect(201);
    await api().delete('/v1/me/domains/pusta.example').set(as('u-ewa')).expect(204);
    expect((await api().get('/v1/me/domains').set(as('u-ewa')).expect(200)).body).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
