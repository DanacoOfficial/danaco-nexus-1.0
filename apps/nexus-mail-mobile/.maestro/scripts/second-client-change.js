// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/.maestro/scripts/second-client-change.js
// Responsibility:   Implements second-client-change.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// A change made by a second client of the same account: a new message in the inbox, created over JMAP with the
// tokens of native-account.mjs (DANACO_NEXUS_1_E2E_TOKENS). output.subject is the subject, output.changedAt the time of the change.
const homeUrl = typeof DANACO_NEXUS_1_E2E_HOME_URL === 'undefined' ? 'http://127.0.0.1:13200' : DANACO_NEXUS_1_E2E_HOME_URL;
const controlPlane =
  typeof DANACO_NEXUS_1_E2E_CONTROL_PLANE_URL === 'undefined' ? 'http://127.0.0.1:13002' : DANACO_NEXUS_1_E2E_CONTROL_PLANE_URL;
const mailUrl = typeof DANACO_NEXUS_1_E2E_MAIL_URL === 'undefined' ? 'http://127.0.0.1:12080' : DANACO_NEXUS_1_E2E_MAIL_URL;
const clientId = typeof DANACO_NEXUS_1_E2E_CLIENT_ID === 'undefined' ? 'nexus-mail-desktop' : DANACO_NEXUS_1_E2E_CLIENT_ID;

function answer(response, what) {
  if (response.status < 200 || response.status > 299) throw new Error(what + ': HTTP ' + response.status);
  return JSON.parse(response.body);
}

const form = (fields) =>
  Object.keys(fields)
    .map((name) => encodeURIComponent(name) + '=' + encodeURIComponent(fields[name]))
    .join('&');

const discovery = answer(http.get(homeUrl + '/.well-known/openid-configuration'), 'discovery');
const home = answer(
  http.post(discovery.token_endpoint, {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form({
      grant_type: 'refresh_token',
      refresh_token: JSON.parse(DANACO_NEXUS_1_E2E_TOKENS).refreshToken,
      client_id: clientId,
    }),
  }),
  'refresh',
);
const mail = answer(
  http.post(controlPlane + '/v1/me/mail-token', {
    // The HTTP client of Maestro sends no POST without a body.
    headers: {
      authorization: 'Bearer ' + home.access_token,
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: '{}',
  }),
  'mail token',
);
const headers = { authorization: 'Bearer ' + mail.access_token, 'content-type': 'application/json' };
const session = answer(http.get(mailUrl + '/.well-known/jmap', { headers }), 'JMAP session');
// The session names the public address of the server; the calls go to the local listener.
const api = session.apiUrl.replace(/^https?:\/\/[^/]+/, mailUrl);
const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail'];
const jmap = (methodCalls) =>
  answer(
    http.post(api, {
      headers,
      body: JSON.stringify({
        using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
        methodCalls,
      }),
    }),
    'JMAP call',
  ).methodResponses;

const inbox = jmap([['Mailbox/get', { accountId, properties: ['role'] }, 'm']])[0][1].list.find(
  (mailbox) => mailbox.role === 'inbox',
);
const subject = 'Pomiar telefonu ' + Date.now();
const startedAt = Date.now();
const result = jmap([
  [
    'Email/set',
    {
      accountId,
      create: {
        change: {
          mailboxIds: { [inbox.id]: true },
          from: [{ name: 'Drugi klient', email: 'drugi-klient@example.edu' }],
          to: [{ email: DANACO_NEXUS_1_E2E_EMAIL }],
          subject,
          receivedAt: new Date().toISOString(),
          bodyValues: { body: { value: 'Zmiana wykonana w drugim kliencie.' } },
          textBody: [{ partId: 'body', type: 'text/plain' }],
        },
      },
    },
    'e',
  ],
])[0][1];
if (!result.created || !result.created.change)
  throw new Error('the message of the second client was not created');
output.subject = subject;
output.changedAt = String(startedAt);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
