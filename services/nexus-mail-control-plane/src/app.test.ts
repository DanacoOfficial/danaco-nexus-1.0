// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/app.test.ts
// Responsibility:   Implements app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HttpException } from '@nestjs/common';
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { productionDependencies } from './app.module.js';
import { JsonLogger, openApiDocument } from './bootstrap.js';
import { ConfigError, loadConfig, withFileSecrets } from './config.js';
import { inTransaction, migrate, type SqlPool } from './database/database.js';
import { DomainProblem, errorName, toProblem } from './problem.js';
import { matchesAnyToken } from './service-auth.js';
import {
  createHarness,
  type Harness,
  MAIL_TOKEN_KEY,
  memoryPool,
  testConfig,
} from './test-support/harness.js';

let h: Harness | undefined;
afterEach(async () => {
  await h?.app.close();
  h = undefined;
});

describe('configuration', () => {
  it('parses lists, resolver address and defaults', () => {
    const config = testConfig({
      MAIL_HOST_IPV6: '2001:db8::1',
      DNS_RESOLVER: '192.0.2.53:5353',
      SERVICE_TOKENS: ` ${'a'.repeat(32)} ,`,
    });
    expect(config.PORT).toBe(13002);
    expect(config.MAIL_HOST_IPV6).toEqual(['2001:db8::1']);
    expect(config.DNS_RESOLVER).toEqual({ host: '192.0.2.53', port: 5353 });
    expect(config.SERVICE_TOKENS).toEqual(['a'.repeat(32)]);
    expect(config.SYSTEM_DOMAINS).toEqual(['example.com']);
  });

  it('lists every invalid variable', () => {
    try {
      loadConfig({
        DATABASE_URL: 'mysql://x',
        WEBHOOK_SECRET: 'short',
        DNS_RESOLVER: 'nope',
        MAIL_HOST_IPV4: '300.1.1.1',
        HOME_APP_KEY: 'klucz',
        MAIL_TOKEN_ISSUER: 'https://control-plane.example.com/oidc',
        MAIL_TOKEN_SIGNING_KEY: 'not a key',
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const issues = (error as ConfigError).issues.join('\n');
      for (const name of [
        'DATABASE_URL',
        'STALWART_URL',
        'SERVICE_TOKENS',
        'WEBHOOK_SECRET',
        'DNS_RESOLVER',
        'MAIL_HOST_IPV4',
        'HOME_ISSUER',
        'HOME_APP_KEY',
        'MAIL_TOKEN_ISSUER',
        'MAIL_TOKEN_SIGNING_KEY',
      ]) {
        expect(issues).toContain(name);
      }
    }
  });

  it('reads secrets from NAME_FILE unless NAME is set', () => {
    const files: Record<string, string> = { '/run/secrets/token': `${'t'.repeat(32)}\n` };
    const read = (path: string) => files[path] ?? '';
    expect(
      withFileSecrets(
        {
          SERVICE_TOKENS_FILE: '/run/secrets/token',
          WEBHOOK_SECRET: 'set',
          WEBHOOK_SECRET_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ SERVICE_TOKENS: 't'.repeat(32), WEBHOOK_SECRET: 'set' });
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    onTestFinished(() => {
      rmSync(directory, { recursive: true, force: true });
    });
    writeFileSync(join(directory, 'webhook'), 'w'.repeat(40));
    writeFileSync(join(directory, 'mail-token-key'), `${MAIL_TOKEN_KEY}\n`);
    const config = loadConfig({
      DATABASE_URL: 'postgres://test@127.0.0.1/test',
      STALWART_URL: 'http://127.0.0.1:12080',
      STALWART_API_KEY: 'api_test',
      SERVICE_TOKENS: 't'.repeat(40),
      WEBHOOK_SECRET_FILE: join(directory, 'webhook'),
      HOME_ISSUER: 'https://danaco-nexus.pl',
      HOME_APP_KEY: `nxa_${'k'.repeat(43)}`,
      MAIL_TOKEN_ISSUER: 'http://control-plane:13002/mail-tokens/',
      MAIL_TOKEN_SIGNING_KEY_FILE: join(directory, 'mail-token-key'),
    });
    expect(config.WEBHOOK_SECRET).toBe('w'.repeat(40));
    expect(config.MAIL_TOKEN_SIGNING_KEY).toBe(MAIL_TOKEN_KEY);
    expect(config.MAIL_TOKEN_ISSUER).toBe('http://control-plane:13002/mail-tokens');
    expect(config.HOME_CLIENTS).toEqual([
      'nexus-mail-web',
      'nexus-mail-account-center',
      'nexus-mail-admin',
      'nexus-mail-mobile',
      // The desktop app is a client of Nexus Home of its own (nexus-home oidc/clients.py).
      'nexus-mail-desktop',
    ]);
  });

  it('builds production collaborators without connecting', async () => {
    const dependencies = productionDependencies(testConfig());
    expect(dependencies.clock()).toBeInstanceOf(Date);
    expect(typeof dependencies.dns).toBe('function');
    await dependencies.pool.end();
  });
});

describe('problem details', () => {
  it('maps every error class', () => {
    expect(toProblem(new DomainProblem(409, 'x', 'Conflict'), '/a')).toEqual({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/x',
      title: 'Conflict',
      status: 409,
      instance: '/a',
    });
    expect(toProblem(new StalwartError('gone', 'notFound', 404), '/a')).toMatchObject({
      status: 404,
      title: 'Not Found',
      detail: 'gone',
    });
    expect(toProblem(new StalwartError('down', 'network', 503, true), '/a')).toMatchObject({ status: 502 });
    expect(toProblem(new HttpException('nope', 405), '/a')).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 405,
      instance: '/a',
    });
    expect(toProblem(new Error('boom'), '/a')).toMatchObject({ status: 500 });
    const tooLarge = Object.assign(new Error('request entity too large'), { status: 413, expose: true });
    expect(toProblem(tooLarge, '/a')).toEqual({
      type: 'about:blank',
      title: 'Content Too Large',
      status: 413,
      instance: '/a',
    });
    const hidden = Object.assign(new Error('x'), { status: 413, expose: false });
    expect(toProblem(hidden, '/a')).toMatchObject({ status: 500 });
    expect(toProblem(Object.assign(new Error('x'), { status: 503, expose: true }), '/a')).toMatchObject({
      status: 500,
    });
    expect(toProblem(null, '/a')).toMatchObject({ status: 500 });
    expect(errorName(new RangeError('x'))).toBe('RangeError');
    expect(errorName('text')).toBe('string');
  });

  it('logs server errors without their message', async () => {
    h = await createHarness();
    h.stalwart.listDomains = () => Promise.reject(new TypeError('secret detail'));
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    h.app.useLogger(logger);
    await h.pool.query('DROP TABLE domains CASCADE');
    const response = await request(h.app.getHttpServer()).get('/v1/domains').set(h.auth).expect(500);
    expect(response.body).toMatchObject({ type: 'about:blank', status: 500 });
    const failure = lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .find((entry) => entry['event'] === 'request.failed');
    expect(failure).toMatchObject({ level: 'error', method: 'GET', route: '/v1/domains', status: 500 });
    expect(lines.join('\n')).not.toContain('domains CASCADE');
    await request(h.app.getHttpServer()).get('/unknown-route').expect(404);
  });
});

describe('json logger', () => {
  it('writes one JSON object per line with level and context', () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    logger.log('started', 'Main');
    logger.error({ event: 'request.failed', status: 500 }, 'trace', 'Http');
    logger.warn('slow');
    logger.debug('d');
    logger.verbose('v');
    const parsed = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(parsed.map((entry) => entry['level'])).toEqual(['info', 'error', 'warn', 'debug', 'verbose']);
    expect(parsed[0]).toMatchObject({ message: 'started', context: 'Main', service: 'control-plane' });
    expect(parsed[1]).toMatchObject({ event: 'request.failed', status: 500, context: 'Http' });
  });

  it('defaults to standard output', () => {
    const original = process.stdout.write.bind(process.stdout);
    const captured: string[] = [];
    process.stdout.write = (chunk: string) => captured.push(chunk) > 0;
    try {
      new JsonLogger().log('hello');
    } finally {
      process.stdout.write = original;
    }
    expect(captured[0]).toContain('"message":"hello"');
  });
});

describe('health', () => {
  it('reports liveness and readiness of dependencies', async () => {
    h = await createHarness();
    const api = request(h.app.getHttpServer());
    await api.get('/health/live').expect(200, { status: 'ok' });
    await api.get('/health/ready').expect(200, { status: 'ok', database: 'ok', mailServer: 'ok' });
    h.stalwart.failNext = new StalwartError('down', 'network', 503, true);
    const failing = await api.get('/health/ready').expect(503);
    expect(failing.body.failed).toEqual(['mail-server']);
  });
});

describe('audit log', () => {
  it('pages entries newest first', async () => {
    h = await createHarness();
    const api = request(h.app.getHttpServer());
    for (const name of ['example.com', 'example.net', 'example.org']) {
      await api.post('/v1/domains').set(h.auth).set('x-nexus-actor', 'admin').send({ name }).expect(201);
    }
    const first = await api.get('/v1/audit').query({ limit: 2 }).set(h.auth).expect(200);
    expect(first.body.map((entry: { target: string }) => entry.target)).toEqual([
      'example.org',
      'example.net',
    ]);
    expect(first.body[0]).toMatchObject({
      actor: 'admin',
      action: 'domain.create',
      at: '2026-09-15T10:00:00.000Z',
    });
    const next = await api.get('/v1/audit').query({ before: first.body[1].id }).set(h.auth).expect(200);
    expect(next.body.map((entry: { target: string }) => entry.target)).toEqual(['example.com']);
  });
});

describe('request bodies', () => {
  it('accepts webhook batches above the body-parser default and refuses them only by signature', async () => {
    h = await createHarness();
    const batch = JSON.stringify({
      events: Array.from({ length: 3000 }, (_, id) => ({ id, type: 'x'.repeat(80) })),
    });
    expect(batch.length).toBeGreaterThan(200_000);
    const response = await request(h.app.getHttpServer())
      .post('/internal/webhooks/stalwart')
      .set('content-type', 'application/json')
      .send(batch);
    expect([413, 500]).not.toContain(response.status);
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});

describe('organizations', () => {
  it('creates and renames organizations for domains to reference', async () => {
    h = await createHarness();
    const api = request(h.app.getHttpServer());
    const id = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
    await api
      .put(`/v1/organizations/${id}`)
      .set(h.auth)
      .set('x-nexus-actor', 'admin-api')
      .send({ name: 'Acme' })
      .expect(204);
    await api.put(`/v1/organizations/${id}`).set(h.auth).send({ name: 'Acme S.A.' }).expect(204);
    const created = await api
      .post('/v1/domains')
      .set(h.auth)
      .send({ name: 'org.example', organizationId: id })
      .expect(201);
    expect(created.body.organizationId).toBe(id);
    await api.put('/v1/organizations/not-a-uuid').set(h.auth).send({ name: 'x' }).expect(400);
    await api.put(`/v1/organizations/${id}`).set(h.auth).send({}).expect(400);
    await api.put(`/v1/organizations/${id}`).send({ name: 'x' }).expect(401);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    expect(audit.body.map((entry: { action: string }) => entry.action)).toContain('organization.upsert');
  });

  it('lists organizations and their members: owners of user mailboxes in their domains', async () => {
    h = await createHarness();
    const api = request(h.app.getHttpServer());
    const acme = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
    const beta = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';
    await api.put(`/v1/organizations/${beta}`).set(h.auth).send({ name: 'Beta' }).expect(204);
    await api.put(`/v1/organizations/${acme}`).set(h.auth).send({ name: 'Acme' }).expect(204);
    await h.pool.query(
      `INSERT INTO domains (name, organization_id, kind, ownership_token) VALUES
       ('acme.example', $1, 'customer', 't1'), ('beta.example', $2, 'customer', 't2')`,
      [acme, beta],
    );
    await h.pool.query(
      `INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES
       ('a1', 'ann@acme.example', 'acme.example', 'user', 'ann', false),
       ('a2', 'ann.biuro@acme.example', 'acme.example', 'user', 'ann', false),
       ('a3', 'bob@acme.example', 'acme.example', 'user', 'bob', false),
       ('a4', 'biuro@acme.example', 'acme.example', 'shared', null, false),
       ('b1', 'eve@beta.example', 'beta.example', 'user', 'eve', false)`,
    );
    expect((await api.get('/v1/organizations').set(h.auth).expect(200)).body).toEqual([
      { id: acme, name: 'Acme' },
      { id: beta, name: 'Beta' },
    ]);
    expect((await api.get(`/v1/organizations/${acme}/members`).set(h.auth).expect(200)).body).toEqual([
      {
        subject: 'ann',
        mailboxes: [
          { id: 'a2', address: 'ann.biuro@acme.example' },
          { id: 'a1', address: 'ann@acme.example' },
        ],
      },
      { subject: 'bob', mailboxes: [{ id: 'a3', address: 'bob@acme.example' }] },
    ]);
    await api.get('/v1/organizations').expect(401);
    await api.get('/v1/organizations/not-a-uuid/members').set(h.auth).expect(400);
  });
});

describe('organization mail retention', () => {
  const org = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
  const other = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';

  async function seed(): Promise<Harness> {
    const harness = await createHarness();
    h = harness;
    const api = request(harness.app.getHttpServer());
    await api.put(`/v1/organizations/${org}`).set(harness.auth).send({ name: 'Acme' }).expect(204);
    await api.put(`/v1/organizations/${other}`).set(harness.auth).send({ name: 'Other' }).expect(204);
    await harness.pool.query(
      `INSERT INTO domains (name, organization_id, kind, ownership_token) VALUES
       ('acme.example', $1, 'customer', 't1'), ('other.example', $2, 'customer', 't2')`,
      [org, other],
    );
    await harness.pool.query(
      `INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES
       ('a1', 'ann@acme.example', 'acme.example', 'user', 'ann', false),
       ('a2', 'bob@acme.example', 'acme.example', 'user', 'bob', true),
       ('a3', 'eve@other.example', 'other.example', 'user', 'eve', false)`,
    );
    const mail = [new Date('2026-01-01T00:00:00Z'), new Date('2026-09-10T00:00:00Z')];
    for (const id of ['a1', 'a2', 'a3']) harness.stalwart.emails.set(id, [...mail]);
    return harness;
  }

  it('reads, sets and clears the retention period with an audit entry', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    expect((await api.get(`/v1/organizations/${org}/retention`).set(h.auth).expect(200)).body).toEqual({
      retentionDays: null,
    });
    const set = await api
      .put(`/v1/organizations/${org}/retention`)
      .set(h.auth)
      .set('x-nexus-actor', 'admin-api')
      .send({ retentionDays: 30 })
      .expect(200);
    expect(set.body).toEqual({ retentionDays: 30 });
    expect((await api.get(`/v1/organizations/${org}/retention`).set(h.auth).expect(200)).body).toEqual({
      retentionDays: 30,
    });
    await api.put(`/v1/organizations/${org}/retention`).set(h.auth).send({ retentionDays: null }).expect(200);
    expect((await api.get(`/v1/organizations/${org}/retention`).set(h.auth).expect(200)).body).toEqual({
      retentionDays: null,
    });
    for (const retentionDays of [0, 3651, 1.5, '30']) {
      await api.put(`/v1/organizations/${org}/retention`).set(h.auth).send({ retentionDays }).expect(400);
    }
    await api.put(`/v1/organizations/${org}/retention`).set(h.auth).send({}).expect(400);
    await api.get('/v1/organizations/not-a-uuid/retention').set(h.auth).expect(400);
    await api.get(`/v1/organizations/${org}/retention`).expect(401);
    const unknown = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';
    const missing = await api.get(`/v1/organizations/${unknown}/retention`).set(h.auth).expect(404);
    expect(missing.body.type).toContain('organization-not-found');
    await api
      .put(`/v1/organizations/${unknown}/retention`)
      .set(h.auth)
      .send({ retentionDays: 5 })
      .expect(404);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    const entries = audit.body.filter(
      (entry: { action: string }) => entry.action === 'organization.retention',
    );
    expect(entries).toHaveLength(2);
  });

  it('destroys old mail of organizations with retention, sparing legal holds', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const idle = await api.post('/v1/organizations/maintenance/apply-retention').set(h.auth).expect(200);
    expect(idle.body).toEqual({ mailboxes: 0, held: 0, failed: 0, deleted: 0 });
    await api.put(`/v1/organizations/${org}/retention`).set(h.auth).send({ retentionDays: 30 }).expect(200);
    const run = await api.post('/v1/organizations/maintenance/apply-retention').set(h.auth).expect(200);
    expect(run.body).toEqual({ mailboxes: 1, held: 1, failed: 0, deleted: 1 });
    expect(h.stalwart.emails.get('a1')).toEqual([new Date('2026-09-10T00:00:00Z')]);
    expect(h.stalwart.emails.get('a2')).toHaveLength(2);
    expect(h.stalwart.emails.get('a3')).toHaveLength(2);
    const again = await api.post('/v1/organizations/maintenance/apply-retention').set(h.auth).expect(200);
    expect(again.body).toEqual({ mailboxes: 1, held: 1, failed: 0, deleted: 0 });
    h.stalwart.failNext = new StalwartError('down', 'network', 503);
    const failed = await api.post('/v1/organizations/maintenance/apply-retention').set(h.auth).expect(200);
    expect(failed.body).toEqual({ mailboxes: 0, held: 1, failed: 1, deleted: 0 });
    await api.post('/v1/organizations/maintenance/apply-retention').expect(401);
  });
});

describe('organization quarantine', () => {
  const org = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
  const other = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';
  const spam = (id: string, receivedAt: string) => ({
    id,
    from: 'spam@bad.example',
    subject: 'Win',
    receivedAt,
    spamScore: 9.1,
  });

  async function seed(): Promise<Harness> {
    const harness = await createHarness();
    h = harness;
    const api = request(harness.app.getHttpServer());
    await api.put(`/v1/organizations/${org}`).set(harness.auth).send({ name: 'Acme' }).expect(204);
    await api.put(`/v1/organizations/${other}`).set(harness.auth).send({ name: 'Other' }).expect(204);
    await harness.pool.query(
      `INSERT INTO domains (name, organization_id, kind, ownership_token) VALUES
       ('acme.example', $1, 'customer', 't1'), ('other.example', $2, 'customer', 't2')`,
      [org, other],
    );
    await harness.pool.query(
      `INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES
       ('a1', 'ann@acme.example', 'acme.example', 'user', 'ann', false),
       ('a2', 'bob@acme.example', 'acme.example', 'user', 'bob', true),
       ('a3', 'eve@other.example', 'other.example', 'user', 'eve', false)`,
    );
    harness.stalwart.junk.set('a1', [spam('e1', '2026-09-01T00:00:00Z'), spam('e2', '2026-09-03T00:00:00Z')]);
    harness.stalwart.junk.set('a2', [spam('e3', '2026-09-02T00:00:00Z')]);
    harness.stalwart.junk.set('a3', [spam('e4', '2026-09-04T00:00:00Z')]);
    return harness;
  }

  it('lists the headers of quarantined messages of the organization, newest first', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const listed = await api
      .get(`/v1/organizations/${org}/quarantine`)
      .set(h.auth)
      .set('x-nexus-actor', 'admin-api')
      .expect(200);
    expect(listed.body.failed).toBe(0);
    expect(listed.body.messages.map((m: { id: string }) => m.id)).toEqual(['e2', 'e3', 'e1']);
    expect(listed.body.messages[0]).toEqual({
      ...spam('e2', '2026-09-03T00:00:00Z'),
      mailboxId: 'a1',
      mailbox: 'ann@acme.example',
    });
    const limited = await api.get(`/v1/organizations/${org}/quarantine?limit=1`).set(h.auth).expect(200);
    expect(limited.body.messages).toHaveLength(1);
    h.stalwart.failNext = new StalwartError('down', 'network', 503);
    const partial = await api.get(`/v1/organizations/${org}/quarantine`).set(h.auth).expect(200);
    expect(partial.body).toMatchObject({ failed: 1 });
    expect(partial.body.messages).toHaveLength(1);
    await api.get(`/v1/organizations/${org}/quarantine?limit=0`).set(h.auth).expect(400);
    await api.get(`/v1/organizations/${org}/quarantine`).expect(401);
    const unknown = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';
    await api.get(`/v1/organizations/${unknown}/quarantine`).set(h.auth).expect(404);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    expect(
      audit.body.filter((entry: { action: string }) => entry.action === 'organization.quarantine.read'),
    ).toHaveLength(3);
  });

  it('releases and deletes quarantined messages, refusing deletion under legal hold', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const base = `/v1/organizations/${org}/quarantine`;
    await api.post(`${base}/a1/e1/release`).set(h.auth).expect(204);
    expect(h.stalwart.inbox.get('a1')).toEqual(['e1']);
    const gone = await api.post(`${base}/a1/e1/release`).set(h.auth).expect(404);
    expect(gone.body.type).toContain('mail-server/notFound');
    await api.delete(`${base}/a1/e2`).set(h.auth).expect(204);
    expect(h.stalwart.junk.get('a1')).toEqual([]);
    const held = await api.delete(`${base}/a2/e3`).set(h.auth).expect(409);
    expect(held.body.type).toContain('legal-hold');
    await api.post(`${base}/a2/e3/release`).set(h.auth).expect(204);
    const foreign = await api.delete(`${base}/a3/e4`).set(h.auth).expect(404);
    expect(foreign.body.type).toContain('mailbox-not-found');
    await api.post(`${base}/a3/e4/release`).set(h.auth).expect(404);
    await api
      .post(`${base}/${'x'.repeat(201)}/e4/release`)
      .set(h.auth)
      .expect(400);
    await api.delete(`${base}/a1/e1`).expect(401);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    const actions = audit.body.map((entry: { action: string }) => entry.action);
    expect(actions.filter((a: string) => a === 'organization.quarantine.release')).toHaveLength(2);
    expect(actions.filter((a: string) => a === 'organization.quarantine.delete')).toHaveLength(1);
  });
});

describe('organization shared mailboxes', () => {
  const org = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
  const other = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';
  const unknown = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';

  async function seed(): Promise<Harness> {
    const harness = await createHarness();
    h = harness;
    const api = request(harness.app.getHttpServer());
    await api.put(`/v1/organizations/${org}`).set(harness.auth).send({ name: 'Acme' }).expect(204);
    await api.put(`/v1/organizations/${other}`).set(harness.auth).send({ name: 'Other' }).expect(204);
    await harness.pool.query(
      `INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES
       ('acme.example', $1, 'customer', 't1', now()), ('other.example', $2, 'customer', 't2', now()),
       ('pending.example', $1, 'customer', 't3', NULL)`,
      [org, other],
    );
    for (const domain of ['acme.example', 'other.example', 'pending.example'])
      await harness.stalwart.createDomain(domain);
    await harness.pool.query(
      `INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES
       ('a1', 'ann@acme.example', 'acme.example', 'user', 'ann', false),
       ('a2', 'bob@acme.example', 'acme.example', 'user', 'bob', false),
       ('a3', 'eve@other.example', 'other.example', 'user', 'eve', false)`,
    );
    return harness;
  }

  it('creates a shared mailbox in a verified domain of the organization only', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const base = `/v1/organizations/${org}/shared-mailboxes`;
    expect((await api.get(base).set(h.auth).expect(200)).body).toEqual([]);
    const created = await api
      .post(base)
      .set(h.auth)
      .set('x-nexus-actor', 'admin-api')
      .send({ localPart: 'Biuro', domain: 'ACME.example', displayName: 'Biuro' })
      .expect(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      address: 'biuro@acme.example',
      domain: 'acme.example',
      legalHold: false,
      members: [],
    });
    expect(h.stalwart.groups.has(created.body.id)).toBe(true);
    expect([...h.stalwart.lookup.values()].some((keys) => keys.has('biuro@acme.example'))).toBe(false);
    const taken = await api.post(base).set(h.auth).send({ localPart: 'biuro', domain: 'acme.example' });
    expect(taken.status).toBe(409);
    expect(taken.body.type).toContain('address-unavailable');
    const invalid = await api.post(base).set(h.auth).send({ localPart: 'a', domain: 'acme.example' });
    expect(invalid.status).toBe(409);
    expect(invalid.body.detail).toBe('The name must have at least 3 characters.');
    await h.pool.query(
      `INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at)
       VALUES ('mail.acme.example', $1, 'system', 't4', now())`,
      [org],
    );
    await h.stalwart.createDomain('mail.acme.example');
    const system = await api.post(base).set(h.auth).send({ localPart: 'abuse', domain: 'mail.acme.example' });
    expect(system.status).toBe(409);
    const pending = await api.post(base).set(h.auth).send({ localPart: 'x', domain: 'pending.example' });
    expect(pending.body.type).toContain('domain-not-verified');
    const foreign = await api.post(base).set(h.auth).send({ localPart: 'x', domain: 'other.example' });
    expect(foreign.status).toBe(404);
    expect(foreign.body.type).toContain('domain-not-found');
    await api.post(base).set(h.auth).send({ localPart: 'x', domain: 'missing.example' }).expect(404);
    await api.post(base).set(h.auth).send({ localPart: '', domain: 'acme.example' }).expect(400);
    await api
      .post(`/v1/organizations/${unknown}/shared-mailboxes`)
      .set(h.auth)
      .send({ localPart: 'x', domain: 'acme.example' })
      .expect(404);
    await api.get(`/v1/organizations/${unknown}/shared-mailboxes`).set(h.auth).expect(404);
    await api.get(base).expect(401);
    const listed = await api.get(base).set(h.auth).expect(200);
    expect(listed.body.map((entry: { address: string }) => entry.address)).toEqual(['biuro@acme.example']);
    expect(
      (await api.get(`/v1/organizations/${other}/shared-mailboxes`).set(h.auth).expect(200)).body,
    ).toEqual([]);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    const actions = audit.body.map((entry: { action: string }) => entry.action);
    expect(actions).toContain('organization.shared.create');
  });

  it('grants, changes and revokes access of users of the same organization', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const base = `/v1/organizations/${org}/shared-mailboxes`;
    const { id } = (
      await api.post(base).set(h.auth).send({ localPart: 'biuro', domain: 'acme.example' }).expect(201)
    ).body as { id: string };
    const granted = await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'Ann@acme.example', rights: 'read' })
      .expect(200);
    expect(granted.body.members).toEqual([{ mailboxId: 'a1', address: 'ann@acme.example', rights: 'read' }]);
    expect(h.stalwart.shares.get(id)?.get('a1')).toBe('read');
    await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'bob@acme.example', rights: 'read' })
      .expect(200);
    const changed = await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'ann@acme.example', rights: 'read-send' })
      .expect(200);
    expect(changed.body.members).toEqual([
      { mailboxId: 'a1', address: 'ann@acme.example', rights: 'read-send' },
      { mailboxId: 'a2', address: 'bob@acme.example', rights: 'read' },
    ]);
    expect(h.stalwart.shares.get(id)?.get('a1')).toBe('read-send');
    const foreign = await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'eve@other.example', rights: 'read' })
      .expect(404);
    expect(foreign.body.type).toContain('member-not-found');
    const selfShare = await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'biuro@acme.example', rights: 'read' });
    expect(selfShare.status).toBe(404);
    await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'ann@acme.example', rights: 'admin' })
      .expect(400);
    const notShared = await api
      .put(`${base}/a1/members`)
      .set(h.auth)
      .send({ address: 'bob@acme.example', rights: 'read' })
      .expect(404);
    expect(notShared.body.type).toContain('mailbox-not-found');
    await api
      .put(`/v1/organizations/${other}/shared-mailboxes/${id}/members`)
      .set(h.auth)
      .send({ address: 'eve@other.example', rights: 'read' })
      .expect(404);
    h.stalwart.failNext = new StalwartError('no folders', 'noFolders', 409);
    await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'bob@acme.example', rights: 'read-send' })
      .expect(409);
    expect(h.stalwart.shares.get(id)?.get('a2')).toBe('read');

    await api.delete(`${base}/${id}/members/a2`).set(h.auth).expect(204);
    expect(h.stalwart.shares.get(id)?.has('a2')).toBe(false);
    const again = await api.delete(`${base}/${id}/members/a2`).set(h.auth).expect(404);
    expect(again.body.type).toContain('member-not-found');
    await api.delete(`/v1/organizations/${other}/shared-mailboxes/${id}/members/a1`).set(h.auth).expect(404);
    await api
      .delete(`${base}/${id}/members/${'x'.repeat(201)}`)
      .set(h.auth)
      .expect(400);
    const listed = await api.get(base).set(h.auth).expect(200);
    expect(listed.body[0].members).toEqual([
      { mailboxId: 'a1', address: 'ann@acme.example', rights: 'read-send' },
    ]);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    const actions = audit.body.map((entry: { action: string }) => entry.action);
    expect(actions.filter((a: string) => a === 'organization.shared.grant')).toHaveLength(3);
    expect(actions.filter((a: string) => a === 'organization.shared.revoke')).toHaveLength(1);
  });

  it('deletes a shared mailbox with its grants, refusing under legal hold', async () => {
    const h = await seed();
    const api = request(h.app.getHttpServer());
    const base = `/v1/organizations/${org}/shared-mailboxes`;
    const { id } = (
      await api.post(base).set(h.auth).send({ localPart: 'biuro', domain: 'acme.example' }).expect(201)
    ).body as { id: string };
    await api
      .put(`${base}/${id}/members`)
      .set(h.auth)
      .send({ address: 'ann@acme.example', rights: 'read' })
      .expect(200);
    await h.pool.query('UPDATE mailboxes SET legal_hold = true WHERE id = $1', [id]);
    const held = await api.delete(`${base}/${id}`).set(h.auth).expect(409);
    expect(held.body.type).toContain('legal-hold');
    await h.pool.query('UPDATE mailboxes SET legal_hold = false WHERE id = $1', [id]);
    await api.delete(`/v1/organizations/${other}/shared-mailboxes/${id}`).set(h.auth).expect(404);
    await api.delete(`${base}/a1`).set(h.auth).expect(404);
    await api.delete(`${base}/${id}`).set(h.auth).expect(204);
    expect(h.stalwart.accounts.has(id)).toBe(false);
    expect((await api.get(base).set(h.auth).expect(200)).body).toEqual([]);
    const { rows } = await h.pool.query('SELECT count(*) AS count FROM shared_mailbox_grants');
    expect(Number((rows[0] as { count: string }).count)).toBe(0);
    const reused = await api.post(base).set(h.auth).send({ localPart: 'biuro', domain: 'acme.example' });
    expect(reused.status).toBe(409);
    const audit = await api.get('/v1/audit').set(h.auth).expect(200);
    expect(audit.body.map((entry: { action: string }) => entry.action)).toContain(
      'organization.shared.delete',
    );
  });
});

describe('service tokens', () => {
  it('accepts any configured token', () => {
    expect(matchesAnyToken('b', ['a', 'b'])).toBe(true);
    expect(matchesAnyToken('c', ['a', 'b'])).toBe(false);
  });
});

describe('Nexus Home and mail token settings', () => {
  const valid = (overrides: Record<string, string>) => {
    try {
      return testConfig(overrides);
    } catch (error) {
      if (error instanceof ConfigError) return null;
      throw error;
    }
  };

  it('uses defaults for the mail token and the account sync', () => {
    const config = testConfig();
    expect(config.HOME_AUDIENCE).toBe('nexus-mail');
    expect(config.MAIL_TOKEN_AUDIENCE).toBe('nexus-mail');
    expect(config.MAIL_TOKEN_SCOPE).toBe('mail');
    expect(config.MAIL_TOKEN_TTL_SECONDS).toBe(300);
    expect(config.ACCOUNT_SYNC_BATCH_SIZE).toBe(200);
    expect(config.ACCOUNT_SYNC_INTERVAL_HOURS).toBe(24);
  });

  it.each([
    ['MAIL_TOKEN_TTL_SECONDS', '60', '900', ['59', '901']],
    ['ACCOUNT_SYNC_BATCH_SIZE', '1', '5000', ['0', '5001']],
    ['ACCOUNT_SYNC_INTERVAL_HOURS', '1', '720', ['0', '721']],
  ])('accepts %s from %s to %s only', (name, lowest, highest, refused) => {
    expect(valid({ [name]: lowest })?.[name as 'MAIL_TOKEN_TTL_SECONDS']).toBe(Number(lowest));
    expect(valid({ [name]: highest })?.[name as 'MAIL_TOKEN_TTL_SECONDS']).toBe(Number(highest));
    for (const value of refused) expect(valid({ [name]: value })).toBeNull();
  });

  it('refuses empty names, clients and short application keys', () => {
    for (const name of ['HOME_AUDIENCE', 'MAIL_TOKEN_AUDIENCE', 'MAIL_TOKEN_SCOPE'])
      expect(valid({ [name]: '' })).toBeNull();
    expect(valid({ HOME_CLIENTS: ' , ' })).toBeNull();
    expect(valid({ HOME_CLIENTS: 'nexus-mail-web' })?.HOME_CLIENTS).toEqual(['nexus-mail-web']);
    expect(valid({ HOME_APP_KEY: `nxa_${'k'.repeat(19)}` })).toBeNull();
    expect(valid({ HOME_APP_KEY: `nxa_${'k'.repeat(20)}` })?.HOME_APP_KEY).toBe(`nxa_${'k'.repeat(20)}`);
    expect(valid({ MAIL_TOKEN_ISSUER: 'ftp://cp.example/mail-tokens' })).toBeNull();
  });
});

describe('database', () => {
  it('applies migrations once', async () => {
    const pool = memoryPool();
    expect(await migrate(pool)).toEqual([
      '0001_initial',
      '0002_list_owners',
      '0003_domain_owners',
      '0004_shared_mailbox_grants',
      '0005_mail_accounts',
      '0006_reports',
      '0007_session_revocations',
      '0008_sending_limits',
      '0009_external_accounts',
      '0010_push_devices',
      '0011_revoked_sessions',
      '0012_push_pending_kind',
      '0013_booking_grants',
      '0014_wkd_keys',
      '0015_security_events',
      '0016_remove_plan_limits',
    ]);
    expect(await migrate(pool)).toEqual([]);
  });

  it('commits successful work and rolls back failed work, always releasing the client', async () => {
    const statements: string[] = [];
    let released = 0;
    const client = {
      query: async (text: string) => {
        statements.push(text);
        return { rows: [], rowCount: 0 };
      },
      release: () => {
        released += 1;
      },
    };
    const pool = { connect: async () => client } as unknown as SqlPool;
    expect(await inTransaction(pool, async (tx) => (await tx.query('SELECT 1')).rowCount)).toBe(0);
    await expect(
      inTransaction(pool, async () => {
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(statements).toEqual(['BEGIN', 'SELECT 1', 'COMMIT', 'BEGIN', 'ROLLBACK']);
    expect(released).toBe(2);
  });
});

describe('openapi', () => {
  it('documents every public route as OpenAPI 3.1', async () => {
    h = await createHarness();
    const document = openApiDocument(h.app);
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/v1/domains',
        '/v1/domains/{name}/dns',
        '/v1/mailboxes/availability',
        '/v1/domains/{domain}/lists',
        '/v1/trace',
        '/health/ready',
      ]),
    );
    expect(Object.keys(document.paths)).not.toContain('/internal/webhooks/stalwart');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
