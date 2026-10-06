import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { loadConfig } from './config/config.js';
import { buildOpenApiDocument } from './openapi.js';

const [first, second] = process.argv.slice(2);
const check = first === '--check';
const path = check ? second : first;
if (!path) throw new Error('usage: openapi-export [--check] <file>');

const config = loadConfig({
  PUBLIC_URL: 'https://accounts.example.com',
  ACCOUNT_CENTER_URL: 'https://account.example.com',
  DATABASE_URL: 'postgres://export@127.0.0.1/export',
  VALKEY_URL: 'redis://127.0.0.1:6379',
  DATA_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  COOKIE_KEYS: 'k'.repeat(32),
  OIDC_CLIENTS_FILE: '/dev/null',
  CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '587',
  MAIL_FROM: 'Nexus <noreply@example.com>',
  CAPTCHA_PROVIDER: 'none',
  WEBAUTHN_RP_ID: 'example.com',
  WEBAUTHN_ORIGINS: 'https://account.example.com',
});
const document = `${JSON.stringify(await buildOpenApiDocument(config), null, 2)}\n`;
if (check) {
  const current = await readFile(path, 'utf8').catch(() => '');
  if (current !== document) {
    process.stderr.write(`${path} is out of date; run pnpm openapi:export\n`);
    process.exitCode = 1;
  }
} else {
  await writeFile(path, document);
}
