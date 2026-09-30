import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, withFileSecrets } from './config.js';

describe('withFileSecrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/token' ? `${'t'.repeat(32)}\n` : 'other');
    expect(
      withFileSecrets(
        {
          CONTROL_PLANE_TOKEN_FILE: '/run/secrets/token',
          SERVICE_CLIENT_SECRET: 'set',
          SERVICE_CLIENT_SECRET_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ CONTROL_PLANE_TOKEN: 't'.repeat(32), SERVICE_CLIENT_SECRET: 'set' });
  });

  it('loads the configuration with secrets from real files', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    writeFileSync(join(directory, 'db'), 'postgres://u:p@127.0.0.1:15432/admin\n');
    writeFileSync(join(directory, 'secret'), 's'.repeat(40));
    const config = loadConfig({
      DATABASE_URL_FILE: join(directory, 'db'),
      ACCOUNTS_ISSUER: 'https://accounts.example.com/oidc',
      ACCOUNTS_URL: 'https://accounts.example.com',
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      CONTROL_PLANE_TOKEN: 't'.repeat(32),
      SERVICE_CLIENT_SECRET_FILE: join(directory, 'secret'),
    });
    expect(config).toMatchObject({
      DATABASE_URL: 'postgres://u:p@127.0.0.1:15432/admin',
      SERVICE_CLIENT_SECRET: 's'.repeat(40),
    });
  });
});
