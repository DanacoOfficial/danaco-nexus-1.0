import { Reflector } from '@nestjs/core';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../config/config.js';
import { secondFactorView, localeFromHeader, escapeHtml, enrollView } from '../interaction/views.js';
import { AccessTokenGuard } from './access-token.guard.js';

const config = { PUBLIC_URL: 'https://accounts.example.com' } as AppConfig;

/** Minimal query double: answers `executeTakeFirst` from a table of rows keyed by table name. */
function database(rows: Record<string, Record<string, unknown> | undefined>) {
  return {
    selectFrom: (table: string) => {
      const chain = {
        select: () => chain,
        where: () => chain,
        executeTakeFirst: () => Promise.resolve(rows[table]),
      };
      return chain;
    },
  };
}

async function setup(rows: Record<string, Record<string, unknown> | undefined>, required: string[] = []) {
  const { privateKey } = await generateKeyPair('ES256', { extractable: true });
  const jwk = { ...(await exportJWK(privateKey)), kid: 'k1', alg: 'ES256' };
  const keys = { keySet: () => Promise.resolve({ privateKeys: [jwk], version: 'k1' }) };
  const reflector = {
    getAllAndOverride: () => (required.length > 0 ? required : undefined),
  } as unknown as Reflector;
  const guard = new AccessTokenGuard(config, keys as never, reflector, database(rows) as never);
  const sign = (claims: Record<string, unknown>) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer('https://accounts.example.com/oidc')
      .setAudience('nexus-accounts')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  const run = async (authorization: string | undefined) => {
    const request: Record<string, unknown> = {
      headers: authorization === undefined ? {} : { authorization },
    };
    const execution = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => undefined,
      getClass: () => undefined,
    };
    await guard.canActivate(execution as never);
    return request['principal'];
  };
  return { sign, run };
}

describe('access token guard', () => {
  it('requires a bearer token', async () => {
    const { run } = await setup({});
    await expect(run(undefined)).rejects.toMatchObject({ code: 'unauthorized' });
    await expect(run('Basic abc')).rejects.toMatchObject({ code: 'unauthorized' });
    await expect(run('Bearer not-a-jwt')).rejects.toMatchObject({ code: 'unauthorized' });
  });

  it('describes service clients and users, and checks required scopes', async () => {
    const { sign, run } = await setup({ users: { status: 'active' }, devices: undefined }, ['account']);
    await expect(run(`Bearer ${await sign({ client_id: 'svc', sub: 'svc' })}`)).rejects.toMatchObject({
      code: 'forbidden',
    });
    const user = await run(`bearer ${await sign({ scope: 'account', sub: 'u1', client_id: 'web' })}`);
    expect(user).toMatchObject({ subject: 'u1', clientId: 'web', isUser: true, sessionUid: null });
  });

  it('refuses tokens of inactive users and revoked sessions', async () => {
    const pending = await setup({ users: { status: 'pending' } });
    await expect(
      pending.run(`Bearer ${await pending.sign({ sub: 'u1', client_id: 'web' })}`),
    ).rejects.toMatchObject({ code: 'unauthorized' });
    const revoked = await setup({ users: { status: 'active' }, devices: { revoked_at: new Date() } });
    await expect(
      revoked.run(`Bearer ${await revoked.sign({ sub: 'u1', client_id: 'web', sid: 's1' })}`),
    ).rejects.toMatchObject({ code: 'unauthorized' });
    const live = await setup({ users: { status: 'active' }, devices: { revoked_at: null } });
    expect(
      await live.run(`Bearer ${await live.sign({ sub: 'u1', client_id: 'web', sid: 's1' })}`),
    ).toMatchObject({ sessionUid: 's1' });
    const service = await setup({});
    expect(await service.run(`Bearer ${await service.sign({ client_id: 'svc' })}`)).toMatchObject({
      subject: 'svc',
      isUser: false,
    });
    const noClient = await setup({ users: { status: 'active' } });
    expect(await noClient.run(`Bearer ${await noClient.sign({ sub: 'u2' })}`)).toMatchObject({
      clientId: '',
      isUser: true,
    });
  });
});

describe('interaction views', () => {
  it('chooses the locale from Accept-Language and escapes HTML', () => {
    expect(localeFromHeader(undefined)).toBe('pl');
    expect(localeFromHeader('en-GB,pl;q=0.5')).toBe('en');
    expect(escapeHtml('<a href="x">`\'&')).toBe('&#60;a href=&#34;x&#34;&#62;&#96;&#39;&#38;');
  });

  it('offers only the second factors the account has', () => {
    const passkeyOnly = secondFactorView('en', 'n', 'uid', ['passkey', 'backup_code'], 'Wrong code');
    expect(passkeyOnly).toContain('data-passkey');
    expect(passkeyOnly).not.toContain('autocomplete="one-time-code"');
    expect(passkeyOnly).toContain('Wrong code');
    expect(secondFactorView('pl', 'n', 'uid', ['totp'])).not.toContain('data-passkey="/interaction');
    expect(enrollView('pl', 'n', 'uid', 'ABC', 'Błąd')).toContain('Błąd');
  });
});
