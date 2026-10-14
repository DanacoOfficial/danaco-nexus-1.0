import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** Events stored through JMAP for Calendars come back from a range query with recurrences expanded. */
test('stores an event and finds it in a date range', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  const result = await page.evaluate(async () => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/.well-known/jmap', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const using = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'];
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:calendars'];
    const call = async (methodCalls: unknown[]) =>
      (await (
        await fetch(new URL(session.apiUrl).pathname, {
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

/** The calendar panel adds an event through the webmail and lists it in the coming week. */
test('adds an event from the calendar panel', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await page.getByRole('button', { name: 'Kalendarz' }).click();
  const panel = page.getByRole('dialog', { name: 'Kalendarz' });
  await expect(panel.getByText('Brak wydarzeń w tym tygodniu.')).toBeVisible();
  const tomorrow = new Date(Date.now() + 86_400_000);
  const day = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await panel.getByLabel('Tytuł').fill('Przegląd projektu');
  await panel.getByLabel('Początek').fill(`${day}T11:00`);
  await panel.getByLabel('Czas (min)').fill('30');
  await panel.getByRole('button', { name: 'Dodaj wydarzenie' }).click();
  await expect(panel.getByText('Przegląd projektu')).toBeVisible();
  await expect(panel.getByText(`${day} 11:00`)).toBeVisible();
  await expect(panel.getByText('(30 min)')).toBeVisible();
  await panel.getByRole('button', { name: 'Usuń Przegląd projektu' }).click();
  await expect(panel.getByText('Brak wydarzeń w tym tygodniu.')).toBeVisible();
});

/** The tasks panel keeps a task on the server, completes it and removes it. */
test('adds, completes and removes a task from the tasks panel', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await page.getByRole('button', { name: 'Zadania' }).click();
  const panel = page.getByRole('dialog', { name: 'Zadania' });
  await expect(panel.getByText('Brak zadań.')).toBeVisible();
  await panel.getByLabel('Zadanie', { exact: true }).fill('Wysłać ofertę');
  await panel.getByLabel('Termin').fill('2026-10-08T15:00');
  await panel.getByRole('button', { name: 'Dodaj zadanie' }).click();
  await expect(panel.getByText('Wysłać ofertę')).toBeVisible();
  await expect(panel.getByText('2026-10-08 15:00')).toBeVisible();
  // The box follows the server: it turns on once the saved task is read back.
  await panel.getByRole('checkbox').click();
  await expect(panel.getByRole('checkbox')).toBeChecked();
  await page.getByRole('button', { name: 'Zamknij' }).click();
  await page.getByRole('button', { name: 'Zadania' }).click();
  await expect(page.getByRole('dialog', { name: 'Zadania' }).getByRole('checkbox')).toBeChecked();
  await page.getByRole('button', { name: 'Usuń Wysłać ofertę' }).click();
  await expect(page.getByText('Brak zadań.')).toBeVisible();
});
