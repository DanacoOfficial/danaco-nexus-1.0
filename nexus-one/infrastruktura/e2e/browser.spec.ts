import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerAccount, signInOnPortal } from './helpers';

// F14 in the Nexus One browser against the compose stack: the browser signs in with a Nexus
// account (OAuth 2.1 + PKCE through the portal, ADR-0019/0023) and its panels use the
// services. Service endpoints come from the run-time switches of ADR-0034.
const BROWSER =
  process.env.NEXUS_BROWSER ??
  join(import.meta.dirname, '../../chromium/src/out/linux-x64-testing/chrome');
const PORTAL = process.env.NEXUS_PORTAL ?? 'http://localhost:8443';
const ACCOUNT = process.env.NEXUS_ACCOUNT ?? 'http://localhost:47300';
const SYNC = process.env.NEXUS_SYNC ?? 'http://localhost:47301/chrome-sync';

test.skip(!existsSync(BROWSER), `Nexus One browser not built (${BROWSER})`);

let profile: string;
let nexus: BrowserContext;

test.beforeEach(async () => {
  profile = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'nexus-e2e-'));
  nexus = await chromium.launchPersistentContext(profile, {
    executablePath: BROWSER,
    headless: true,
    locale: 'en-US',
    // Playwright turns Sync off by default; the scenario needs it.
    ignoreDefaultArgs: ['--disable-sync'],
    // On Linux the UI language follows LANGUAGE, not --lang.
    env: { ...process.env, LANGUAGE: 'en_US' },
    args: [
      ...(process.env.NEXUS_BROWSER_LOG
        ? ['--enable-logging=stderr', `--vmodule=${process.env.NEXUS_BROWSER_LOG}`]
        : []),
      '--lang=en-US',
      '--no-first-run',
      `--nexus-account-origin=${ACCOUNT}`,
      `--nexus-sync-url=${SYNC}`,
      `--nexus-portal-origin=${PORTAL}`,
      `--nexus-cloud-api=${PORTAL}/cloud-api`,
      `--nexus-assistant-api=${PORTAL}/assistant-api`,
    ],
  });
});

test.afterEach(async () => {
  await nexus.close();
  rmSync(profile, { recursive: true, force: true });
});

async function signInBrowser(page: Page): Promise<string> {
  const email = `browser-${Date.now()}@example.test`;
  await registerAccount(page, email, 'Browser Test');

  const welcome = await nexus.newPage();
  await welcome.goto('chrome://nexus-welcome/');
  await expect(welcome.getByRole('heading', { name: 'Welcome to Nexus One' })).toBeVisible();
  const signinTab = nexus.waitForEvent('page');
  await welcome.locator('nx-button', { hasText: 'Sign in' }).click();
  const signin = await signinTab;
  // Signed out: the authorization request sends the tab to the portal sign-in page.
  await expect(signin).toHaveURL(new RegExp(`^${PORTAL}/signin\\?next=%2Foauth2%2Fauthorize`));
  await signInOnPortal(signin, email);
  // The portal returns to the authorization endpoint, which redirects with the code to the
  // browser, which exchanges it and signs the profile in.
  await expect(signin).toHaveURL(new RegExp(`^${ACCOUNT}/browser-signin/complete\\?code=`), {
    timeout: 30_000,
  });
  await expect(async () => {
    await welcome.reload();
    await expect(welcome.getByText('You are signed in.')).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return email;
}

test('signs the browser in with a Nexus account through the portal', async ({ page }) => {
  await signInBrowser(page);
});

test('Cloud panel and Sync of a signed-in browser', async ({ page }) => {
  // A top-chrome WebUI opened in a regular tab is killed by the browser ("bad Mojo message:
  // Incorrect scheme"); the panel has to be driven inside the side panel, whose WebContents is
  // not a tab. Until the harness attaches to it, NEXUS_BROWSER_PANELS=1 runs this anyway.
  test.fixme(!process.env.NEXUS_BROWSER_PANELS, 'panel must be driven in the side panel');
  const email = await signInBrowser(page);

  // The Cloud panel gets a token for nexus.cloud and lists the account's (empty) root folder
  // through the portal gateway.
  const cloud = await nexus.newPage();
  cloud.on('console', (message) => console.log(`[cloud panel] ${message.type()}: ${message.text()}`));
  await cloud.goto('chrome://nexus-cloud.top-chrome/');
  await expect(cloud.getByRole('heading', { name: 'Nexus Cloud', level: 1 })).toBeVisible({
    timeout: 30_000,
  });
  try {
    await expect(cloud.getByText('No files here yet')).toBeVisible({ timeout: 30_000 });
  } catch (error) {
    if (!cloud.isClosed()) console.log(await cloud.locator('body').ariaSnapshot());
    throw error;
  }

  // Sync: the signed-in profile commits its data (device info, preferences) to Nexus Sync, which
  // the account owner sees on the privacy page of the portal.
  await page.goto('/signin');
  await signInOnPortal(page, email);
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  await expect(async () => {
    await page.goto('/privacy');
    await expect(page.getByText('Nothing synchronized yet')).toHaveCount(0, { timeout: 2_000 });
    await expect(page.locator('dl dt').first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 90_000 });
});
