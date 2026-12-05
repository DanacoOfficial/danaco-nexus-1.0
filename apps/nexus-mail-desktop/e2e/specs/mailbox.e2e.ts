// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/mailbox.e2e.ts
// Responsibility:   Implements mailbox.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * Signed-in flow on `tests/e2e/stack.sh up`: `DANACO_NEXUS_1_E2E_TOKENS` (from `tests/e2e/native-account.mjs`) is the key
 * store entry of the app, written before it starts, so the sign-in screen is skipped. Without it the spec is skipped.
 */
const tokens = process.env['DANACO_NEXUS_1_E2E_TOKENS'];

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
    await expect(folders.$('button*=Odebrane')).toBeDisplayed();
  });

  it('opens a message in the reader with an isolated frame', async () => {
    await $('[role="option"]').waitForDisplayed({ timeout: 30_000 });
    const rows = await $$('[role="option"]');
    await rows[0]?.click();
    const frame = await $('iframe.message-frame');
    await frame.waitForDisplayed();
    expect(await frame.getAttribute('sandbox')).not.toContain('allow-scripts');
  });

  it('writes a message in a separate window', async () => {
    const main = await browser.getWindowHandle();
    await $('button=Napisz wiadomość').click();
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2, { timeout: 15_000 });
    // WebKitWebDriver does not keep the order of opening in the list of windows.
    const compose = (await browser.getWindowHandles()).find((handle) => handle !== main);
    await browser.switchToWindow(compose ?? '');
    await $('aria/Temat').waitForDisplayed({ timeout: 20_000 });
    await browser.closeWindow();
    await browser.switchToWindow(main);
  });

  it('switches between the modules', async () => {
    for (const name of ['Kalendarz', 'Zadania', 'Kontakty', 'Notatki', 'Ustawienia', 'Poczta']) {
      const module = $('nav[aria-label="Moduły"]').$(`button=${name}`);
      await module.click();
      await expect(module).toHaveAttribute('aria-current', 'page');
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
