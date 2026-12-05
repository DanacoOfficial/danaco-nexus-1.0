// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/edge-cases.test.ts
// Responsibility:   Implements edge-cases.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { desc } from 'drizzle-orm';
import { decodeProtectedHeader } from 'jose';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { runMigrations } from '../../src/database/migrate';
import { DATABASE, type Database } from '../../src/database/db';
import { signingKeys } from '../../src/database/schema';
import {
  KEY_GRACE_MS,
  KEY_LIFETIME_MS,
  KEY_PREPUBLISH_MS,
  SigningKeysService,
} from '../../src/keys/signing-keys.service';
import { TokensService } from '../../src/tokens/tokens.service';
import { createAccount, startApp, type TestApp } from '../support/app';

let t: TestApp;

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.close();
});

const db = () => t.app.get<Database>(DATABASE);
const META = { ip: '10.0.0.1', userAgent: 'NexusOne/154' };

describe('database and keys', () => {
  it('applies migrations idempotently', async () => {
    await expect(runMigrations(inject('postgresUrl'))).resolves.toBeUndefined();
  });

  it('reports readiness once the database and Valkey answer', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/health/ready' });
    expect(res.statusCode).toBe(200);
  });

  it('serves the key set at /.well-known/jwks.json', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/.well-known/jwks.json' });
    expect(res.statusCode).toBe(200);
    expect(res.json().keys.length).toBeGreaterThan(0);
  });

  it('pre-publishes the next signing key, switches to it and retires the old one', async () => {
    // Other test files share the key table, so the timeline is derived from the stored keys.
    const keys = t.app.get(SigningKeysService);
    const newest = async () =>
      (await db().select().from(signingKeys).orderBy(desc(signingKeys.activatesAt)).limit(1))[0]!;
    const setNow = (ms: number) => (t.clock.offsetMs = ms - Date.now());
    const previous = await newest();
    setNow(previous.activatesAt.getTime() + KEY_LIFETIME_MS - KEY_PREPUBLISH_MS + 1000);
    await keys.rotateIfDue();
    const next = await newest();
    expect(next.kid).not.toBe(previous.kid);
    keys.invalidate();
    expect((await keys.jwks()).keys.map((k) => k.kid)).toEqual(
      expect.arrayContaining([previous.kid, next.kid]),
    );
    setNow(next.activatesAt.getTime() + 1000);
    keys.invalidate();
    const account = await createAccount(t);
    const tokens = t.app.get(TokensService);
    const { sessionId } = await tokens.createSession(account.id, 'nexus-browser', ['ext'], META);
    const { accessToken } = await tokens.issueAccessToken(
      account.id,
      sessionId,
      'account',
      ['openid'],
      ['ext'],
    );
    expect(decodeProtectedHeader(accessToken).kid).toBe(next.kid);
    setNow(next.activatesAt.getTime() + KEY_GRACE_MS + 1000);
    keys.invalidate();
    expect((await keys.jwks()).keys.map((k) => k.kid)).not.toContain(previous.kid);
  });
});

describe('refresh tokens', () => {
  it('refuses a refresh token of a revoked session and an expired one', async () => {
    const account = await createAccount(t);
    const tokens = t.app.get(TokensService);
    const { sessionId, refreshToken } = await tokens.createSession(
      account.id,
      'nexus-browser',
      ['ext'],
      META,
    );
    await expect(tokens.exchangeRefreshToken(refreshToken, META)).resolves.toMatchObject({
      accountId: account.id,
    });
    await expect(tokens.exchangeRefreshToken('unknown-token', META)).rejects.toMatchObject({
      code: 'invalid_grant',
    });
    await tokens.revokeSession(sessionId);
    await expect(tokens.exchangeRefreshToken(refreshToken, META)).rejects.toMatchObject({
      code: 'invalid_grant',
    });
    const second = await tokens.createSession(account.id, 'nexus-browser', ['ext'], META);
    t.clock.advance(181 * 24 * 60 * 60 * 1000);
    await expect(tokens.exchangeRefreshToken(second.refreshToken, META)).rejects.toMatchObject({
      message: 'Session expired',
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
