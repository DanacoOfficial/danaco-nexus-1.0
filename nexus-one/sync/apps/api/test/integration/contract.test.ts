import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

/**
 * The OpenAPI document is generated from zod response schemas, and clients are generated from the
 * document; this test proves real responses satisfy those schemas, so the contract cannot drift.
 */
let t: TestApp;
const PASSWORD = 'correct horse battery staple';

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => t.close());

type Operation = { responses?: Record<string, { content?: Record<string, { schema?: unknown }> }> };

/** Validates a response body against the JSON Schema published for that operation and status. */
async function conforms(path: string, method: string, status: number, body: unknown) {
  const { buildOpenApiDocument } = await import('@nexus/service-kit');
  const document = buildOpenApiDocument(t.app, {
    title: 'x',
    description: 'x',
    version: '1',
    serverUrl: 'https://x.test',
  });
  const operation = (document.paths[path] as Record<string, Operation>)[method];
  const schema = operation?.responses?.[String(status)]?.content?.['application/json']?.schema;
  expect(schema, `${method.toUpperCase()} ${path} ${status} has a documented schema`).toBeDefined();
  const { z: zod } = await import('zod');
  const validator = zod.fromJSONSchema(
    schema as Parameters<typeof zod.fromJSONSchema>[0],
  ) as z.ZodType;
  const parsed = validator.safeParse(body);
  expect(parsed.success, `${method.toUpperCase()} ${path}: ${parsed.error?.message}`).toBe(true);
}

describe('response contracts', () => {
  it('match the published schemas for the portal endpoints', async () => {
    const email = uniqueEmail('contract');
    const client = new PortalClient(t.app);
    await client.request('POST', '/v1/auth/register', {
      email,
      password: PASSWORD,
      displayName: 'Contract',
      locale: 'pl',
    });
    const verified = await client.request('POST', '/v1/auth/verify-email', {
      token: t.mailbox.token(email),
    });
    await conforms('/v1/auth/verify-email', 'post', 200, verified.json);
    const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
    await conforms('/v1/auth/login', 'post', 200, login.json);
    await conforms(
      '/v1/auth/session',
      'get',
      200,
      (await client.request('GET', '/v1/auth/session')).json,
    );

    const checks: [string, string, number, string?][] = [
      ['/v1/me', 'GET', 200],
      ['/v1/me/sessions', 'GET', 200],
      ['/v1/me/devices', 'GET', 200],
      ['/v1/me/passkeys', 'GET', 200],
      ['/v1/me/audit', 'GET', 200],
      ['/v1/me/identities', 'GET', 200],
      ['/v1/me/subscription', 'GET', 200],
      ['/v1/plans', 'GET', 200],
      ['/v1/auth/providers', 'GET', 200],
      ['/v1/organizations', 'GET', 200],
      ['/v1/me/mfa/totp/setup', 'POST', 201],
      ['/v1/me/passkeys/options', 'POST', 201],
      ['/v1/auth/passkeys/options', 'POST', 200],
      ['/v1/me/export', 'POST', 201],
    ];
    for (const [path, method, status] of checks) {
      const res = await client.request(method, path);
      expect(res.status, `${method} ${path}`).toBe(status);
      await conforms(path, method.toLowerCase(), status, res.json);
    }
    const patched = await client.request('PATCH', '/v1/me', { displayName: 'Renamed' });
    await conforms('/v1/me', 'patch', 200, patched.json);
    const org = await client.request('POST', '/v1/organizations', {
      name: 'Contract Org',
      domain: `c${Date.now()}.example.org`,
    });
    await conforms('/v1/organizations', 'post', 201, org.json);
    await conforms(
      '/v1/organizations/{id}',
      'get',
      200,
      (await client.request('GET', `/v1/organizations/${org.json.id}`)).json,
    );
    await conforms(
      '/v1/auth/sso/discover',
      'get',
      200,
      (await client.request('GET', '/v1/auth/sso/discover?email=a@b.test')).json,
    );
    const revoked = await client.request('DELETE', '/v1/me/sessions');
    await conforms('/v1/me/sessions', 'delete', 200, revoked.json);
    const deletion = await client.request('POST', '/v1/me/deletion', { password: PASSWORD });
    await conforms('/v1/me/deletion', 'post', 201, deletion.json);
    await conforms(
      '/v1/me/deletion',
      'delete',
      200,
      (await client.request('DELETE', '/v1/me/deletion')).json,
    );
  });
});
