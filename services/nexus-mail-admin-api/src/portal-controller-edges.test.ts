// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/portal-controller-edges.test.ts
// Responsibility:   Implements portal-controller-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import type { Request } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, JsonLogger } from './bootstrap.js';
import { PortalController } from './portal.controller.js';
import type { PortalService } from './portal.service.js';
import { RATE_RULES, RequestLimiter, Throttled } from './rate-limit.js';
import { UpstreamError } from './upstream.js';

const ORG = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
const ACCOUNT = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';

function fakePortal() {
  return {
    me: vi.fn<PortalService['me']>(() => Promise.resolve([])),
    findAccount: vi.fn<PortalService['findAccount']>(() =>
      Promise.resolve({ id: ACCOUNT, status: 'active' }),
    ),
    securityEvents: vi.fn<PortalService['securityEvents']>(() => Promise.resolve([])),
  };
}

const verify = (token: string) => Promise.resolve(token === 'good' ? 'alice' : null);

let app: INestApplication | null = null;

async function start(options: { clock?: () => number; logger?: JsonLogger } = {}) {
  const portal = fakePortal();
  app = await createApp(
    {
      portal: portal as unknown as PortalService,
      verify,
      ...(options.clock ? { clock: options.clock } : {}),
    },
    options.logger ?? false,
  );
  await app.init();
  return { server: app.getHttpServer() as never, portal };
}

afterEach(async () => {
  vi.useRealTimers();
  await app?.close();
  app = null;
});

describe('refused tokens', () => {
  it('answers 429 with the time to wait once a client address has spent its failures', async () => {
    let now = 1_000_000;
    const { server } = await start({ clock: () => now });
    for (let attempt = 0; attempt < RATE_RULES.badToken.points; attempt += 1)
      expect((await request(server).get('/v1/me').set('authorization', 'Bearer bad')).status).toBe(401);

    const refused = await request(server).get('/v1/me').set('authorization', 'Bearer bad');
    expect(refused.status).toBe(429);
    expect(refused.headers['retry-after']).toBe('60');
    expect(refused.headers['content-type']).toContain('application/problem+json');
    expect(refused.headers['www-authenticate']).toBeUndefined();
    expect(JSON.parse(refused.text)).toEqual({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/rate-limited',
      title: 'Too Many Requests',
      status: 429,
      instance: '/v1/me',
      retryAfterSeconds: 60,
    });

    expect((await request(server).get('/v1/me').set('authorization', 'Bearer good')).status).toBe(200);
    now += 61_000;
    expect((await request(server).get('/v1/me').set('authorization', 'Bearer bad')).status).toBe(401);
  });

  it('counts a request without a client address under one shared key', async () => {
    const limiter = new RequestLimiter(() => 0);
    const controller = new PortalController(fakePortal() as unknown as PortalService, verify, limiter);
    const anonymous = { headers: {} } as Request;
    for (let attempt = 0; attempt < RATE_RULES.badToken.points; attempt += 1)
      await expect(controller.me(anonymous)).rejects.not.toBeInstanceOf(Throttled);
    await expect(controller.me(anonymous)).rejects.toBeInstanceOf(Throttled);
    expect(() => {
      limiter.assertOpen(RATE_RULES.badToken, 'unknown');
    }).toThrow(Throttled);
  });
});

describe('account lookup', () => {
  const route = `/v1/organizations/${ORG}/accounts/lookup`;

  it('passes the address to the portal and returns the account', async () => {
    const { server, portal } = await start();
    const found = await request(server)
      .get(`${route}?email=Ewa@Example.com`)
      .set('authorization', 'Bearer good');
    expect(found.status).toBe(200);
    expect(found.body).toEqual({ id: ACCOUNT, status: 'active' });
    expect(portal.findAccount).toHaveBeenCalledWith('alice', ORG, 'Ewa@Example.com');
  });

  it('refuses a missing or malformed address and an unknown organization before asking the portal', async () => {
    const { server, portal } = await start();
    const token = 'Bearer good';
    expect((await request(server).get(route).set('authorization', token)).status).toBe(400);
    expect(
      (await request(server).get(`${route}?email=not-an-address`).set('authorization', token)).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .get('/v1/organizations/x/accounts/lookup?email=a@b.example')
          .set('authorization', token)
      ).status,
    ).toBe(400);
    expect(portal.findAccount).not.toHaveBeenCalled();
  });

  it('reports an address Home does not know as not found', async () => {
    const { server, portal } = await start();
    portal.findAccount.mockRejectedValueOnce(new UpstreamError('home', 404));
    const missing = await request(server)
      .get(`${route}?email=ghost@example.com`)
      .set('authorization', 'Bearer good');
    expect(missing.status).toBe(404);
    expect(JSON.parse(missing.text)).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/upstream-rejected',
    });
  });
});

describe('security events', () => {
  it('asks for the last day by default and measures a missing start from the given end', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-05T12:00:00.000Z'));
    const { server, portal } = await start();
    const token = 'Bearer good';
    expect(
      (await request(server).get('/v1/platform/security-events').set('authorization', token)).status,
    ).toBe(200);
    expect(portal.securityEvents).toHaveBeenLastCalledWith('alice', {
      from: '2026-11-04T12:00:00.000Z',
      to: '2026-11-05T12:00:00.000Z',
      limit: 200,
    });

    await request(server)
      .get('/v1/platform/security-events?to=2026-11-03T00:00:00Z&limit=5')
      .set('authorization', token);
    expect(portal.securityEvents).toHaveBeenLastCalledWith('alice', {
      from: '2026-11-02T00:00:00.000Z',
      to: '2026-11-03T00:00:00Z',
      limit: 5,
    });

    await request(server)
      .get('/v1/platform/security-events?from=2026-10-01T00:00:00Z&to=2026-10-02T00:00:00Z')
      .set('authorization', token);
    expect(portal.securityEvents).toHaveBeenLastCalledWith('alice', {
      from: '2026-10-01T00:00:00Z',
      to: '2026-10-02T00:00:00Z',
      limit: 200,
    });
  });

  it('rejects a limit out of range and a start that is not a date', async () => {
    const { server, portal } = await start();
    const token = 'Bearer good';
    expect(
      (await request(server).get('/v1/platform/security-events?limit=0').set('authorization', token)).status,
    ).toBe(400);
    expect(
      (await request(server).get('/v1/platform/security-events?from=yesterday').set('authorization', token))
        .status,
    ).toBe(400);
    expect(portal.securityEvents).not.toHaveBeenCalled();
  });
});

describe('failure log of the application', () => {
  it('writes an internal error to the application logger as fields only', async () => {
    const lines: string[] = [];
    const { server, portal } = await start({ logger: new JsonLogger((line) => lines.push(line)) });
    portal.me.mockRejectedValueOnce(new TypeError('secret detail'));
    const failed = await request(server).get('/v1/me').set('authorization', 'Bearer good');
    expect(failed.status).toBe(500);
    const entries = lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((entry) => entry['context'] === 'ProblemDetails');
    expect(entries).toEqual([
      expect.objectContaining({
        level: 'error',
        service: 'admin-api',
        event: 'request.failed',
        method: 'GET',
        route: '/v1/me',
        status: 500,
        error: 'TypeError',
      }),
    ]);
    expect(lines.join('\n')).not.toContain('secret');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
