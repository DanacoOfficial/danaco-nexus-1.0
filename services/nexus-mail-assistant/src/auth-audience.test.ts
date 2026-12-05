// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/auth-audience.test.ts
// Responsibility:   Implements auth-audience.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { tokenVerifier } from './auth.js';

const ISSUER = 'https://home.example.com';
const CLIENTS = ['nexus-mail-web', 'nexus-mail-desktop', 'nexus-mail-mobile'];

async function signer() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const verify = tokenVerifier(
    { HOME_ISSUER: ISSUER, HOME_AUDIENCE: 'nexus-mail', HOME_CLIENTS: CLIENTS },
    createLocalJWKSet({ keys: [jwk] }),
  );
  const sign = (scope: string, audience: string | string[]) =>
    new SignJWT({ scope, client_id: 'nexus-mail-web', sid: 'rodzina-1' })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(ISSUER)
      .setAudience(audience)
      .setSubject('konto-1')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  return { verify, sign };
}

describe('Nexus Home tokens with the audiences of two resources', () => {
  it('admits the token Home issues for nexus.mail and nexus.assistant, the one the Nexus API also accepts', async () => {
    const { verify, sign } = await signer();
    const token = await sign('openid nexus.mail nexus.assistant', ['nexus-api', 'nexus-mail']);
    expect(await verify(token)).toEqual({ subject: 'konto-1', scopes: ['openid', 'nexus.mail', 'nexus.assistant'] });
  });

  it('refuses a token for the Nexus API alone', async () => {
    const { verify, sign } = await signer();
    expect(await verify(await sign('openid nexus.assistant', 'nexus-api'))).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
