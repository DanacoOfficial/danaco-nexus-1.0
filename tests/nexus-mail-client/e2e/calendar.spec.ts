// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/calendar.spec.ts
// Responsibility:   Implements calendar.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

/** Events stored through JMAP for Calendars come back from a range query with recurrences expanded. */
test('stores an event and finds it in a date range', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);

  const result = await page.evaluate(async () => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const using = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'];
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'];
    const call = async (methodCalls: unknown[]) =>
      (await (
        await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ using, methodCalls }),
        })
      ).json()) as { methodResponses: [string, Record<string, unknown>, string][] };
    const calendars = await call([['Calendar/get', { accountId, ids: null }, 'c']]);
    const calendarId = (calendars.methodResponses[0]![1]['list'] as { id: string }[])[0]!.id;
    const created = await call([
      [
        'CalendarEvent/set',
        {
          accountId,
          create: {
            e: {
              calendarIds: { [calendarId]: true },
              title: 'Stand-up',
              start: '2026-10-05T09:00:00',
              timeZone: 'Europe/Warsaw',
              duration: 'PT15M',
              recurrenceRule: { '@type': 'RecurrenceRule', frequency: 'daily', count: 5 },
            },
          },
        },
        's',
      ],
    ]);
    const range = await call([
      [
        'CalendarEvent/query',
        {
          accountId,
          filter: { after: '2026-10-05T00:00:00Z', before: '2026-10-12T00:00:00Z' },
          sort: [{ property: 'start', isAscending: true }],
          expandRecurrences: true,
        },
        'q',
      ],
      [
        'CalendarEvent/get',
        { accountId, '#ids': { resultOf: 'q', name: 'CalendarEvent/query', path: '/ids' } },
        'g',
      ],
    ]);
    return { created, range };
  });
  expect(JSON.stringify(result.created)).toContain('"created"');
  const got = result.range.methodResponses.find(([name]) => name === 'CalendarEvent/get');
  expect((got?.[1]['list'] as unknown[] | undefined)?.length).toBe(5);
});

/** The calendar module adds an event through the webmail, shows it in the agenda of its day and removes it. */
test('adds an event in the calendar module', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);
  const tomorrow = new Date(Date.now() + 86_400_000);
  const day = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await page.getByRole('navigation', { name: 'Moduły' }).getByRole('button', { name: 'Kalendarz' }).click();
  await page.getByRole('button', { name: 'Dodaj wydarzenie' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nowe wydarzenie' });
  await dialog.getByLabel('Tytuł', { exact: true }).fill('Przegląd projektu');
  await dialog.locator('input[type="date"]').first().fill(day);
  await dialog.locator('input[type="time"]').first().fill('11:00');
  await dialog.locator('input[type="time"]').nth(1).fill('11:30');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();

  await page.goto(`/#/calendar/agenda/${day}`);
  const entry = page.getByRole('button', { name: /Przegląd projektu/ });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('11:00');
  await entry.click();
  await page.getByRole('dialog', { name: 'Wydarzenie' }).getByRole('button', { name: 'Usuń', exact: true }).click();
  await expect(entry).toHaveCount(0);
});

/** The tasks module keeps a task on the server, completes it and removes it. */
test('adds, completes and removes a task in the tasks module', async ({ page }) => {
  const user = await createUser();
  await signInToMail(page, user);
  await page.getByRole('navigation', { name: 'Moduły' }).getByRole('button', { name: 'Zadania' }).click();
  await page.goto('/#/tasks/all');
  const open = page.getByRole('region', { name: 'Wszystkie' });
  await expect(open.getByText('Brak zadań.')).toBeVisible();
  await open.getByLabel('Zadanie', { exact: true }).fill('Wysłać ofertę');
  await open.getByRole('button', { name: 'Dodaj zadanie' }).click();
  await expect(open.getByRole('button', { name: /^Wysłać ofertę/ })).toBeVisible();

  // A finished task leaves the open ones and is kept on the server among the done ones.
  await open.getByRole('checkbox', { name: 'Oznacz jako zrobione: Wysłać ofertę' }).click();
  await expect(open.getByText('Brak zadań.')).toBeVisible();
  await page.goto('/#/tasks/done');
  await page.reload();
  const done = page.getByRole('region', { name: 'Ukończone' });
  await expect(done.getByRole('checkbox', { name: 'Przywróć zadanie: Wysłać ofertę' })).toBeChecked();
  await done.getByRole('button', { name: /^Wysłać ofertę/ }).click();
  await page.getByRole('dialog', { name: 'Zadanie' }).getByRole('button', { name: 'Usuń', exact: true }).click();
  await expect(done.getByText('Brak zadań.')).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
