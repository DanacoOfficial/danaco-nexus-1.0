import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWK } from 'jose';
import { describe, expect, it } from 'vitest';
import { accessTokenVerifier } from './access-token.js';
import { testConfig } from './test-support/harness.js';

const ISSUER = 'https://accounts.example.com/oidc';

async function setup() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const verify = accessTokenVerifier(
    testConfig({ ACCOUNTS_ISSUER: ISSUER }),
    createLocalJWKSet({ keys: [jwk] }),
  );
  const sign = (
    claims: Record<string, unknown>,
    options: { audience?: string; issuer?: string; typ?: string; subject?: string | null } = {},
  ) => {
    const jwt = new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: options.typ ?? 'at+jwt' })
      .setIssuer(options.issuer ?? ISSUER)
      .setAudience(options.audience ?? 'nexus-mail-control')
      .setIssuedAt()
      .setExpirationTime('2m');
    if (options.subject !== null) jwt.setSubject(options.subject ?? 'user-1');
    return jwt.sign(privateKey);
  };
  return { verify, sign };
}

describe('Nexus Accounts access tokens', () => {
  it('returns the subject, client and scopes of a valid token', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({ scope: 'mail:admin', client_id: 'nexus-accounts' }))).toEqual({
      subject: 'user-1',
      clientId: 'nexus-accounts',
      scopes: ['mail:admin'],
    });
    expect(await verify(await sign({ client_id: 'svc' }, { subject: null }))).toEqual({
      subject: null,
      clientId: 'svc',
      scopes: [],
    });
  });

  it('reads the account creation time of a person', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({ scope: 'mailboxes', account_created_at: 1_790_000_000 }))).toMatchObject(
      {
        accountCreatedAt: new Date(1_790_000_000_000),
      },
    );
  });

  it('rejects tokens without a caller, wrong audience, issuer, token type and garbage', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({ scope: 'mail:admin' }, { subject: null }))).toBeNull();
    expect(await verify(await sign({ scope: 'mail:admin' }, { audience: 'nexus-mail' }))).toBeNull();
    expect(
      await verify(await sign({ scope: 'mail:admin' }, { issuer: 'https://evil.example/oidc' })),
    ).toBeNull();
    expect(await verify(await sign({ scope: 'mail:admin' }, { typ: 'JWT' }))).toBeNull();
    expect(await verify('a.b.c')).toBeNull();
  });

  it('accepts nothing when no issuer is configured and builds a remote key set otherwise', async () => {
    expect(await accessTokenVerifier(testConfig())('a.b.c')).toBeNull();
    expect(typeof accessTokenVerifier(testConfig({ ACCOUNTS_ISSUER: ISSUER }))).toBe('function');
  });
});
