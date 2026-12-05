// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/domains-verification-retries.test.ts
// Responsibility:   Implements domains-verification-retries.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { generateMailZone } from '@nexus-mail/dns-zone';
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';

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

const stages = async (domain: string) =>
  ((await api().get(`/v1/domains/${domain}`).set(h.auth).expect(200)).body.dkim as { stage: string }[]).map(
    (key) => key.stage,
  );

describe('verifying a customer domain again after an attempt that stopped half way', () => {
  beforeEach(async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'customer.example' }).expect(201);
    await publishAll('customer.example');
  });

  it('goes on when the mail server already serves the domain from the earlier attempt', async () => {
    await h.stalwart.createDomain('customer.example');
    h.stalwart.failNext = new StalwartError('Could not create x:Domain', 'primaryKeyViolation', 409);
    const verified = await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(verified.body.ready).toBe(true);
    expect(await stages('customer.example')).toEqual(['pending', 'pending']);
  });

  it('stops, leaving the domain unverified, when serving it fails for another reason', async () => {
    h.stalwart.failNext = new StalwartError('Mail server down', 'http', 500);
    await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(502);
    const view = await api().get('/v1/domains/customer.example').set(h.auth).expect(200);
    expect(view.body).toMatchObject({ verified: false, dkim: [] });
  });

  it('does not create a second pair of keys when the earlier attempt created some', async () => {
    const original = h.stalwart.createDkimKey.bind(h.stalwart);
    let calls = 0;
    h.stalwart.createDkimKey = (input) => {
      calls += 1;
      if (calls === 2) return Promise.reject(new StalwartError('Mail server down', 'http', 500));
      return original(input);
    };
    await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(502);
    expect(await stages('customer.example')).toEqual(['pending']);

    h.stalwart.createDkimKey = original;
    // The required records now include the one of the key that was created, and the customer publishes it.
    const dns = await api().get('/v1/domains/customer.example/dns').set(h.auth).expect(200);
    h.dns.publish(
      (dns.body.records as ReturnType<typeof generateMailZone>)
        .filter((entry) => entry.purpose === 'dkim')
        .map((entry) => entry.record),
    );
    const verified = await api().post('/v1/domains/customer.example/verify').set(h.auth).expect(200);
    expect(verified.body.ready).toBe(true);
    expect(await stages('customer.example')).toEqual(['pending']);
    expect(h.stalwart.dkim.size).toBe(1);
  });
});

describe('the periodic DKIM job', () => {
  it('counts a domain whose rotation step failed and still finishes the run', async () => {
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    await api().post('/v1/domains/example.com/dkim/rotate').set(h.auth).expect(200);
    await publishAll('example.com');
    h.stalwart.failNext = new StalwartError('Mail server down', 'http', 500);
    const failed = await api().post('/v1/domains/maintenance/advance-dkim').set(h.auth).expect(200);
    expect(failed.body).toEqual({ domains: 1, failed: 1 });
    expect(await stages('example.com')).toEqual(['active', 'pending', 'active', 'pending']);

    const retried = await api().post('/v1/domains/maintenance/advance-dkim').set(h.auth).expect(200);
    expect(retried.body).toEqual({ domains: 1, failed: 0 });
    expect(await stages('example.com')).toEqual(['retiring', 'active', 'retiring', 'active']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
