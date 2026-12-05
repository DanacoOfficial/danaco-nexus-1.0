// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/native-account.mjs
// Responsibility:   Implements native-account.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Account of the native clients on a running `tests/e2e/stack.sh up`: a new Nexus Home account with a mailbox, the
// sign-in of the client given as the argument (`nexus-mail-desktop` by default) done as the app does it (PKCE with
// S256 and a nonce, return to `pl.danaco-core.nexus-mail://callback`), and one message in the inbox, so the lists of
// the scenarios are not empty. The result goes to .run/e2e/native.env (mode 0600) for `set -a; . native.env`:
// DANACO_NEXUS_1_E2E_EMAIL, DANACO_NEXUS_1_E2E_PASSWORD (Maestro), DANACO_NEXUS_1_E2E_TOKENS (the key store entry of the desktop app),
// DANACO_NEXUS_1_E2E_HOME_URL and DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN. Values are never printed.
//
//   node tests/e2e/native-account.mjs [client-id]
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const RUN = new URL('../../.run/e2e/', import.meta.url);
const REDIRECT_URI = 'pl.danaco-core.nexus-mail://callback';
const SCOPES = 'openid email profile offline_access nexus.mail nexus.assistant';
const STALWART_URL = process.env['E2E_STALWART_URL'] ?? 'http://127.0.0.1:12080';

function stackSettings() {
  const lines = readFileSync(new URL('e2e.env', RUN), 'utf8').split('\n');
  return Object.fromEntries(
    lines
      .filter((line) => line.includes('='))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
}

const base64Url = (bytes) => Buffer.from(bytes).toString('base64url');

async function json(response, what) {
  if (!response.ok) throw new Error(`${what}: HTTP ${response.status}`);
  return response.json();
}

async function register(home, domain) {
  const name = `n${randomBytes(5).toString('hex')}`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;
  const response = await fetch(`${home}/api/account/registration`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-nexus-request': '1' },
    body: JSON.stringify({ nazwa: name, password, name: 'Ewa Testowa', zgoda: true }),
  });
  if (response.status !== 201) throw new Error(`registration: HTTP ${response.status}`);
  const cookie = (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  return { email: `${name}@${domain}`, password, cookie };
}

async function signIn(home, clientId, cookie) {
  const discovery = await json(await fetch(`${home}/.well-known/openid-configuration`), 'discovery');
  const verifier = base64Url(randomBytes(48));
  const state = base64Url(randomBytes(24));
  const authorize = new URL(discovery.authorization_endpoint);
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    state,
    nonce: base64Url(randomBytes(24)),
    code_challenge: base64Url(createHash('sha256').update(verifier).digest()),
    code_challenge_method: 'S256',
  }).toString();
  const answer = await fetch(authorize, { headers: { cookie }, redirect: 'manual' });
  const callback = URL.parse(answer.headers.get('location') ?? '');
  if (!callback?.href.startsWith(REDIRECT_URI) || callback.searchParams.get('state') !== state)
    throw new Error(`authorization: HTTP ${answer.status} without a return to the app`);
  const tokens = await json(
    await fetch(discovery.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: callback.searchParams.get('code') ?? '',
        redirect_uri: REDIRECT_URI,
        client_id: clientId,
        code_verifier: verifier,
      }),
    }),
    'token exchange',
  );
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + Number(tokens.expires_in ?? 300) * 1000,
  };
}

async function deliverWelcome(controlPlane, homeToken, email) {
  const { access_token: mailToken } = await json(
    await fetch(`${controlPlane}/v1/me/mail-token`, {
      method: 'POST',
      headers: { authorization: `Bearer ${homeToken}`, accept: 'application/json' },
    }),
    'mail token',
  );
  const authorization = { authorization: `Bearer ${mailToken}`, 'content-type': 'application/json' };
  const session = await json(
    await fetch(`${STALWART_URL}/.well-known/jmap`, { headers: authorization }),
    'JMAP session',
  );
  // The session names the public address of the server; the calls go to the local listener.
  const api = new URL(new URL(session.apiUrl).pathname, STALWART_URL);
  const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail'];
  const call = async (methodCalls) =>
    (
      await json(
        await fetch(api, {
          method: 'POST',
          headers: authorization,
          body: JSON.stringify({
            using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
            methodCalls,
          }),
        }),
        'JMAP call',
      )
    ).methodResponses;
  const [[, mailboxes]] = await call([['Mailbox/get', { accountId, properties: ['role'] }, 'm']]);
  const inbox = mailboxes.list.find((mailbox) => mailbox.role === 'inbox');
  if (!inbox) throw new Error('the mailbox has no inbox');
  const [[, created]] = await call([
    [
      'Email/set',
      {
        accountId,
        create: {
          welcome: {
            mailboxIds: { [inbox.id]: true },
            from: [{ name: 'Zespół Nexus', email: 'zespol@example.edu' }],
            to: [{ email }],
            subject: 'Witamy w Nexus Mail',
            receivedAt: new Date().toISOString(),
            bodyValues: { body: { value: 'Wiadomość testowa scenariuszy aplikacji natywnych.' } },
            textBody: [{ partId: 'body', type: 'text/plain' }],
          },
        },
      },
      'e',
    ],
  ]);
  if (!created.created?.welcome) throw new Error('the welcome message was not created');
}

const settings = stackSettings();
const clientId = process.argv[2] ?? 'nexus-mail-desktop';
const home = settings['E2E_HOME_URL'];
const domain = settings['E2E_ACCOUNT_DOMAIN'];
const account = await register(home, domain);
const tokens = await signIn(home, clientId, account.cookie);
await deliverWelcome(settings['E2E_CONTROL_PLANE_URL'], tokens.accessToken, account.email);
const quoted = (value) => `'${String(value).replaceAll("'", '')}'`;
writeFileSync(
  new URL('native.env', RUN),
  [
    `DANACO_NEXUS_1_E2E_EMAIL=${quoted(account.email)}`,
    `DANACO_NEXUS_1_E2E_PASSWORD=${quoted(account.password)}`,
    `DANACO_NEXUS_1_E2E_TOKENS=${quoted(JSON.stringify(tokens))}`,
    `DANACO_NEXUS_1_E2E_HOME_URL=${quoted(home)}`,
    `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN=${quoted(domain)}`,
    '',
  ].join('\n'),
  { mode: 0o600 },
);
process.stdout.write(`native account for ${clientId}: .run/e2e/native.env\n`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
