import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { $, browser, expect } from '@wdio/globals';

/**
 * Registration from the desktop app (decisions of 12.10.2026 on the account starting at Nexus Home, ADR-0108): "Utwórz konto Nexus" sends the person to the
 * registration page of Nexus Home, Home makes the account (its address is also the mailbox) and returns to the
 * sign-in request, and the app signs in to the new account without a second login.
 *
 * Needs the development stack (`tests/e2e/stack.sh up`): `NEXUS_E2E_HOME_URL` is the address of Nexus Home and
 * `NEXUS_E2E_ACCOUNT_DOMAIN` the domain of account addresses (`E2E_HOME_URL` and `E2E_ACCOUNT_DOMAIN` of `e2e.env`).
 * The system browser cannot be driven from here, so the spec takes the address the app would open (the call of the
 * opener plugin is recorded), makes the registration against Home as the page would, follows the sign-in request
 * to the address of return and hands that address to the running app as the system does. Without the variables the
 * spec is skipped.
 */
const home = process.env['NEXUS_E2E_HOME_URL'];
const domain = process.env['NEXUS_E2E_ACCOUNT_DOMAIN'];

const application = resolve(import.meta.dirname, '../../src-tauri/target/release/nexus-mail-desktop');

describe('Registration from the desktop app', function () {
  before(function () {
    if (!home || !domain) this.skip();
    // Nobody is signed in: the key store holds no tokens of an earlier run.
    try {
      execFileSync('secret-tool', ['clear', 'service', 'pl.danaco-core.nexus-mail', 'username', 'tokens']);
    } catch {
      // nothing was stored
    }
  });

  it('opens the registration page of Nexus Home that returns to the sign-in request', async () => {
    await browser.url('tauri://localhost/');
    await $('#sign-in-title').waitForDisplayed();
    await browser.execute(() => {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__: { invoke: (command: string, args?: { url?: string }, options?: unknown) => Promise<unknown> };
        }
      ).__TAURI_INTERNALS__;
      const original = internals.invoke.bind(internals);
      const opened: string[] = [];
      (window as unknown as { __opened: string[] }).__opened = opened;
      internals.invoke = (command, args, options) => {
        if (command === 'plugin:opener|open_url') {
          opened.push(String(args?.url));
          return Promise.resolve(null);
        }
        return original(command, args, options);
      };
    });

    await $('button=Utwórz konto Nexus').click();
    await browser.waitUntil(
      async () => (await browser.execute(() => (window as unknown as { __opened: string[] }).__opened.length)) > 0,
      { timeout: 15_000 },
    );
    const url = new URL(
      await browser.execute(() => (window as unknown as { __opened: string[] }).__opened[0] ?? ''),
    );
    expect(`${url.origin}${url.pathname}`).toBe(`${home}/zaloz-konto`);
    expect(url.searchParams.get('next')).toMatch(/^\/oauth\/authorize\?/);
    // The app waits for the return and lets the person cancel.
    await expect($('button=Anuluj')).toBeDisplayed();
  });

  it('signs in to the new account after the registration', async () => {
    const opened = await browser.execute(() => (window as unknown as { __opened: string[] }).__opened[0] ?? '');
    const next = new URL(opened).searchParams.get('next') ?? '';
    const name = `d${randomBytes(4).toString('hex')}`;

    const registered = await fetch(`${home}/api/konto/rejestracja`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-nexus-request': '1' },
      body: JSON.stringify({
        nazwa: name,
        password: `Nx-${randomBytes(12).toString('base64url')}`,
        name: 'Ewa Testowa',
        zgoda: true,
        next,
      }),
    });
    expect(registered.status).toBe(201);
    const cookie = (registered.headers.get('set-cookie') ?? '').split(';')[0] ?? '';

    // Home continues the sign-in request of the app and answers with the address the system hands to the app.
    const authorize = await fetch(`${home}${next}`, { headers: { cookie }, redirect: 'manual' });
    const callback = authorize.headers.get('location') ?? '';
    expect(callback).toMatch(/^pl\.danaco-core\.nexus-mail:\/\/callback\?/);

    const second = spawn(application, [callback], { stdio: 'ignore' });
    const exited = await new Promise<number | null>((done) => {
      second.once('exit', (code) => {
        done(code);
      });
    });
    expect(exited).toBe(0);

    const folders = await $('nav[aria-label="Foldery"]');
    await folders.waitForDisplayed({ timeout: 60_000 });
    await expect($('button=Odebrane')).toBeDisplayed();
    expect(await browser.getWindowHandles()).toHaveLength(1);
  });
});
