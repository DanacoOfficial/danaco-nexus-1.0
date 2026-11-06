import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { tokenVerifier } from './auth.js';

const ISSUER = 'https://home.example.com';

async function signer() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const verify = tokenVerifier(
    { HOME_ISSUER: ISSUER, HOME_AUDIENCE: 'nexus-mail', HOME_CLIENTS: ['nexus-mail-admin'] },
    createLocalJWKSet({ keys: [jwk] }),
  );
  const sign = (claims: Record<string, unknown>) =>
    new SignJWT({ client_id: 'nexus-mail-admin', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(ISSUER)
      .setAudience('nexus-mail')
      .setSubject('alice')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  return { verify, sign };
}

describe('tokenVerifier scope claim', () => {
  it('admits the account of a token whose scope lists the mail scope', async () => {
    const { verify, sign } = await signer();
    expect(await verify(await sign({ scope: 'openid nexus.mail' }))).toBe('alice');
  });

  it('refuses a token without a scope claim and one whose scope is not a string', async () => {
    const { verify, sign } = await signer();
    expect(await verify(await sign({}))).toBeNull();
    expect(await verify(await sign({ scope: ['nexus.mail'] }))).toBeNull();
  });
});
