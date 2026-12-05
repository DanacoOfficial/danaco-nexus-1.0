// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/latency.e2e.ts
// Responsibility:   Implements latency.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { $, browser } from '@wdio/globals';

/**
 * Change made in another client (dokumentacja/testy-e2e.md, section 6): a message stored in the inbox over JMAP by
 * this process, with the session the app keeps in its key store, shows in the open inbox of the app within 2 s.
 */
const tokens = process.env['DANACO_NEXUS_1_E2E_TOKENS'];
const CONTROL_PLANE = process.env['DANACO_NEXUS_1_E2E_CONTROL_PLANE_URL'] ?? 'http://127.0.0.1:13002';
const STALWART = process.env['DANACO_NEXUS_1_E2E_STALWART_URL'] ?? 'http://127.0.0.1:12080';
const BUDGET_MS = 2_000;
const STORE = ['service', 'pl.danaco-core.nexus-mail', 'username', 'tokens'];

type Responses = [string, Record<string, unknown>, string][];
type Call = (calls: unknown[]) => Promise<Record<string, unknown>>;

async function json(response: Response, what: string): Promise<Record<string, unknown>> {
  if (!response.ok) throw new Error(`${what}: HTTP ${String(response.status)}`);
  return (await response.json()) as Record<string, unknown>;
}

/** JMAP account of the second client: the Home token the app keeps, exchanged for a mail token. */
async function secondClient(): Promise<{ accountId: string; call: Call }> {
  const saved = execFileSync('secret-tool', ['lookup', ...STORE], { encoding: 'utf8' }).trim();
  const { accessToken } = JSON.parse(saved || (tokens ?? '{}')) as { accessToken: string };
  const mail = await json(
    await fetch(`${CONTROL_PLANE}/v1/me/mail-token`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
    }),
    'mail token',
  );
  const headers = { authorization: `Bearer ${String(mail['access_token'])}`, 'content-type': 'application/json' };
  const session = await json(await fetch(`${STALWART}/.well-known/jmap`, { headers }), 'JMAP session');
  const api = new URL(new URL(String(session['apiUrl'])).pathname, STALWART);
  const primary = session['primaryAccounts'] as Record<string, string>;
  return {
    accountId: primary['urn:ietf:params:jmap:mail'] ?? '',
    call: async (methodCalls) => {
      const body = JSON.stringify({ using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'], methodCalls });
      const answer = await json(await fetch(api, { method: 'POST', headers, body }), 'JMAP call');
      return (answer['methodResponses'] as Responses)[0]?.[1] ?? {};
    },
  };
}

describe('Change made in another client', function () {
  before(function () {
    if (!tokens) this.skip();
    execFileSync('secret-tool', ['store', '--label=Nexus Mail', ...STORE], { input: tokens });
  });

  it('shows a message stored by another client in the open inbox within 2 s', async () => {
    await browser.url('tauri://localhost/');
    await $('nav[aria-label="Foldery"]').waitForDisplayed({ timeout: 30_000 });
    await $('[role="option"]').waitForDisplayed({ timeout: 30_000 });
    const { accountId, call } = await secondClient();
    const mailboxes = await call([['Mailbox/get', { accountId, ids: null, properties: ['role'] }, 'm']]);
    const list = mailboxes['list'] as { id: string; role: string | null }[];
    const inbox = list.find((mailbox) => mailbox.role === 'inbox');
    if (!inbox) throw new Error('the mailbox has no inbox');
    const subject = `Pomiar desktopu ${String(Date.now())}`;
    const started = Date.now();
    const created = await call([
      [
        'Email/set',
        {
          accountId,
          create: {
            change: {
              mailboxIds: { [inbox.id]: true },
              from: [{ name: 'Drugi klient', email: 'drugi@example.edu' }],
              subject,
              receivedAt: new Date().toISOString(),
              bodyValues: { body: { value: 'Pomiar opóźnienia zmiany z innego klienta.' } },
              textBody: [{ partId: 'body', type: 'text/plain' }],
            },
          },
        },
        'e',
      ],
    ]);
    if (!(created['created'] as Record<string, unknown> | null)?.['change']) throw new Error('message not stored');
    await $(`[role="option"]*=${subject}`).waitForDisplayed({ timeout: 30_000, interval: 50 });
    const elapsed = Date.now() - started;
    process.stdout.write(`latency-ms ${String(elapsed)}\n`);
    if (elapsed >= BUDGET_MS) throw new Error(`latency ${String(elapsed)} ms over ${String(BUDGET_MS)} ms`);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
