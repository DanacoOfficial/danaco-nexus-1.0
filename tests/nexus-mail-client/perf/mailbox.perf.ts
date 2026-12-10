// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/perf/mailbox.perf.ts
// Responsibility:   Implements mailbox.perf.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { createUser, signInToMail } from '../e2e/accounts';

const MESSAGES = Number(process.env['PERF_MESSAGES'] ?? 10_000);
const RUNS = Number(process.env['PERF_RUNS'] ?? 10);
const OUTPUT = process.env['PERF_OUTPUT'] ?? '.run/perf/mailbox.jsonl';
const SMTP_LOAD = new URL('../../../tools/nexus-mail-stack/perf/smtp-load.mjs', import.meta.url).pathname;

/**
 * One JMAP request through the webmail BFF (the path a signed-in browser uses), timed in the page: the session
 * at `/bff/jmap/session` as in `client/connection.ts`, the API address of the mail server under the `/bff` prefix.
 */
function timed(page: Page, methodCalls: unknown[]) {
  return page.evaluate(async (methodCalls) => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail'] ?? '';
    const body = JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
      methodCalls,
    }).replaceAll('ACCOUNT', accountId);
    const started = performance.now();
    const response = await fetch(`/bff${new URL(session.apiUrl, location.origin).pathname}`, {
      method: 'POST',
      headers,
      body,
    });
    const answer = (await response.json()) as {
      methodResponses: [string, Record<string, unknown>, string][];
    };
    return { ms: performance.now() - started, answer };
  }, methodCalls);
}

const quantile = (values: number[], q: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
};

/**
 * Infrastructure phase measurement: a mailbox with MESSAGES messages delivered over SMTP, then RUNS repetitions of
 * the first page of the list (query + get of 50 messages, as the webmail opens a folder), the same
 * with threads collapsed, and a full-text search. Median and p95 are written to OUTPUT.
 */
test('mailbox of 10 000 messages: list and search latency', async ({ page }) => {
  test.setTimeout(3_600_000);
  const user = await createUser();
  execFileSync(
    'node',
    [
      SMTP_LOAD,
      '--port',
      '12525',
      '--to',
      user.email,
      '--count',
      String(MESSAGES),
      '--connections',
      '20',
      '--runs',
      '1',
    ],
    { stdio: 'inherit' },
  );

  // The same sign-in as the e2e scenarios: webmail start page, Nexus Home form, mailbox.
  await signInToMail(page, user);

  // Delivery finishes asynchronously; wait until every message is in the store.
  await expect(async () => {
    const { answer } = await timed(page, [
      ['Email/query', { accountId: 'ACCOUNT', calculateTotal: true, limit: 1 }, 'q'],
    ]);
    expect(Number(answer.methodResponses[0]![1]['total'])).toBeGreaterThanOrEqual(MESSAGES);
  }).toPass({ timeout: 600_000, intervals: [5000] });

  const page50 = (collapse: boolean) => [
    [
      'Email/query',
      {
        accountId: 'ACCOUNT',
        sort: [{ property: 'receivedAt', isAscending: false }],
        limit: 50,
        collapseThreads: collapse,
      },
      'q',
    ],
    [
      'Email/get',
      {
        accountId: 'ACCOUNT',
        '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
        properties: ['subject', 'from', 'receivedAt', 'preview', 'keywords', 'threadId'],
      },
      'g',
    ],
  ];
  const scenarios: Record<string, unknown[]> = {
    list: page50(false),
    threads: page50(true),
    search: [['Email/query', { accountId: 'ACCOUNT', filter: { text: 'perf r1-4242' }, limit: 50 }, 's']],
  };
  const results: Record<string, number[]> = {};
  for (let run = 0; run < RUNS; run += 1) {
    for (const [name, calls] of Object.entries(scenarios)) {
      const { ms, answer } = await timed(page, calls);
      expect(answer.methodResponses[0]![0]).not.toBe('error');
      (results[name] ??= []).push(ms);
    }
  }
  const median = (values: number[]) => quantile(values, 0.5);
  const summary = Object.fromEntries(
    Object.entries(results).map(([name, values]) => [
      name,
      {
        median: Math.round(median(values) * 10) / 10,
        p95: Math.round(quantile(values, 0.95) * 10) / 10,
        runs: values.length,
      },
    ]),
  );
  const line = JSON.stringify({ at: new Date().toISOString(), messages: MESSAGES, summary, raw: results });
  execFileSync('mkdir', ['-p', '.run/perf']);
  appendFileSync(OUTPUT, `${line}\n`);
  process.stdout.write(`${line}\n`);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
