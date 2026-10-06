import 'reflect-metadata';
import { createLogger } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Writable } from 'node:stream';
import { inject } from 'vitest';
import { createAccountApp } from '../../src/bootstrap';
import { Clock } from '../../src/common/clock';
import { loadAccountConfig, type AccountConfig } from '../../src/config';
import { Mailbox } from './mailbox';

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
  mailbox: Mailbox;
  clock: TestClock;
  config: AccountConfig;
  /** DNS TXT records served to domain verification (test DNS zone). */
  txtRecords: Map<string, string[][]>;
  close(): Promise<void>;
}

export function testEnv(
  mailPort: number,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    NODE_ENV: 'test',
    PORT: '8080',
    NEXUS_REGION: 'eu-central-1',
    LOG_LEVEL: 'fatal',
    DATABASE_URL: inject('postgresUrl'),
    VALKEY_URL: inject('valkeyUrl'),
    PUBLIC_ORIGIN: ORIGIN,
    PORTAL_ORIGIN: ORIGIN,
    NEXUS_KEK: `test-2026:${Buffer.alloc(32, 7).toString('base64')}`,
    CSRF_SECRET: Buffer.alloc(32, 9).toString('base64'),
    SMTP_URL: `smtp://127.0.0.1:${mailPort}`,
    MAIL_FROM: 'Nexus Account <no-reply@nexus.test>',
    WEBAUTHN_RP_ID: 'account.nexus.test',
    CLOUD_INTERNAL_URL: 'http://127.0.0.1:9/',
    ...overrides,
  };
}

export async function startApp(overrides: Record<string, string> = {}): Promise<TestApp> {
  const mailbox = new Mailbox();
  await mailbox.start();
  const clock = new TestClock();
  const config = loadAccountConfig(testEnv(mailbox.port, overrides));
  // NEXUS_TEST_LOG=1 prints service logs when diagnosing a failing test.
  const logger = process.env.NEXUS_TEST_LOG
    ? createLogger('account-test', 'eu-central-1', 'debug')
    : createLogger(
        'account-test',
        'eu-central-1',
        'fatal',
        new Writable({ write: (_c, _e, done) => done() }),
      );
  const txtRecords = new Map<string, string[][]>();
  const app = await createAccountApp(config, logger, {
    clock,
    txtResolver: async (domain) => {
      // Domains named nxdomain-* behave like non-existent zones (resolver error).
      if (domain.startsWith('nxdomain'))
        throw Object.assign(new Error(`queryTxt ENOTFOUND ${domain}`), { code: 'ENOTFOUND' });
      return txtRecords.get(domain) ?? [];
    },
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return {
    app,
    mailbox,
    clock,
    config,
    txtRecords,
    async close() {
      await app.close();
      await mailbox.stop();
    },
  };
}

let counter = 0;
/** Unique e-mail per test so tests share one database without interfering. */
export function uniqueEmail(prefix = 'user'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}@example.test`;
}

let ipCounter = 0;
/** Distinct client IP per test (rate limits are keyed by IP). */
export function uniqueIp(): string {
  ipCounter += 1;
  return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
}

/** Browser-like client: keeps cookies, sends CSRF header, remembers the access token. */
export class PortalClient {
  cookies = new Map<string, string>();
  accessToken: string | undefined;
  csrf: string | undefined;

  constructor(
    private readonly app: NestFastifyApplication,
    readonly ip = uniqueIp(),
  ) {}

  async request(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const response = await this.app.inject({
      method: method as never,
      url,
      remoteAddress: this.ip,
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
        ...(this.csrf ? { 'x-csrf-token': this.csrf } : {}),
        'user-agent': 'NexusTest/1.0',
        ...headers,
      },
      ...(body !== undefined ? { payload: body as never } : {}),
    });
    for (const header of [response.headers['set-cookie'] ?? []].flat()) {
      const [pair] = String(header).split(';');
      const [name, ...value] = pair!.split('=');
      const joined = value.join('=');
      if (/Max-Age=0|Expires=Thu, 01 Jan 1970/.test(String(header)) || joined === '')
        this.cookies.delete(name!);
      else this.cookies.set(name!, joined);
    }
    const json = response.headers['content-type']?.toString().includes('json')
      ? response.json()
      : undefined;
    if (json?.accessToken) this.accessToken = json.accessToken;
    if (json?.csrfToken) this.csrf = json.csrfToken;
    return { status: response.statusCode, json, headers: response.headers };
  }
}
