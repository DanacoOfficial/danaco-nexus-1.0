import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Redis } from 'ioredis';
import type { Kysely } from 'kysely';
import { inject } from 'vitest';
import { createApp } from '../../src/bootstrap.js';
import { type AppConfig, loadConfig } from '../../src/config/config.js';
import { createDatabase } from '../../src/database/database.js';
import type { Database } from '../../src/database/schema.js';

export interface SentMail {
  to: string;
  subject: string;
  text: string;
}

export interface TestApp {
  app: INestApplication;
  http: Server;
  config: AppConfig;
  db: Kysely<Database>;
  valkey: Redis;
  mails: SentMail[];
  fetchCalls: { url: string; init: RequestInit | undefined }[];
  close: () => Promise<void>;
}

export const WEB_CLIENT = {
  client_id: 'nexus-webmail',
  redirect_uri: 'https://mail.example.com/auth/callback',
};
export const THIRD_PARTY_CLIENT = {
  client_id: 'partner-app',
  redirect_uri: 'https://partner.example.com/callback',
};
export const SERVICE_CLIENT = { client_id: 'nexus-mail-control', secret: 's'.repeat(40) };

export function testConfig(extra: Record<string, string> = {}): {
  config: AppConfig;
  environment: NodeJS.ProcessEnv;
} {
  const directory = mkdtempSync(join(tmpdir(), 'accounts-'));
  const clientsFile = join(directory, 'clients.json');
  writeFileSync(
    clientsFile,
    JSON.stringify([
      {
        client_id: WEB_CLIENT.client_id,
        client_name: 'Nexus Mail',
        redirect_uris: [WEB_CLIENT.redirect_uri],
        post_logout_redirect_uris: ['https://mail.example.com/'],
        grant_types: ['authorization_code', 'refresh_token'],
        token_endpoint_auth_method: 'none',
      },
      {
        client_id: THIRD_PARTY_CLIENT.client_id,
        client_name: 'Partner App',
        redirect_uris: [THIRD_PARTY_CLIENT.redirect_uri],
        grant_types: ['authorization_code'],
        token_endpoint_auth_method: 'none',
        first_party: false,
      },
      {
        client_id: SERVICE_CLIENT.client_id,
        client_name: 'Mail control plane',
        grant_types: ['client_credentials'],
        token_endpoint_auth_method: 'client_secret_basic',
        client_secret_env: 'CONTROL_PLANE_CLIENT_SECRET',
        resource_scopes: ['accounts:admin', 'mail:admin'],
      },
    ]),
  );
  const environment: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    PUBLIC_URL: 'http://127.0.0.1',
    ACCOUNT_CENTER_URL: 'https://account.example.com',
    DATABASE_URL: inject('databaseUrl'),
    VALKEY_URL: inject('valkeyUrl'),
    DATA_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    COOKIE_KEYS: randomBytes(32).toString('hex'),
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: '1025',
    SMTP_SECURE: 'false',
    MAIL_FROM: 'Nexus <noreply@example.com>',
    CAPTCHA_PROVIDER: 'none',
    WEBAUTHN_RP_ID: 'example.com',
    WEBAUTHN_ORIGINS: 'https://account.example.com',
    OIDC_CLIENTS_FILE: clientsFile,
    CONTROL_PLANE_URL: 'https://control.example.com',
    CONTROL_PLANE_CLIENT_SECRET: SERVICE_CLIENT.secret,
    ...extra,
  };
  return { config: loadConfig(environment), environment };
}

export async function startApp(
  extra: Record<string, string> = {},
  fetchImpl?: typeof fetch,
): Promise<TestApp> {
  const { config, environment } = testConfig(extra);
  const db = createDatabase(config.DATABASE_URL, 5);
  const valkey = new Redis(config.VALKEY_URL);
  await valkey.flushall();
  const mails: SentMail[] = [];
  const fetchCalls: TestApp['fetchCalls'] = [];
  const app = await createApp(
    config,
    {
      database: db,
      valkey,
      mailTransport: {
        sendMail: (message) => {
          mails.push({
            to: String(message['to']),
            subject: String(message['subject']),
            text: String(message['text']),
          });
          return Promise.resolve({ messageId: `<${randomBytes(4).toString('hex')}@test>` });
        },
      },
      fetch:
        fetchImpl ??
        ((input, init) => {
          fetchCalls.push({ url: String(input), init });
          return Promise.resolve(new Response(null, { status: 204 }));
        }),
    },
    environment,
  );
  await app.init();
  return {
    app,
    http: app.getHttpServer() as Server,
    config,
    db,
    valkey,
    mails,
    fetchCalls,
    close: async () => {
      await app.close();
      await db.destroy();
      valkey.disconnect();
    },
  };
}

export function linkToken(mail: SentMail | undefined): string {
  const match = /token=([A-Za-z0-9_-]+)/.exec(mail?.text ?? '');
  if (!match?.[1]) throw new Error('no token link in mail');
  return match[1];
}
