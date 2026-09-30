import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerAccount, signInOnPortal } from './helpers';
import { SidePanel } from './side-panel';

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
    // Side panels exist only in a windowed browser (run under xvfb-run, see package.json).
    headless: !process.env.DISPLAY,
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

test('Sync of a signed-in browser reaches Nexus Sync', async ({ page }) => {
  const email = await signInBrowser(page);
  // The signed-in profile commits its data (device info, preferences) to Nexus Sync, which the
  // account owner sees on the privacy page of the portal.
  await page.goto('/signin');
  await signInOnPortal(page, email);
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  await expect(async () => {
    await page.goto('/privacy');
    await expect(page.getByText('Nothing synchronized yet')).toHaveCount(0, { timeout: 2_000 });
    await expect(page.locator('dl dt').first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 90_000 });
});


test('assistant side panel answers with the local model', async ({ page }) => {
  test.skip(!process.env.DISPLAY, 'side panels need a windowed browser (xvfb-run)');
  test.setTimeout(300_000);
  await signInBrowser(page);
  const tab = await nexus.newPage();
  await tab.goto('chrome://version/');
  // Ctrl+Shift+. opens the sidebar on the assistant; it gets a token for nexus.assistant and
  // streams the answer of the model through the portal gateway.
  const panel = await SidePanel.open(nexus, tab, /^chrome:\/\/nexus-assistant\.top-chrome\//);
  try {
    expect(await panel.evaluate<number>('1 + 1')).toBe(2);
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
