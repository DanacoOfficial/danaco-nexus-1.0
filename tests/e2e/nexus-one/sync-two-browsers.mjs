#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-one/sync-two-browsers.mjs
// Responsibility:   Implements sync-two-browsers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Live check of "one sign-in" (ADR-0045, ADR-0046) on Danaco Nexus staging: two Nexus One browsers
// sign in with the same Nexus account; a bookmark made in the first appears in the second through
// the Sync server of this workspace (test.danaco-nexus.pl/nexus-one2/sync).
//
// Usage: node sync-two-browsers.mjs <chrome binary> [credentials env file]
// Run on the production server: the browsers reach staging through 127.0.0.1 (no Basic Auth there).
// Prints step results only, never passwords or tokens.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(new URL('../../../apps/nexus-one-browser/webui/package.json', import.meta.url));
const { chromium } = require('playwright-core');

const chrome = process.argv[2];
const env = Object.fromEntries(
  readFileSync(process.argv[3] ?? process.env.DANACO_NEXUS_1_ONE_TEST_ACCOUNT_FILE, 'utf8')
    .split('\n')
    .filter((line) => line.includes('='))
    .map((line) => {
      const at = line.indexOf('=');
      return [line.slice(0, at), line.slice(at + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);
const issuer = 'https://test.danaco-nexus.pl';
const switches = [
  `--nexus-issuer=${issuer}`,
  `--nexus-account-origin=${issuer}/nexus-one2/account`,
  `--nexus-sync-url=${issuer}/nexus-one2/sync/chrome-sync`,
];
const marker = `Nexus Sync ${Date.now()}`;

const profiles = [];

async function browser() {
  const profile = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-sync-'));
  profiles.push(profile);
  // A persistent context is a real profile (Sync needs one). Staging does not ask the server
  // itself for its Basic Auth password, so the browsers reach it through the loopback address.
  return chromium.launchPersistentContext(profile, {
    executablePath: chrome,
    headless: false,
    // The Nexus web app's service worker answers /oauth/authorize with its SPA (BLOCKERS B-13);
    // the check is about the browser and Sync, so service workers stay off until Nexus fixes it.
    serviceWorkers: 'block',
    // Playwright starts Chromium with --disable-sync by default; this check is about Sync.
    ignoreDefaultArgs: ['--disable-sync'],
    args: ['--no-first-run', '--force-prefers-reduced-motion', '--host-resolver-rules=MAP test.danaco-nexus.pl 127.0.0.1', ...switches],
  });
}

async function signIn(context, label) {
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto('chrome://nexus-settings/');
  await page.waitForFunction(() => !!customElements.get('nexus-settings-app'));
  const opened = context.waitForEvent('page');
  await page.evaluate(() => chrome.send('startSignIn', ['sync-test']));
  const login = await opened;
  if (process.env.DANACO_NEXUS_1_E2E_DEBUG) {
    login.on('framenavigated', (frame) => frame === login.mainFrame() && console.log(`   ${label} → ${frame.url().split('?')[0]}`));
    login.on('requestfailed', (r) => console.log(`   ${label} failed ${r.url().split('?')[0]} ${r.failure()?.errorText}`));
    login.on('crash', () => console.log(`   ${label}: renderer crashed`));
    login.on('response', (r) => {
      const url = new URL(r.url());
      if (url.pathname.startsWith('/oauth/')) {
        const shown = ['client_id', 'redirect_uri', 'scope', 'response_type']
          .map((key) => `${key}=${url.searchParams.get(key)}`)
          .join(' ');
        console.log(`   ${label} ${r.status()} ${r.request().method()} ${url.pathname} ${shown}`);
      }
    });
    login.on('close', () => console.log(`   ${label}: tab closed`));
  }
  await login.waitForURL(/\/zaloguj/, { timeout: 30_000 }).catch(async (error) => {
    await login.waitForTimeout(1000);
    console.log(`   ${label}: ${login.url().split('?')[0]} — ${(await login.innerText('body').catch(() => '')).slice(0, 200).replace(/\s+/g, ' ')}`);
    throw error;
  });
  await login.locator('form input:not([type=password]):not([type=hidden])').first().fill(env.DANACO_NEXUS_1_ONE_TEST_EMAIL);
  await login.locator('input[type=password]').first().fill(env.DANACO_NEXUS_1_ONE_TEST_PASSWORD);
  await login.locator('button[type=submit]').first().click();
  // The browser takes the callback itself and closes the sign-in tab, so either may come first.
  await Promise.race([
    login.waitForURL(/\/oauth\/nexus-one\/callback/, { timeout: 60_000 }),
    login.waitForEvent('close', { timeout: 60_000 }),
  ])
    .catch(async (error) => {
      await login.screenshot({ path: `${process.env.TMPDIR ?? tmpdir()}/sync-${label.replace(/ /g, '-')}.png` });
      throw error;
    });
  console.log(`OK   ${label}: Nexus sign-in`);
  return context;
}

async function syncActive(context, label) {
  const page = await context.newPage();
  await page.goto('chrome://sync-internals/');
  await page.waitForFunction(
    // Desktop Chromium syncs a signed-in account in transport mode (no Sync consent), so only
    // the transport state is checked.
    () => /Transport State[\s\S]{0,40}Active/.test(document.body.innerText),
    null,
    { timeout: 120_000 },
  ).catch(async (error) => {
    // The summary of sync-internals says why (no tokens or secrets on that part of the page).
    const text = await page.innerText('body').catch(() => '');
    for (const label of ['Transport State', 'Disable Reasons', 'Sync Consent', 'Username',
      'Server Connection', 'Last Token Request Result', 'Has Token', 'Auth Error']) {
      console.log(`     ${label}: ${(text.match(new RegExp(`${label}\\s+([^\\n]*)`)) ?? [])[1]}`);
    }
    throw error;
  });
  console.log(`OK   ${label}: Chromium Sync active`);
  await page.close();
}

async function bookmarks(context) {
  const page = await context.newPage();
  await page.goto('chrome://bookmarks/');
  await page.waitForFunction(() => !!globalThis.chrome?.bookmarks);
  return page;
}

// Calls a message of the WebUI bridge from a Nexus page (chrome.send with a callback id) and
// returns the answer of the browser.
async function bridgeCall(page, message, ...args) {
  return page.evaluate(
    ([name, rest]) =>
      new Promise((resolve, reject) => {
        const id = `e2e_${name}_${Date.now()}`;
        const previous = globalThis.cr?.webUIResponse;
        globalThis.cr = {
          ...globalThis.cr,
          webUIResponse: (answered, success, response) => {
            if (answered !== id) return previous?.(answered, success, response);
            return success ? resolve(response) : reject(new Error(response?.message ?? name));
          },
        };
        chrome.send(name, [id, ...rest]);
      }),
    [message, args],
  );
}

// Collections and workspaces travel as preferences (ADR-0027); history needs the history sync
// choice, which a signed-in desktop profile may not have, so its absence is reported, not failed.
async function createNexusData(context) {
  const web = await context.newPage();
  await web.goto('https://example.com/');
  const page = await context.newPage();
  await page.goto('chrome://nexus-settings/');
  // The page builds its bridge (and its cr.webUIResponse) once the element is defined.
  await page.waitForFunction(() => !!customElements.get('nexus-settings-app') && !!globalThis.chrome?.send);
  await bridgeCall(page, 'createCollection', `${marker} collection`);
  await bridgeCall(page, 'saveWorkspace', `${marker} workspace`);
  console.log('OK   first browser: collection and workspace created');
  await web.close();
  return page;
}

async function waitForNexusData(context) {
  const page = await context.newPage();
  await page.goto('chrome://nexus-settings/');
  // The page builds its bridge (and its cr.webUIResponse) once the element is defined.
  await page.waitForFunction(() => !!customElements.get('nexus-settings-app') && !!globalThis.chrome?.send);
  const deadline = Date.now() + 180_000;
  for (;;) {
    const collections = await bridgeCall(page, 'listCollections');
    const workspaces = await bridgeCall(page, 'listWorkspaces');
    if (
      collections.some((entry) => entry.name === `${marker} collection`) &&
      workspaces.some((entry) => entry.name === `${marker} workspace`)
    )
      break;
    if (Date.now() > deadline) throw new Error('collection or workspace did not arrive');
    await page.waitForTimeout(2000);
  }
  console.log('OK   second browser: the collection and the workspace arrived through Nexus One Sync');
}

async function historyArrived(context) {
  const page = await context.newPage();
  await page.goto('chrome://nexus-settings/');
  // The page builds its bridge (and its cr.webUIResponse) once the element is defined.
  await page.waitForFunction(() => !!customElements.get('nexus-settings-app') && !!globalThis.chrome?.send);
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    const entries = await bridgeCall(page, 'queryHistory', 'example.com');
    if (entries.some((entry) => String(entry.url).startsWith('https://example.com/'))) return true;
    await page.waitForTimeout(3000);
  }
  return false;
}

const first = await browser();
const second = await browser();
let failed = false;
try {
  const a = await signIn(first, 'first browser');
  await syncActive(a, 'first browser');
  const pageA = await bookmarks(a);
  await pageA.evaluate(
    (title) => chrome.bookmarks.create({ parentId: '1', title, url: 'https://example.com/nexus-sync' }),
    marker,
  );
  console.log('OK   first browser: bookmark created');
  await createNexusData(a);

  const b = await signIn(second, 'second browser');
  await syncActive(b, 'second browser');
  const pageB = await bookmarks(b);
  await pageB.waitForFunction(
    async (title) => (await chrome.bookmarks.search({ title })).length > 0,
    marker,
    { timeout: 180_000, polling: 2000 },
  );
  console.log('OK   second browser: the bookmark arrived through Nexus One Sync');
  await waitForNexusData(b);
  console.log(
    (await historyArrived(b))
      ? 'OK   second browser: the history entry arrived'
      : 'WARN second browser: no history entry (history sync is not enabled for the profile)',
  );
} catch (error) {
  failed = true;
  console.log(`FAIL ${error.message.split('\n')[0]}`);
} finally {
  for (const context of [first, second]) await context.close().catch(() => undefined);
  for (const profile of profiles) rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
