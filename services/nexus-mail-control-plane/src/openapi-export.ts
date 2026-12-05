// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/openapi-export.ts
// Responsibility:   Implements openapi-export.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { readFile, writeFile } from 'node:fs/promises';
import type { ControlPlaneDependencies } from './app.module.js';
import { createApp, openApiDocument } from './bootstrap.js';
import { loadConfig } from './config.js';

/**
 * Writes or checks `openapi.json` without opening a socket or touching a database: the document
 * depends only on controller metadata, so collaborators are inert placeholders that reject use.
 */
const unavailable = (): never => {
  throw new Error('not available while exporting the OpenAPI document');
};
// `then` and Nest lifecycle hooks stay undefined: the injector must see neither a promise nor hooks.
const PASSIVE_KEYS = new Set<PropertyKey>([
  'then',
  'onModuleInit',
  'onApplicationBootstrap',
  'onModuleDestroy',
  'beforeApplicationShutdown',
  'onApplicationShutdown',
]);
const inert = new Proxy(
  {},
  { get: (_target, key) => (PASSIVE_KEYS.has(key) ? undefined : unavailable) },
) as never;
const dependencies: ControlPlaneDependencies = {
  pool: inert,
  stalwart: inert,
  dns: unavailable,
  clock: () => new Date(0),
  verifyAccessToken: () => Promise.resolve(null),
  verifyLogoutToken: () => Promise.resolve(null),
  probeCertificate: unavailable,
  home: inert,
  externalMail: inert,
  push: { adapters: {}, disabled: [] },
};
const config = loadConfig({
  DATABASE_URL: 'postgres://export@127.0.0.1/export',
  STALWART_URL: 'http://127.0.0.1',
  STALWART_API_KEY: 'export',
  SERVICE_TOKENS: 'x'.repeat(32),
  WEBHOOK_SECRET: 'x'.repeat(32),
  HOME_ISSUER: 'https://danaco-nexus.pl',
  HOME_APP_KEY: `nxa_${'x'.repeat(43)}`,
  MAIL_TOKEN_ISSUER: 'http://127.0.0.1/mail-tokens',
  // The document is built without signing anything, so the key is never read.
  MAIL_TOKEN_SIGNING_KEY: '-----BEGIN PRIVATE KEY-----',
});

const [mode, target] = process.argv.slice(2);
const path = mode === '--check' ? target : mode;
if (!path) throw new Error('usage: openapi-export [--check] <file>');

const app = await createApp(config, dependencies, false);
const document = `${JSON.stringify(openApiDocument(app), null, 2)}\n`;
await app.close();

if (mode === '--check') {
  const current = await readFile(path, 'utf8').catch(() => '');
  if (current !== document) {
    process.stderr.write(`${path} is out of date; run pnpm openapi:export\n`);
    process.exitCode = 1;
  }
} else {
  await writeFile(path, document);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
