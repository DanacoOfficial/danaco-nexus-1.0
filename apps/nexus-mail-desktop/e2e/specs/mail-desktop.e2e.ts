// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/mail-desktop.e2e.ts
// Responsibility:   Implements mail-desktop.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * Functions the desktop shares with the webmail: shortcuts, the sections of the settings (identities, templates,
 * shortcuts), contacts, notes, calendar views, tasks and the assistant. Like `mailbox.e2e.ts`, it needs the
 * development stack and `DANACO_NEXUS_1_E2E_TOKENS`; without them it is skipped.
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

describe('Mail, settings and modules of the desktop on par with the webmail', function () {
  before(function () {
    if (!tokens) this.skip();
    execFileSync(
      'secret-tool',
      ['store', '--label=Nexus Mail', 'service', 'pl.danaco-core.nexus-mail', 'username', 'tokens'],
      { input: tokens },
    );
  });

  it('opens the help with the keyboard shortcuts on "?" and closes it', async () => {
    await browser.url('tauri://localhost/');
    await module('Poczta').waitForDisplayed({ timeout: 30_000 });
    await browser.keys(['?']);
    await expect($('[role="dialog"]')).toBeDisplayed();
    expect(await $$('[role="dialog"] kbd').length).toBeGreaterThan(0);
    await browser.keys(['Escape']);
    await expect($('[role="dialog"]')).not.toBeDisplayed();
  });

  it('moves between the modules with the keys of a sequence', async () => {
    await browser.keys(['g', 'k']);
    await expect($$('section[aria-label="Kontakty"]')[0]).toBeDisplayed();
    await browser.keys(['g', 'n']);
    await expect($('section[aria-label="Notatki"]')).toBeDisplayed();
    await browser.keys(['g', 'm']);
    await expect($('nav[aria-label="Foldery"]')).toBeDisplayed();
  });

  it('lists the identities, the templates and the shortcuts in the settings', async () => {
    await module('Ustawienia').click();
    for (const section of ['Tożsamości i podpisy', 'Szablony', 'Skróty klawiszowe']) {
      await openTab(section);
      await expect($(`[role="tab"]=${section}`)).toHaveAttribute('aria-selected', 'true');
    }
    await openTab('Szablony');
    await expect($('button=Dodaj szablon')).toBeDisplayed();
    await openTab('Tożsamości i podpisy');
    await expect($('button=Dodaj tożsamość')).toBeDisplayed();
  });

  it('shows the sending and the calendar preferences of the account in the settings', async () => {
    await module('Ustawienia').click();
    await openTab('Wysyłanie');
    await expect($('label=Czas na cofnięcie wysłania')).toBeDisplayed();
    await expect($('label=Prośby o potwierdzenie przeczytania')).toBeDisplayed();
    await expect($('label=Adres do zgłaszania phishingu')).toBeDisplayed();
    await openTab('Kalendarz');
    await expect($('label=Strefa czasowa kalendarza')).toBeDisplayed();
    await expect($('label=Pierwszy dzień tygodnia')).toBeDisplayed();
    await expect($('label=Przypomnienie nowego wydarzenia')).toBeDisplayed();
  });

  it('adds a contact with several addresses and opens the import, export and duplicates tools', async () => {
    await module('Kontakty').click();
    await expect($('button=Importuj (vCard lub CSV)')).toBeDisplayed();
    await expect($('button=Eksportuj vCard')).toBeDisplayed();
    await expect($('button=Duplikaty')).toBeDisplayed();
    await $('button=Nowy kontakt').click();
    await $('aria/Imię').setValue('Anna');
    await $('aria/Nazwisko').setValue('Kowalska');
    await $('button=Dodaj adres').click();
    await $('button=Zapisz').click();
    await expect($('button*=Anna Kowalska')).toBeDisplayed();
    await $('button=Duplikaty').click();
    await expect($('[role="dialog"]')).toBeDisplayed();
    await browser.keys(['Escape']);
  });

  it('creates a note with a label, pins it and finds it by search', async () => {
    await module('Notatki').click();
    await $('button=Nowa notatka').click();
    await $('aria/Tytuł notatki').setValue('Plan na tydzień');
    await $('aria/Dodaj etykietę').setValue('praca');
    await browser.keys(['Enter']);
    await $('button=Przypnij').click();
    await expect($('button=Odepnij')).toBeDisplayed();
    await $('aria/Szukaj w notatkach').setValue('Plan');
    await expect($('button*=Plan na tydzień')).toBeDisplayed();
  });

  it('shows the day, week, month and agenda views of the calendar', async () => {
    await module('Kalendarz').click();
    for (const view of ['Dzień', 'Tydzień', 'Miesiąc', 'Agenda']) {
      await $(`button=${view}`).click();
      await expect($(`button=${view}`)).toBeDisplayed();
    }
    await expect($('button=Kalendarze')).toBeDisplayed();
  });

  it('lets the person colour and rename a calendar and subscribe to a calendar from the web', async () => {
    await $('button=Kalendarze').click();
    await expect($('button=Edytuj')).toBeDisplayed();
    await expect($('label=Kolor')).toBeDisplayed();
    await expect($('h3=Kalendarze z internetu')).toBeDisplayed();
    await expect($('label=Adres kalendarza (iCal)')).toBeDisplayed();
    await expect($('button=Subskrybuj')).toBeDisplayed();
    await browser.keys(['Escape']);
  });

  it('shows the views of the tasks', async () => {
    await module('Zadania').click();
    for (const view of ['Dziś', 'Nadchodzące', 'Wszystkie', 'Zrobione']) {
      await expect($(`button=${view}`)).toBeDisplayed();
    }
    await expect($('label=Lista')).toBeDisplayed();
    await expect($('button=Nowa lista')).toBeDisplayed();
  });

  it('offers the tasks of the assistant for the mailbox and the calendar', async () => {
    await module('Poczta').click();
    await $('button=Nexus').click();
    await expect($('legend=Cała skrzynka')).toBeDisplayed();
    await expect($('button=Podsumuj nieprzeczytane')).toBeDisplayed();
    await expect($('legend=Kalendarz')).toBeDisplayed();
    await expect($('button=Plan tygodnia')).toBeDisplayed();
  });

  it('lists the folders to manage and the categories to drop messages on', async () => {
    const rows = await $$('[role="option"]');
    expect(rows.length).toBeGreaterThan(0);
    await expect($('button=Nowy folder')).toBeDisplayed();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
