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
      '@plik': '/etc/danaco/secrets/danaco-mail/hasla/administrator@danaco-nexus.pl',
    });
    const domains = operations.find((operation) => operation['object'] === 'Domain') as {
      value: Record<string, { directoryId: unknown }>;
    };
    expect(Object.values(domains.value).map((domain) => domain.directoryId)).toEqual([null, null]);
  });

  it('refuses unknown options', () => {
    expect(render(['--unknown']).code).toBe(2);
  });
});
