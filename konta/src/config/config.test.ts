import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigError, issuerUrl, loadConfig, withFileSecrets } from './config.js';

const base = {
  PUBLIC_URL: 'https://accounts.example.com',
  ACCOUNT_CENTER_URL: 'https://account.example.com',
  DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/accounts',
  VALKEY_URL: 'redis://127.0.0.1:6379',
  DATA_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  COOKIE_KEYS: 'k'.repeat(32),
  OIDC_CLIENTS_FILE: '/etc/clients.json',
  CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '587',
  MAIL_FROM: 'Nexus <noreply@example.com>',
  CAPTCHA_SECRET: 'secret',
  WEBAUTHN_RP_ID: 'example.com',
  WEBAUTHN_ORIGINS: 'https://account.example.com, https://mail.example.com',
};

function issues(environment: Record<string, string>): string[] {
  try {
    loadConfig(environment);
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).issues;
  }
}

describe('file secrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set, keeping path settings as they are', () => {
    const files: Record<string, string> = {
      '/run/secrets/db': 'postgres://u:p@db/accounts\n',
      '/run/secrets/k': 'direct',
    };
    const read = (path: string) => {
      const value = files[path];
      if (value === undefined) throw new Error(`unexpected read of ${path}`);
      return value;
    };
    expect(
      withFileSecrets(
        {
          DATABASE_URL_FILE: '/run/secrets/db',
          COOKIE_KEYS: 'set',
          COOKIE_KEYS_FILE: '/run/secrets/k',
          OIDC_CLIENTS_FILE: '/etc/clients.json',
          SMTP_CA_FILE: '/etc/ca.pem',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({
      DATABASE_URL: 'postgres://u:p@db/accounts',
      COOKIE_KEYS: 'set',
      OIDC_CLIENTS_FILE: '/etc/clients.json',
    });
  });

  it('loads configuration with secrets from files', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    writeFileSync(join(directory, 'cookie'), `${'c'.repeat(32)}\n`);
    const rest: Record<string, string> = { ...base };
    delete rest['COOKIE_KEYS'];
    expect(loadConfig({ ...rest, COOKIE_KEYS_FILE: join(directory, 'cookie') }).COOKIE_KEYS).toEqual([
      'c'.repeat(32),
    ]);
  });
});

describe('configuration', () => {
  it('applies defaults and parses lists and flags', () => {
    const config = loadConfig({ ...base, SMTP_SECURE: '0' });
    expect(config).toMatchObject({
      PORT: 13001,
      SMTP_SECURE: false,
      CAPTCHA_PROVIDER: 'turnstile',
      WEBAUTHN_ORIGINS: ['https://account.example.com', 'https://mail.example.com'],
      TRUSTED_PROXIES: ['127.0.0.1', '::1'],
    });
    expect(issuerUrl({ PUBLIC_URL: 'https://accounts.example.com//' })).toBe(
      'https://accounts.example.com/oidc',
    );
  });

  it('accepts a complete production configuration', () => {
    expect(loadConfig({ ...base, NODE_ENV: 'production' }).NODE_ENV).toBe('production');
  });

  it('enforces production safety rules', () => {
    const problems = issues({
      ...base,
      NODE_ENV: 'production',
      CAPTCHA_PROVIDER: 'none',
      PUBLIC_URL: 'http://accounts',
    });
    expect(problems.join('\n')).toContain('CAPTCHA_PROVIDER: captcha is mandatory in production');
    expect(problems.join('\n')).toContain('PUBLIC_URL: must use https in production');
  });

  it('requires the captcha secret and the SMTP password when their counterparts are set', () => {
    const withoutSecret: Record<string, string> = { ...base };
    delete withoutSecret['CAPTCHA_SECRET'];
    const problems = issues({ ...withoutSecret, SMTP_USER: 'relay' });
    expect(problems).toEqual(
      expect.arrayContaining([
        'CAPTCHA_SECRET: required by the captcha provider',
        'SMTP_PASSWORD: required with SMTP_USER',
      ]),
    );
    expect(issues({ ...base, DATA_ENCRYPTION_KEY: 'short', COOKIE_KEYS: 'short' }).join('\n')).toContain(
      'DATA_ENCRYPTION_KEY',
    );
  });
});
