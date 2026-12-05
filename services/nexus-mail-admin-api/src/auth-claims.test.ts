// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/auth-claims.test.ts
// Responsibility:   Implements auth-claims.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
  const sign = (claims: Record<string, unknown>, audience: string | string[] = 'nexus-mail') =>
    new SignJWT({ client_id: 'nexus-mail-admin', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(ISSUER)
      .setAudience(audience)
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

  it('admits the token Home issues to the portal with the audiences of the Nexus API and Nexus Mail', async () => {
    const { verify, sign } = await signer();
    // The portal asks for nexus.mail and nexus.assistant (HOME_SCOPE), so the token names both resources.
    const both = await sign({ scope: 'openid nexus.mail nexus.assistant', sid: 'rodzina-1' }, ['nexus-api', 'nexus-mail']);
    expect(await verify(both)).toBe('alice');
    expect(await verify(await sign({ scope: 'openid nexus.assistant' }, 'nexus-api'))).toBeNull();
  });

  it('refuses a token without a scope claim and one whose scope is not a string', async () => {
    const { verify, sign } = await signer();
    expect(await verify(await sign({}))).toBeNull();
    expect(await verify(await sign({ scope: ['nexus.mail'] }))).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
