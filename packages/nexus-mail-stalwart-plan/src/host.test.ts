// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { run } from './cli.js';
import { parsePlanEnvironment } from './environment.js';
import { buildPlan } from './plan.js';

const HOST_ENVIRONMENT = new URL('../../../stalwart/environments/host-production.json', import.meta.url);
const noSecrets = (name: string): string => {
  throw new Error(`the host plan must not resolve secret ${name}`);
};

function hostEnvironment() {
  return parsePlanEnvironment(JSON.parse(readFileSync(HOST_ENVIRONMENT, 'utf8')) as unknown);
}

function render(argv: string[] = []): { code: number; operations: Record<string, unknown>[] } {
  let output = '';
  const code = run([HOST_ENVIRONMENT.pathname, ...argv], {}, (text) => (output += text));
  const lines = code === 0 ? output.split('\n').filter(Boolean) : [];
  return { code, operations: lines.map((line) => JSON.parse(line) as Record<string, unknown>) };
}

describe('host production environment', () => {
  it('is a valid plan environment that needs no secret values', () => {
    expect(() => buildPlan(hostEnvironment(), noSecrets)).not.toThrow();
  });

  it('offers every mail protocol of the definition of done', () => {
    const { listeners } = hostEnvironment();
    for (const name of [
      'smtp',
      'submission',
      'submissions',
      'imap',
      'imaps',
      'pop3s',
      'managesieve',
    ] as const) {
      expect(listeners[name], name).toMatch(/^\[::\]:\d+$/);
    }
    expect(listeners.http).toBe('127.0.0.1:8080');
    expect(listeners.https).toBeUndefined();
  });

  it('final stage: mail tokens are the default directory and no account credentials are set', () => {
    const { code, operations } = render();
    expect(code).toBe(0);
    const objects = operations.map((operation) => operation['object']);
    expect(objects).toEqual(expect.arrayContaining(['Directory', 'Authentication', 'WebHook', 'SenderAuth']));
    expect(JSON.stringify(operations)).not.toContain('credentials');
    const sieve = operations.find((operation) => operation['object'] === 'SieveUserInterpreter');
    expect(sieve).toMatchObject({ value: { maxRedirects: 3, maxOutMessages: 3 } });
  });

  it('first stage: internal directory only, account passwords referenced by file', () => {
    const { code, operations } = render(['--without-oidc']);
    expect(code).toBe(0);
    const objects = operations.map((operation) => operation['object']);
    expect(objects).not.toContain('Directory');
    expect(objects).not.toContain('Authentication');
    const accounts = operations.find((operation) => operation['object'] === 'Account') as {
      value: Record<string, { credentials: Record<string, { secret: unknown }> }>;
    };
    const administrator = accounts.value['account-administrator-dom-danaco-nexus-pl'];
    expect(administrator?.credentials['0']?.secret).toEqual({
      '@plik': '/etc/danaco/secrets/danaco-mail/passwords/administrator@danaco-nexus.pl',
    });
    const domains = operations.find((operation) => operation['object'] === 'Domain') as {
      value: Record<string, { directoryId: unknown }>;
    };
    expect(Object.values(domains.value).map((domain) => domain.directoryId)).toEqual([null, null]);
  });

  it('signs outgoing mail of both host domains with the DKIM keys from the secrets directory', () => {
    // Keys moved to /etc/danaco/secrets on 10.10.2026; the DkimSignature objects created on 28.09 still pointed to
    // the old directory, so Stalwart could not read them and sent mail unsigned (dkim.build-error).
    for (const argv of [[], ['--without-oidc']]) {
      const { code, operations } = render(argv);
      expect(code).toBe(0);
      const dkim = operations.find((operation) => operation['object'] === 'DkimSignature') as {
        '@type': string;
        matchOn: string[];
        value: Record<
          string,
          {
            '@type': string;
            selector: string;
            domainId: string;
            stage: string;
            privateKey: { '@type': string; filePath: string };
          }
        >;
      };
      expect(dkim['@type']).toBe('upsert');
      expect(dkim.matchOn).toEqual(['selector', 'domainId']);
      const keys = Object.values(dkim.value).map((key) => [
        key.domainId,
        key.selector,
        key['@type'],
        key.stage,
        key.privateKey,
      ]);
      const file = (domain: string, selector: string) => ({
        '@type': 'File',
        filePath: `/etc/danaco/secrets/danaco-mail/dkim/${domain}/${selector}.key`,
      });
      expect(keys).toEqual([
        ['#dom-danaco-nexus-pl', 'r202609', 'Dkim1RsaSha256', 'active', file('danaco-nexus.pl', 'r202609')],
        [
          '#dom-danaco-nexus-pl',
          'e202609',
          'Dkim1Ed25519Sha256',
          'active',
          file('danaco-nexus.pl', 'e202609'),
        ],
        ['#dom-nexus-mail-pl', 'r202609', 'Dkim1RsaSha256', 'active', file('nexus.mail.pl', 'r202609')],
        ['#dom-nexus-mail-pl', 'e202609', 'Dkim1Ed25519Sha256', 'active', file('nexus.mail.pl', 'e202609')],
      ]);
    }
  });

  it('refuses unknown options', () => {
    expect(render(['--unknown']).code).toBe(2);
  });
});
