import { decodeJwt } from 'jose';
import { TOKEN_EXCHANGE_GRANT } from '../../src/oauth/oauth.service';
import { uniqueEmail, type TestApp } from './app';
import type { FakeHome, FakeHomeAccount } from './home';

const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token';
const ID_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:id_token';

/** POSTs to the Gaia token endpoint of the app the way Chromium does (form body). */
export async function postToken(app: TestApp, values: Record<string, string>) {
  const res = await app.app.inject({
    method: 'POST',
    url: '/oauth2/v4/token',
    payload: new URLSearchParams(values).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    remoteAddress: '10.9.9.8',
  });
  return { status: res.statusCode, json: res.json(), headers: res.headers };
}

/** A Home account that signs in to the browser: Home tokens traded for a session of the app. */
export async function homeSignIn(
  app: TestApp,
  home: FakeHome,
  options: { account?: Partial<FakeHomeAccount>; deviceName?: string } = {},
) {
  const sub = crypto.randomUUID();
  const email = uniqueEmail('home');
  home.addAccount(sub, { email, ...options.account });
  const exchanged = await postToken(app, {
    grant_type: TOKEN_EXCHANGE_GRANT,
    client_id: 'nexus-browser',
    subject_token: await home.syncToken(sub),
    subject_token_type: ACCESS_TOKEN_TYPE,
    actor_token: await home.idToken(sub),
    actor_token_type: ID_TOKEN_TYPE,
    ...(options.deviceName ? { device_name: options.deviceName } : {}),
  });
  if (exchanged.status !== 200)
    throw new Error(`Home sign-in failed: ${JSON.stringify(exchanged.json)}`);
  return {
    sub,
    email,
    accountId: decodeJwt(exchanged.json.id_token).sub as string,
    tokens: exchanged.json,
    refreshToken: exchanged.json.refresh_token as string,
  };
}
