// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-one/nexus-one.spec.ts
// Responsibility:   Implements nexus-one.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SidePanel } from './side-panel';

// F14 on the current architecture (ADR-0043, ADR-0045, ADR-0051): the Nexus One browser signs in
// with a Nexus Home account (OAuth 2.1 + PKCE), Chromium Sync becomes active against Nexus One
// Sync, the assistant answers from the conversations of Nexus, and files go through the Nexus
// API (/api/cloud). The test account and addresses come from the stage credentials file
// (DANACO_NEXUS_1_ONE_TEST_ADDRESS, _EMAIL, _HASLO), the same one the smoke test uses.
// Tokens and passwords are never printed.
const CREDENTIALS =
  process.env.DANACO_NEXUS_1_ONE_TEST_ENV ??
  '/opt/test-secrets/nexus-one/staging-test-account.env';
// The built browser has no fixed place in the repository, so its path is required, not guessed.
const BROWSER = process.env.DANACO_NEXUS_1_BROWSER ?? '';
const CLIENT_ID = 'nexus-one-desktop';
const SCOPES =
  'openid email profile offline_access nexus.assistant nexus.cloud nexus.sync nexus.calendar nexus.browser_policy';

const env = existsSync(CREDENTIALS) ? readEnv(CREDENTIALS) : {};
const issuer = (env.DANACO_NEXUS_1_ONE_TEST_ADDRESS ?? '').replace(/\/$/, '');

test.skip(!issuer, `no stage credentials (${CREDENTIALS})`);

function readEnv(path: string): Record<string, string> {
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => line.includes('=') && !line.trimStart().startsWith('#'))
      .map((line) => {
        const at = line.indexOf('=');
        return [line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^["']|["']$/g, '')];
      }),
  );
}

const b64url = (data: Buffer) => data.toString('base64url');

/** The browser tab of the sign-in flow: Home login form, then the callback taken by the browser. */
async function signInBrowser(context: BrowserContext) {
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto('chrome://nexus-settings/');
  await page.waitForFunction(() => !!customElements.get('nexus-settings-app'));
  const opened = context.waitForEvent('page');
  await page.evaluate(() => (globalThis as any).chrome.send('startSignIn', ['e2e']));
  const login = await opened;
  await login.waitForURL(/\/zaloguj/, { timeout: 30_000 });
  await login.locator('form input:not([type=password]):not([type=hidden])').first().fill(env.DANACO_NEXUS_1_ONE_TEST_EMAIL!);
  await login.locator('input[type=password]').first().fill(env.DANACO_NEXUS_1_ONE_TEST_PASSWORD!);
  await login.locator('button[type=submit]').first().click();
  // The browser takes the callback itself and closes the tab, so either may come first.
  await Promise.race([
    login.waitForURL(/\/oauth\/nexus-one\/callback/, { timeout: 60_000 }),
    login.waitForEvent('close', { timeout: 60_000 }),
  ]);
}

let profile: string;
let nexus: BrowserContext;

test.describe('browser', () => {
  test.beforeAll(() => {
    if (!BROWSER)
      throw new Error(
        'DANACO_NEXUS_1_BROWSER is not set: point it at the built Nexus One browser executable (see e2e/README.md).',
      );
    if (!existsSync(BROWSER))
      throw new Error(`DANACO_NEXUS_1_BROWSER points at a missing file: ${BROWSER} (build the browser first).`);
  });

  test.beforeEach(async () => {
    profile = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-e2e-'));
    const host = new URL(issuer).host;
    nexus = await chromium.launchPersistentContext(profile, {
      executablePath: BROWSER,
      // Side panels exist only in a windowed browser (run under xvfb-run, see package.json).
      headless: !process.env.DISPLAY,
      locale: 'en-US',
      // Playwright turns Sync off by default; the scenario needs it.
      ignoreDefaultArgs: ['--disable-sync'],
      // The Nexus web app's service worker answers /oauth/authorize with its SPA (BLOCKERS B-13).
      serviceWorkers: 'block',
      env: { ...process.env, LANGUAGE: 'en_US' },
      args: [
        '--lang=en-US',
        '--no-first-run',
        `--nexus-issuer=${issuer}`,
        `--nexus-account-origin=${issuer}/nexus-one2/konto`,
        `--nexus-sync-url=${issuer}/nexus-one2/sync/chrome-sync`,
        ...(process.env.DANACO_NEXUS_1_E2E_LOOPBACK ? [`--host-resolver-rules=MAP ${host} 127.0.0.1`] : []),
      ],
    });
  });

  test.afterEach(async () => {
    await nexus.close();
    rmSync(profile, { recursive: true, force: true });
  });

  test('signs in with Nexus Home (PKCE) and Chromium Sync becomes active', async () => {
    await signInBrowser(nexus);
    const page = await nexus.newPage();
    await page.goto('chrome://sync-internals/');
    // Desktop Chromium syncs a signed-in account in transport mode, so only that state is checked.
    await page.waitForFunction(() => /Transport State[\s\S]{0,40}Active/.test(document.body.innerText), null, {
      timeout: 120_000,
    });
  });

  test('assistant side panel answers from the conversations of Nexus', async () => {
    test.skip(!process.env.DISPLAY, 'side panels need a windowed browser (xvfb-run)');
    test.setTimeout(300_000);
    await signInBrowser(nexus);
    const tab = await nexus.newPage();
    await tab.goto('chrome://version/');
    // Ctrl+Shift+. opens the sidebar on the assistant; it gets a token for nexus.assistant.
    const panel = await SidePanel.open(nexus, tab, /^chrome:\/\/nexus-assistant\.top-chrome\//);
    try {
      await panel.evaluate(`(async () => {
        await customElements.whenDefined('nexus-assistant-app');
        const app = document.querySelector('nexus-assistant-app');
        for (let i = 0; !app?.config; i++) {
          if (i > 100) throw new Error('assistant panel has no service configuration');
          await new Promise((r) => setTimeout(r, 100));
        }
        app.draft = 'Reply with one word: hello';
        await app.updateComplete;
        void app.send(new Event('submit', { cancelable: true })).catch(() => {});
      })()`);
      await expect(async () => {
        const answer = await panel.evaluate<{ busy: string | null; text: string; error: string }>(
          `(() => {
            const last = [...document.querySelectorAll('.turn--assistant')].at(-1);
            return {
              busy: last?.getAttribute('aria-busy') ?? null,
              text: last?.querySelector('.turn__text')?.textContent?.trim() ?? '',
              error: document.querySelector('nx-alert[tone=danger]')?.textContent ?? '',
            };
          })()`,
        );
        expect(answer.error).toBe('');
        expect(answer.busy).toBe('false');
        expect(answer.text).not.toBe('');
      }).toPass({ timeout: 150_000 });
    } finally {
      await panel.close();
    }
  });
});

test.describe('Nexus API with the token of the browser client', () => {
  let bearer: Record<string, string>;

  test.beforeAll(async ({ playwright }) => {
    const request = await playwright.request.newContext({ ignoreHTTPSErrors: false });
    const login = await request.post(`${issuer}/api/konto/logowanie`, {
      headers: { 'x-nexus-request': '1' },
      data: { email: env.DANACO_NEXUS_1_ONE_TEST_EMAIL, password: env.DANACO_NEXUS_1_ONE_TEST_PASSWORD },
    });
    expect(login.status()).toBe(200);

    const verifier = b64url(randomBytes(48));
    const state = b64url(randomBytes(16));
    const redirect = `${issuer}/oauth/nexus-one/callback`;
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: redirect,
      scope: SCOPES,
      state,
      nonce: b64url(randomBytes(16)),
      code_challenge: b64url(createHash('sha256').update(verifier).digest()),
      code_challenge_method: 'S256',
      device_id: '00000000-0000-4000-8000-0000000000e2',
      device_name: 'Nexus One (E2E)',
    });
    const authorize = await request.get(`${issuer}/oauth/authorize?${query}`, { maxRedirects: 0 });
    expect([302, 303]).toContain(authorize.status());
    const callback = new URL(authorize.headers()['location']!);
    expect(callback.pathname).toBe('/oauth/nexus-one/callback');
    expect(callback.searchParams.get('state')).toBe(state);

    const exchange = await request.post(`${issuer}/oauth/token`, {
      form: {
        grant_type: 'authorization_code',
        code: callback.searchParams.get('code')!,
        redirect_uri: redirect,
        client_id: CLIENT_ID,
        code_verifier: verifier,
      },
    });
    expect(exchange.status()).toBe(200);
    const tokens = (await exchange.json()) as { refresh_token: string };
    const api = await request.post(`${issuer}/oauth/token`, {
      form: {
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
        client_id: CLIENT_ID,
        resource: 'nexus-api',
      },
    });
    expect(api.status()).toBe(200);
    bearer = { authorization: `Bearer ${((await api.json()) as { access_token: string }).access_token}` };
    await request.dispose();
  });

  test('assistant: a conversation with page context streams run events', async ({ request }) => {
    const created = await request.post(`${issuer}/api/conversations`, { headers: bearer, data: {} });
    expect([200, 201]).toContain(created.status());
    const { id } = (await created.json()) as { id: string };
    const sent = await request.post(`${issuer}/api/conversations/${id}/messages`, {
      headers: bearer,
      data: {
        text: 'Odpowiedz jednym słowem: jaki jest tytuł tej strony?',
        kontekst_strony: {
          adres: 'https://example.com/',
          tytul: 'Przykładowa domena',
          tekst: 'Example Domain. This domain is for use in examples.',
        },
      },
    });
    expect(sent.status()).toBe(202);
    const { run_id: runId } = (await sent.json()) as { run_id: string };

    const events = await fetch(`${issuer}/api/runs/${runId}/events`, {
      headers: { ...bearer, accept: 'text/event-stream' },
    });
    expect(events.status).toBe(200);
    const names: string[] = [];
    let current = '';
    let buffer = '';
    const reader = events.body!.getReader();
    const decoder = new TextDecoder();
    for (let done = false; !done; ) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines.map((l) => l.replace(/\r$/, ''))) {
        if (line.startsWith('event:')) current = line.slice(6).trim();
        else if (line === '' && current) {
          names.push(current);
          done = ['run.completed', 'run.failed', 'run.cancelled'].includes(current);
          current = '';
        }
      }
    }
    await reader.cancel();
    expect(names).toContain('run.completed');
    expect(names).toContain('text.delta');

    const listed = await request.get(`${issuer}/api/conversations`, { headers: bearer });
    expect(listed.status()).toBe(200);
  });

  test('files: upload, version, rename, trash through /api/cloud', async ({ request }) => {
    const name = `nexus-one-e2e-${randomBytes(4).toString('hex')}.txt`;
    const renamed = `renamed-${name}`;
    const put = await request.put(`${issuer}/api/cloud/plik?path=${encodeURIComponent(`/${name}`)}`, {
      headers: { ...bearer, 'content-type': 'text/plain' },
      data: 'Nexus One E2E',
    });
    expect(put.status()).toBe(200);
    try {
      const versions = await request.get(`${issuer}/api/cloud/wersje?path=${encodeURIComponent(`/${name}`)}`, { headers: bearer });
      expect(versions.status()).toBe(200);
      const rename = await request.post(`${issuer}/api/cloud/zmien-nazwe`, { headers: bearer, data: { path: `/${name}`, name: renamed } });
      expect(rename.status()).toBe(200);
      const drive = await request.post(`${issuer}/api/nexus-one/chmura/dostep`, { headers: bearer, data: {} });
      // Device drive access depends on the plan: 200 with WebDAV data, or 402 without cloud sync.
      expect([200, 402]).toContain(drive.status());
    } finally {
      const removed = await request.post(`${issuer}/api/cloud/usun`, { headers: bearer, data: { paths: [`/${renamed}`, `/${name}`] } });
      expect([200, 404]).toContain(removed.status());
    }
    const trash = await request.get(`${issuer}/api/cloud/kosz`, { headers: bearer });
    expect(trash.status()).toBe(200);
    expect(((await trash.json()) as { name: string }[]).some((item) => item.name === renamed)).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
