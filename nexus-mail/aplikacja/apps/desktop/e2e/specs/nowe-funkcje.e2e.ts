import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * Settings sections and the combined inbox of the signed-in app. Like `mailbox.e2e.ts`, it needs the development stack
 * and `NEXUS_E2E_TOKENS`; without them it is skipped.
 */
const tokens = process.env['NEXUS_E2E_TOKENS'];
const MODULES = 'nav[aria-label="Moduły"]';

describe('Rules, automatic reply, categories, accounts and the combined inbox', function () {
  before(function () {
    if (!tokens) this.skip();
    execFileSync(
      'secret-tool',
      ['store', '--label=Nexus Mail', 'service', 'pl.danaco-core.nexus-mail', 'username', 'tokens'],
      { input: tokens },
    );
  });

  it('opens the sections of the settings', async () => {
    await browser.url('tauri://localhost/');
    const settings = await $(`${MODULES} button=Ustawienia`);
    await settings.waitForDisplayed({ timeout: 30_000 });
    await settings.click();
    for (const section of ['Reguły', 'Odpowiedź automatyczna', 'Kategorie', 'Konta zewnętrzne', 'Dostęp do skrzynki']) {
      await $(`[role="tab"]=${section}`).click();
      await expect($(`[role="tab"]=${section}`)).toHaveAttribute('aria-selected', 'true');
    }
  });

  it('adds a rule with a condition and an action', async () => {
    await $('[role="tab"]=Reguły').click();
    await $('button=Dodaj regułę').click();
    await expect($('legend=Warunki')).toBeDisplayed();
    await expect($('legend=Działania')).toBeDisplayed();
    await $('button=Dodaj warunek').click();
    await $('button=Dodaj działanie').click();
  });

  it('adds a category', async () => {
    await $('[role="tab"]=Kategorie').click();
    await $('input[aria-label="Nazwa kategorii"], label=Nazwa kategorii').setValue('Do sprawdzenia');
    await $('button=Dodaj kategorię').click();
    await expect($('[role="status"]=Kategorie zapisane.')).toBeDisplayed();
  });

  it('shows the combined inbox with the accounts to choose from', async () => {
    await $(`${MODULES} button=Wszystkie skrzynki`).click();
    await expect($('[role="group"][aria-label="Skrzynki"]')).toBeDisplayed();
    await expect($('button=Tylko nieprzeczytane')).toBeDisplayed();
  });

  it('offers snoozing and categories on an open message', async () => {
    await $(`${MODULES} button=Poczta`).click();
    const rows = await $$('[role="option"]');
    expect(rows.length).toBeGreaterThan(0);
    await rows[0]?.click();
    await expect($('button=Przypnij')).toBeDisplayed();
    await expect($('select[aria-label="Odłóż"], label=Odłóż')).toBeDisplayed();
  });
});
