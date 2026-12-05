// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/support/app.ts
// Responsibility:   Implements app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { createLogger } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Writable } from 'node:stream';
import { inject } from 'vitest';
import { createAccountApp } from '../../src/bootstrap';
import { AccountsService } from '../../src/accounts/accounts.service';
import { Clock } from '../../src/common/clock';
import { loadAccountConfig, type AccountConfig } from '../../src/config';
import { TokensService } from '../../src/tokens/tokens.service';

export const ORIGIN = 'https://account.nexus.test';

/** Clock that can be moved forward to test expiry without waiting. */
export class TestClock extends Clock {
  offsetMs = 0;
  override now(): Date {
    return new Date(Date.now() + this.offsetMs);
  }
  advance(ms: number): void {
    this.offsetMs += ms;
  }
}

export interface TestApp {
  app: NestFastifyApplication;
  clock: TestClock;
  config: AccountConfig;
  close(): Promise<void>;
}

export function testEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NODE_ENV: 'test',
    PORT: '8080',
    DANACO_NEXUS_1_REGION: 'eu-central-1',
    LOG_LEVEL: 'fatal',
    DATABASE_URL: inject('postgresUrl'),
    VALKEY_URL: inject('valkeyUrl'),
    PUBLIC_ORIGIN: ORIGIN,
    DANACO_NEXUS_1_KEK: `test-2026:${Buffer.alloc(32, 7).toString('base64')}`,
    ...overrides,
  };
}

export async function startApp(overrides: Record<string, string> = {}): Promise<TestApp> {
  const clock = new TestClock();
  const config = loadAccountConfig(testEnv(overrides));
  // DANACO_NEXUS_1_TEST_LOG=1 prints service logs when diagnosing a failing test.
  const logger = process.env.DANACO_NEXUS_1_TEST_LOG
    ? createLogger('account-test', 'eu-central-1', 'debug')
    : createLogger(
        'account-test',
        'eu-central-1',
        'fatal',
        new Writable({ write: (_c, _e, done) => done() }),
      );
  const app = await createAccountApp(config, logger, { clock });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return { app, clock, config, close: () => app.close() };
}

let counter = 0;
/** Unique e-mail per test so tests share one database without interfering. */
export function uniqueEmail(prefix = 'user'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}@example.test`;
}

const META = { ip: '10.0.0.1', userAgent: 'NexusTest/1.0' };

/** A local account as it exists after a first Nexus Home sign-in (no password, no plan). */
export async function createAccount(t: TestApp, name = 'Test User') {
  return t.app
    .get(AccountsService)
    .createExternal({ email: uniqueEmail(), displayName: name, locale: 'en' }, META, 'test');
}

/** Calls the Account API as an account, with an access token for the `account` audience. */
export class AccountClient {
  constructor(
    private readonly app: NestFastifyApplication,
    readonly accountId: string,
    private readonly tokens: TokensService,
  ) {}

  static async create(t: TestApp, name?: string) {
    const account = await createAccount(t, name);
    return new AccountClient(t.app, account.id, t.app.get(TokensService));
  }

  async request(method: string, url: string, body?: unknown) {
    const { sessionId } = await this.tokens.createSession(
      this.accountId,
      'nexus-browser',
      ['ext'],
      META,
    );
    const { accessToken } = await this.tokens.issueAccessToken(
      this.accountId,
      sessionId,
      'account',
      ['nexus.account'],
      ['ext'],
    );
    const response = await this.app.inject({
      method: method as never,
      url,
      headers: { authorization: `Bearer ${accessToken}`, 'user-agent': META.userAgent },
      ...(body !== undefined ? { payload: body as never } : {}),
    });
    const json = response.headers['content-type']?.toString().includes('json')
      ? response.json()
      : undefined;
    return { status: response.statusCode, json, headers: response.headers };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
