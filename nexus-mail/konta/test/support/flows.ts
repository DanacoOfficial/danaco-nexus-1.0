import request from 'supertest';
import { linkToken, SERVICE_CLIENT, type TestApp, WEB_CLIENT } from './app.js';
import { authorizePath, follow, interactionUid, pkce } from './oidc.js';

export const PASSWORD = 'Correct-Horse-Battery-2026';

type Agent = ReturnType<typeof request.agent>;

export async function registerAndVerify(t: TestApp, email: string, password = PASSWORD): Promise<string> {
  await request(t.http)
    .post('/v1/registrations')
    .send({ email, password, displayName: 'Jan Kowalski' })
    .expect(202);
  const mail = t.mails.findLast((entry) => entry.to === email);
  const response = await request(t.http)
    .post('/v1/registrations/verify')
    .send({ token: linkToken(mail) })
    .expect(200);
  return (response.body as { userId: string }).userId;
}

export async function signIn(
  t: TestApp,
  email: string,
  password = PASSWORD,
  resources: string[] = ['urn:nexus:mail', 'urn:nexus:accounts'],
): Promise<{ agent: Agent; verifier: string; uid: string; login: request.Response }> {
  const agent = request.agent(t.http);
  const { verifier, challenge } = pkce();
  const start = await agent.get(
    authorizePath(challenge, {}, WEB_CLIENT) +
      resources.map((entry) => `&resource=${encodeURIComponent(entry)}`).join(''),
  );
  const page = await follow(agent, String(start.headers['location']));
  const uid = interactionUid(page.location);
  const login = await agent.post(`/interaction/${uid}/login`).type('form').send({ email, password });
  return { agent, verifier, uid, login };
}

export async function exchange(
  agent: Agent,
  location: string,
  verifier: string,
  resource: string,
): Promise<request.Response> {
  const callback = await follow(agent, location);
  const code = new URL(callback.location, 'http://127.0.0.1').searchParams.get('code');
  if (!code) throw new Error(`no authorization code: ${callback.status} ${callback.location}`);
  return agent.post('/oidc/token').type('form').send({
    grant_type: 'authorization_code',
    code,
    redirect_uri: WEB_CLIENT.redirect_uri,
    client_id: WEB_CLIENT.client_id,
    code_verifier: verifier,
    resource,
  });
}

/** Signs in with the password and returns an access token for the account API. */
export async function accountToken(t: TestApp, email: string, password = PASSWORD): Promise<string> {
  const { agent, verifier, login } = await signIn(t, email, password, ['urn:nexus:accounts']);
  if (login.status !== 303) throw new Error(`sign-in failed: ${login.status} ${login.text.slice(0, 200)}`);
  const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:accounts');
  return (token.body as { access_token: string }).access_token;
}

export async function adminToken(t: TestApp): Promise<string> {
  const response = await request(t.http)
    .post('/oidc/token')
    .auth(SERVICE_CLIENT.client_id, SERVICE_CLIENT.secret)
    .type('form')
    .send({ grant_type: 'client_credentials', scope: 'accounts:admin', resource: 'urn:nexus:accounts' })
    .expect(200);
  return (response.body as { access_token: string }).access_token;
}
