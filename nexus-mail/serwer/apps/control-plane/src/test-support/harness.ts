import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import type { DnsQuery } from '@nexus-mail/dns-zone';
import type { DnsRecord } from '@nexus-mail/dns-zone';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { newDb } from 'pg-mem';
import { createApp } from '../bootstrap.js';
import { type AppConfig, loadConfig } from '../config.js';
import { migrate, type SqlPool } from '../database/database.js';
import type { AccessTokenCaller } from '../tokens.js';
import { FakeStalwart } from './fake-stalwart.js';

export const SERVICE_TOKEN = 's'.repeat(40);
export const WEBHOOK_SECRET = 'w'.repeat(40);
/** A JWT-shaped token the verifier double accepts as a Nexus Accounts service token. */
export const ACCOUNTS_JWT_DOUBLE = 'aaaa.bbbb.cccc';

/** DNS double: tests publish records into `zone` to simulate a customer editing their DNS. */
export class FakeDns {
  readonly zone = new Map<string, DnsRecord[]>();
  failing = false;

  publish(records: readonly DnsRecord[]): void {
    for (const record of records) {
      const key = `${record.name.toLowerCase()}|${record.type}`;
      this.zone.set(key, [...(this.zone.get(key) ?? []), record]);
    }
  }

  readonly query: DnsQuery = async (name, type) => {
    if (this.failing) throw new Error('resolver timeout');
    return this.zone.get(`${name.toLowerCase()}|${type}`) ?? [];
  };
}

export interface Harness {
  app: INestApplication;
  pool: SqlPool;
  stalwart: FakeStalwart;
  dns: FakeDns;
  config: AppConfig;
  now: { value: Date };
  auth: { authorization: string };
}

export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  return loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://test@127.0.0.1/test',
    STALWART_URL: 'http://127.0.0.1:12080',
    STALWART_API_KEY: 'api_test',
    SERVICE_TOKENS: `${SERVICE_TOKEN},${'t'.repeat(40)}`,
    WEBHOOK_SECRET,
    SYSTEM_DOMAINS: 'example.com',
    REPORT_DOMAIN: 'example.com',
    MAIL_HOST: 'mail.example.com',
    WEB_HOST: 'mail.example.com',
    MAIL_HOST_IPV4: '192.0.2.10',
    ...overrides,
  });
}

/** A person's access token double: `user.<subject>.<scope>` (JWT-shaped, verified by this table only). */
export function userToken(
  subject: string,
  scope = 'mailboxes',
  account: 'user' | 'young' | 'unknown' = 'user',
): string {
  return `${account}.${subject}.${scope}`;
}

function accessTokenDouble(token: string): AccessTokenCaller | null {
  if (token === ACCOUNTS_JWT_DOUBLE)
    return { subject: null, clientId: 'nexus-accounts', scopes: ['mail:admin'] };
  const [kind, subject, scope] = token.split('.');
  if (!subject || !scope) return null;
  const caller = { subject, clientId: 'nexus-account-center', scopes: [scope] };
  // `user` accounts are a year old, `young` ones a day, `unknown` tokens carry no creation time.
  if (kind === 'user') return { ...caller, accountCreatedAt: new Date('2025-09-15T10:00:00Z') };
  if (kind === 'young') return { ...caller, accountCreatedAt: new Date('2026-09-14T10:00:00Z') };
  if (kind === 'unknown') return caller;
  return null;
}

export function memoryPool(): SqlPool {
  const db = newDb();
  const { Pool } = db.adapters.createPg() as { Pool: new () => SqlPool };
  return new Pool();
}

export async function createHarness(overrides: Record<string, string> = {}): Promise<Harness> {
  const config = testConfig(overrides);
  const pool = memoryPool();
  await migrate(pool);
  const stalwart = new FakeStalwart();
  const dns = new FakeDns();
  const now = { value: new Date('2026-09-15T10:00:00Z') };
  const app = await createApp(
    config,
    {
      pool,
      stalwart: stalwart as unknown as StalwartAdminClient,
      dns: dns.query,
      clock: () => now.value,
      verifyAccessToken: (token) => Promise.resolve(accessTokenDouble(token)),
    },
    false,
  );
  await app.init();
  return { app, pool, stalwart, dns, config, now, auth: { authorization: `Bearer ${SERVICE_TOKEN}` } };
}
