// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/rate-limit/rate-limit.test.ts
// Responsibility:   Implements rate-limit.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import { RATE_RULES } from './request-limiter.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

afterEach(async () => {
  await h.app.close();
});

describe('limit of the mail-token exchange', () => {
  it('refuses the request after the points of a person with 429 and Retry-After, and reopens with the window', async () => {
    h = await createHarness();
    for (let call = 0; call < RATE_RULES.mailToken.points; call += 1) {
      const response = await api().post('/v1/me/mail-token').set(as('jan'));
      expect(response.status).not.toBe(429);
    }
    const refused = await api().post('/v1/me/mail-token').set(as('jan')).expect(429);
    expect(refused.headers['content-type']).toContain('application/problem+json');
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect(refused.body).toMatchObject({ status: 429, type: expect.stringContaining('rate-limited') });

    // Another person is not affected by the first one's flood.
    expect((await api().post('/v1/me/mail-token').set(as('ewa'))).status).not.toBe(429);

    h.now.value = new Date(h.now.value.getTime() + (RATE_RULES.mailToken.windowSeconds + 1) * 1000);
    expect((await api().post('/v1/me/mail-token').set(as('jan'))).status).not.toBe(429);
  });
});

describe('limit of rejected tokens', () => {
  it('counts failures of one address, and the address is the one the gateway saw, not the client-written entry', async () => {
    h = await createHarness({ TRUSTED_PROXY_HOPS: '1' });
    const bad = (forwardedFor: string) =>
      api()
        .get('/v1/me/mailboxes')
        .set('authorization', 'Bearer not-a-token')
        .set('x-forwarded-for', forwardedFor);
    for (let call = 0; call < RATE_RULES.badToken.points; call += 1) {
      // The client varies its own entry on every call; the gateway's entry stays the same.
      await bad(`10.0.0.${call}, 198.51.100.7`).expect(401);
    }
    await bad('10.9.9.9, 198.51.100.7').expect(429);
    // Another address behind the same gateway still gets its answer.
    await bad('10.9.9.9, 198.51.100.8').expect(401);
  });
});

describe('limit of the public documents', () => {
  it('refuses autoconfiguration requests of one address after the points', async () => {
    h = await createHarness({ TRUSTED_PROXY_HOPS: '1' });
    for (let call = 0; call < RATE_RULES.discovery.points; call += 1) {
      const response = await api()
        .get('/mail/config-v1.1.xml')
        .set('host', 'autoconfig.unknown.example')
        .set('x-forwarded-for', '198.51.100.20');
      expect(response.status).toBe(404);
    }
    await api()
      .get('/mail/config-v1.1.xml')
      .set('host', 'autoconfig.unknown.example')
      .set('x-forwarded-for', '198.51.100.20')
      .expect(429);
  });

  it('leaves the user-info endpoint of the issuer unlimited: the mail server asks it for every request', async () => {
    h = await createHarness();
    for (let call = 0; call < 30; call += 1) await api().get('/mail-tokens/userinfo').expect(401);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
