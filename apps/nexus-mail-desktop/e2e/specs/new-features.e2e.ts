// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/new-features.e2e.ts
// Responsibility:   Implements new-features.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * Settings sections and the combined inbox of the signed-in app. Like `mailbox.e2e.ts`, it needs the development stack
 * and `DANACO_NEXUS_1_E2E_TOKENS`; without them it is skipped.
 */
const tokens = process.env['DANACO_NEXUS_1_E2E_TOKENS'];
const openTab = async (name: string) => {
  const tab = await $(`[role="tab"]=${name}`);
  await tab.scrollIntoView({ block: 'nearest', inline: 'center' });
  await browser.execute(
    (element) => {
      element.click();
    },
    tab as unknown as HTMLElement,
  );
};
const module = (name: string) => $('nav[aria-label="Moduły"]').$(`button=${name}`);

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
    const settings = await module('Ustawienia');
    await settings.waitForDisplayed({ timeout: 30_000 });
    await settings.click();
    for (const section of [
      'Reguły',
      'Odpowiedź automatyczna',
      'Kategorie',
      'Konta zewnętrzne',
      'Dostęp do skrzynki',
    ]) {
      await openTab(section);
      await expect($(`[role="tab"]=${section}`)).toHaveAttribute('aria-selected', 'true');
    }
  });

  it('adds a rule with a condition and an action', async () => {
    await openTab('Reguły');
    await $('button=Dodaj regułę').click();
    await expect($('legend=Warunki')).toBeDisplayed();
    await expect($('legend=Działania')).toBeDisplayed();
    await $('button=Dodaj warunek').click();
    await $('button=Dodaj działanie').click();
  });

  it('adds a category', async () => {
    await openTab('Kategorie');
    await $('aria/Nazwa kategorii').setValue('Do sprawdzenia');
    await $('button=Dodaj kategorię').click();
    await expect($('[role="status"]=Kategorie zapisane.')).toBeDisplayed();
  });

  it('shows the combined inbox with the accounts to choose from', async () => {
    await module('Wszystkie skrzynki').click();
    await expect($('[role="group"][aria-label="Skrzynki"]')).toBeDisplayed();
    await expect($('button=Tylko nieprzeczytane')).toBeDisplayed();
  });

  it('offers snoozing and categories on an open message', async () => {
    await module('Poczta').click();
    await $('[role="option"]').waitForDisplayed({ timeout: 30_000 });
    const rows = await $$('[role="option"]');
    await rows[0]?.click();
    await expect($('button=Przypnij')).toBeDisplayed();
    await expect($('label=Odłóż')).toBeDisplayed();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
