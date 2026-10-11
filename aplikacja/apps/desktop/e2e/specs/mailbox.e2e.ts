import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * The signed-in flow needs the development stack of the servers (`dev-stack.sh up`) and a Nexus Home
 * account with a mailbox. `NEXUS_E2E_TOKENS` holds the JSON the app keeps in the key store (access token,
 * refresh token, expiry); it is written to the system key store before the app starts, so the sign-in
 * screen is skipped. Without it the spec is skipped.
 */
const tokens = process.env['NEXUS_E2E_TOKENS'];

describe('Signed-in mailbox of the desktop app', function () {
  before(function () {
    if (!tokens) this.skip();
    execFileSync(
      'secret-tool',
      ['store', '--label=Nexus Mail', 'service', 'pl.danaco-core.nexus-mail', 'username', 'tokens'],
      {
        input: tokens,
      },
    );
  });

  it('shows the folders and the inbox', async () => {
    await browser.url('tauri://localhost/');
    const folders = await $('nav[aria-label="Foldery"]');
    await folders.waitForDisplayed({ timeout: 30_000 });
    await expect($('button=Odebrane')).toBeDisplayed();
  });

  it('opens a message in the reader with an isolated frame', async () => {
    const rows = await $$('[role="option"]');
    expect(rows.length).toBeGreaterThan(0);
    await rows[0]?.click();
    const frame = await $('iframe.message-frame');
    await frame.waitForDisplayed();
    expect(await frame.getAttribute('sandbox')).not.toContain('allow-scripts');
  });

  it('writes a message in a separate window', async () => {
    await $('button=Napisz wiadomość').click();
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2, { timeout: 15_000 });
    const [main, compose] = await browser.getWindowHandles();
    await browser.switchToWindow(compose ?? '');
    await $('input[aria-label="Temat"], label=Temat').waitForDisplayed();
    await browser.closeWindow();
    await browser.switchToWindow(main ?? '');
  });

  it('switches between the modules', async () => {
    for (const name of ['Kalendarz', 'Zadania', 'Kontakty', 'Notatki', 'Ustawienia', 'Poczta']) {
      await $(`nav[aria-label="Moduły"] button=${name}`).click();
      await expect($(`nav[aria-label="Moduły"] button=${name}`)).toHaveAttribute('aria-current', 'page');
    }
  });
});
