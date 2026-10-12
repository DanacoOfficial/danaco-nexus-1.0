import { execFileSync } from 'node:child_process';
import { $, $$, browser, expect } from '@wdio/globals';

/**
 * Functions the desktop shares with the webmail: shortcuts, the sections of the settings (identities, templates,
 * shortcuts), contacts, notes, calendar views, tasks and the assistant. Like `mailbox.e2e.ts`, it needs the
 * development stack and `NEXUS_E2E_TOKENS`; without them it is skipped.
 */
const tokens = process.env['NEXUS_E2E_TOKENS'];
const MODULES = 'nav[aria-label="Moduły"]';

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
    await $(`${MODULES} button=Poczta`).waitForDisplayed({ timeout: 30_000 });
    await browser.keys(['?']);
    await expect($('[role="dialog"]')).toBeDisplayed();
    await expect($('dt kbd=g, i')).toBeDisplayed();
    await browser.keys(['Escape']);
    await expect($('[role="dialog"]')).not.toBeDisplayed();
  });

  it('moves between the modules with the keys of a sequence', async () => {
    await browser.keys(['g', 'k']);
    await expect($('section[aria-label="Kontakty"]')).toBeDisplayed();
    await browser.keys(['g', 'n']);
    await expect($('section[aria-label="Notatki"]')).toBeDisplayed();
    await browser.keys(['g', 'm']);
    await expect($('nav[aria-label="Foldery"]')).toBeDisplayed();
  });

  it('lists the identities, the templates and the shortcuts in the settings', async () => {
    await $(`${MODULES} button=Ustawienia`).click();
    for (const section of ['Tożsamości i podpisy', 'Szablony', 'Skróty klawiszowe']) {
      await $(`[role="tab"]=${section}`).click();
      await expect($(`[role="tab"]=${section}`)).toHaveAttribute('aria-selected', 'true');
    }
    await $('[role="tab"]=Szablony').click();
    await expect($('button=Dodaj szablon')).toBeDisplayed();
    await $('[role="tab"]=Tożsamości i podpisy').click();
    await expect($('button=Dodaj tożsamość')).toBeDisplayed();
  });

  it('shows the sending and the calendar preferences of the account in the settings', async () => {
    await $(`${MODULES} button=Ustawienia`).click();
    await $('[role="tab"]=Wysyłanie').click();
    await expect($('label=Czas na cofnięcie wysłania')).toBeDisplayed();
    await expect($('label=Prośby o potwierdzenie przeczytania')).toBeDisplayed();
    await expect($('label=Adres do zgłaszania phishingu')).toBeDisplayed();
    await $('[role="tab"]=Kalendarz').click();
    await expect($('label=Strefa czasowa kalendarza')).toBeDisplayed();
    await expect($('label=Pierwszy dzień tygodnia')).toBeDisplayed();
    await expect($('label=Przypomnienie nowego wydarzenia')).toBeDisplayed();
  });

  it('adds a contact with several addresses and opens the import, export and duplicates tools', async () => {
    await $(`${MODULES} button=Kontakty`).click();
    await expect($('button=Importuj (vCard lub CSV)')).toBeDisplayed();
    await expect($('button=Eksportuj vCard')).toBeDisplayed();
    await expect($('button=Duplikaty')).toBeDisplayed();
    await $('button=Nowy kontakt').click();
    await $('label=Imię').setValue('Anna');
    await $('label=Nazwisko').setValue('Kowalska');
    await $('button=Dodaj adres').click();
    await $('button=Zapisz').click();
    await expect($('button*=Anna Kowalska')).toBeDisplayed();
    await $('button=Duplikaty').click();
    await expect($('[role="dialog"]')).toBeDisplayed();
    await browser.keys(['Escape']);
  });

  it('creates a note with a label, pins it and finds it by search', async () => {
    await $(`${MODULES} button=Notatki`).click();
    await $('button=Nowa notatka').click();
    await $('label=Tytuł notatki').setValue('Plan na tydzień');
    await $('label=Dodaj etykietę').setValue('praca');
    await browser.keys(['Enter']);
    await $('button=Przypnij').click();
    await expect($('button=Odepnij')).toBeDisplayed();
    await $('label=Szukaj w notatkach').setValue('Plan');
    await expect($('button*=Plan na tydzień')).toBeDisplayed();
  });

  it('shows the day, week, month and agenda views of the calendar', async () => {
    await $(`${MODULES} button=Kalendarz`).click();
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
    await $(`${MODULES} button=Zadania`).click();
    for (const view of ['Dziś', 'Nadchodzące', 'Wszystkie', 'Zrobione']) {
      await expect($(`button=${view}`)).toBeDisplayed();
    }
    await expect($('label=Lista')).toBeDisplayed();
    await expect($('button=Nowa lista')).toBeDisplayed();
  });

  it('offers the tasks of the assistant for the mailbox and the calendar', async () => {
    await $(`${MODULES} button=Poczta`).click();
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
