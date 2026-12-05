// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/test-support/harness.ts
// Responsibility:   Implements harness.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import type { DnsQuery } from '@nexus-mail/dns-zone';
import type { DnsRecord } from '@nexus-mail/dns-zone';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { generateKeyPairSync } from 'node:crypto';
import { DataType, newDb } from 'pg-mem';
import { createApp } from '../bootstrap.js';
import { type AppConfig, loadConfig } from '../config.js';
import { migrate, type SqlPool } from '../database/database.js';
import { type ExternalMailRuntime, externalMailRuntime } from '../external-accounts/runtime.js';
import type { PushRuntime } from '../push/adapter.js';
import type {
  AccessTokenCaller,
  CertificateProbe,
  HomeAccess,
  HomeAccounts,
  LogoutClaims,
} from '../tokens.js';
import { FakeStalwart } from './fake-stalwart.js';

export const SERVICE_TOKEN = 's'.repeat(40);
export const WEBHOOK_SECRET = 'w'.repeat(40);
export const HOME_SERVICE_TOKEN = 'h'.repeat(40);
export const HOME_EVENT_SECRET = 'e'.repeat(40);
export const HOME_ISSUER = 'https://home.example.com';
export const MAIL_TOKEN_ISSUER = 'http://control-plane.example.com/mail-tokens';

const pkcs8 = () =>
  generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey;
export const MAIL_TOKEN_KEY = pkcs8();
export const PREVIOUS_MAIL_TOKEN_KEY = pkcs8();

/**
 * Nexus Home double: every account is active unless the test marks it `locked`, `deleted` or
 * `signedOut` (Home refuses its tokens); `failing` makes Home unreachable.
 */
export class FakeHome implements HomeAccounts {
  readonly locked = new Set<string>();
  readonly deleted = new Set<string>();
  readonly signedOut = new Set<string>();
  failing = false;
  readonly asked: string[] = [];

  private decision(subject: string): HomeAccess {
    if (this.deleted.has(subject))
      return { subject, access: false, reason: 'konto_nieznane', email: null, name: null };
    if (this.locked.has(subject))
      return { subject, access: false, reason: 'konto_nieaktywne', email: null, name: null };
    return { subject, access: true, reason: null, email: `${subject}@home.example`, name: `Name ${subject}` };
  }

  byToken(token: string): Promise<HomeAccess | null> {
    const subject = token.split('.')[1] ?? '';
    if (this.failing) return Promise.reject(new Error('home down'));
    if (this.signedOut.has(subject) || this.deleted.has(subject)) return Promise.resolve(null);
    return Promise.resolve(this.decision(subject));
  }

  bySubject(subject: string): Promise<HomeAccess> {
    this.asked.push(subject);
    if (this.failing) return Promise.reject(new Error('home down'));
    return Promise.resolve(this.decision(subject));
  }
}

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

/** A back-channel logout token double: `logout.<subject or ->.<jti>.<issued-at seconds>.<sid or ->`. */
export function logoutToken(
  subject: string | null,
  jti: string,
  issuedAt: Date,
  sessionId: string | null = null,
): string {
  return `logout.${subject ?? '-'}.${jti}.${Math.floor(issuedAt.getTime() / 1000)}.${sessionId ?? '-'}.${'x'.repeat(24)}`;
}

function logoutTokenDouble(token: string): Promise<LogoutClaims | null> {
  const [kind, subject, jti, issuedAt, sessionId] = token.split('.');
  if (kind !== 'logout' || !subject || !jti || !issuedAt || !sessionId) return Promise.resolve(null);
  return Promise.resolve({
    jti,
    subject: subject === '-' ? null : subject,
    sessionId: sessionId === '-' ? null : sessionId,
    issuedAt: new Date(Number(issuedAt) * 1000),
  });
}

export interface Harness {
  app: INestApplication;
  /** Expiry (or failure) the certificate probe reports per `host:port` target. */
  certificates: Map<string, Date | Error>;
  pool: SqlPool;
  stalwart: FakeStalwart;
  dns: FakeDns;
  home: FakeHome;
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
    HOME_SERVICE_TOKENS: HOME_SERVICE_TOKEN,
    HOME_EVENT_SECRETS: HOME_EVENT_SECRET,
    PERSONAL_MAIL_DOMAIN: 'example.com',
    SYSTEM_DOMAINS: 'example.com',
    REPORT_DOMAIN: 'example.com',
    MAIL_HOST: 'mail.example.com',
    WEB_HOST: 'mail.example.com',
    MAIL_HOST_IPV4: '192.0.2.10',
    HOME_ISSUER,
    HOME_APP_KEY: `nxa_${'k'.repeat(43)}`,
    MAIL_TOKEN_ISSUER,
    MAIL_TOKEN_SIGNING_KEY: MAIL_TOKEN_KEY,
    ...overrides,
  });
}

/** A person's Nexus Home token double: `user.<subject>.<scope>[-sid-<sid>]` (JWT-shaped, verified by this table only). */
export function userToken(subject: string, scope = 'nexus.mail', sessionId?: string): string {
  return `user.${subject}.${scope.replaceAll('.', '_')}${sessionId ? `-sid-${sessionId}` : ''}`;
}

function accessTokenDouble(token: string): AccessTokenCaller | null {
  const [kind, subject, rest] = token.split('.');
  if (kind !== 'user' || !subject || !rest) return null;
  const [scope = '', sessionId] = rest.split('-sid-');
  return {
    subject,
    clientId: 'nexus-mail-account-center',
    scopes: [scope.replaceAll('_', '.')],
    sessionId: sessionId ?? null,
  };
}

export function memoryPool(): SqlPool {
  const db = newDb();
  // pg-mem has no advisory locks; one in-memory database has no second instance to wait for.
  db.public.registerFunction({
    name: 'pg_advisory_lock',
    args: [DataType.bigint],
    returns: DataType.integer,
    implementation: () => 1,
  });
  db.public.registerFunction({
    name: 'pg_advisory_unlock',
    args: [DataType.bigint],
    returns: DataType.bool,
    implementation: () => true,
  });
  const { Pool } = db.adapters.createPg() as { Pool: new () => SqlPool };
  return new Pool();
}

export async function createHarness(
  overrides: Record<string, string> = {},
  externalMail: Partial<ExternalMailRuntime> = {},
  push: PushRuntime = { adapters: {}, disabled: [] },
): Promise<Harness> {
  const config = testConfig(overrides);
  const pool = memoryPool();
  await migrate(pool);
  const stalwart = new FakeStalwart();
  const dns = new FakeDns();
  const home = new FakeHome();
  const now = { value: new Date('2026-09-15T10:00:00Z') };
  const certificates = new Map<string, Date | Error>();
  const probeCertificate: CertificateProbe = ({ host, port }) => {
    const found = certificates.get(`${host}:${port}`);
    if (found instanceof Date) return Promise.resolve(found);
    return Promise.reject(found ?? new Error('no certificate configured'));
  };
  const app = await createApp(
    config,
    {
      pool,
      stalwart: stalwart as unknown as StalwartAdminClient,
      dns: dns.query,
      clock: () => now.value,
      verifyAccessToken: (token) => Promise.resolve(accessTokenDouble(token)),
      verifyLogoutToken: logoutTokenDouble,
      probeCertificate,
      home,
      externalMail: { ...externalMailRuntime(config), ...externalMail },
      push,
    },
    false,
  );
  await app.init();
  return {
    app,
    certificates,
    pool,
    stalwart,
    dns,
    home,
    config,
    now,
    auth: { authorization: `Bearer ${SERVICE_TOKEN}` },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
