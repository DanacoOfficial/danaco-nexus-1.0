import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'correct horse battery staple';
const MAILPIT = process.env.NEXUS_MAILPIT ?? 'http://127.0.0.1:8025';

export async function mailedToken(page: Page, to: string): Promise<string> {
  let token = '';
  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    expect(messages.length).toBeGreaterThan(0);
    const message = await page.request.get(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`);
    const { Text } = (await message.json()) as { Text: string };
    token = /token=([A-Za-z0-9_-]+)/.exec(Text)![1]!;
  }).toPass({ timeout: 30_000 });
  return token;
}

export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

/** Creates and verifies an account in the Account portal; `page` ends signed out. */
export async function registerAccount(page: Page, email: string, name: string) {
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.goto(`/verify-email?token=${await mailedToken(page, email)}`);
}

/** Signs in on the portal sign-in page that `page` shows. */
export async function signInOnPortal(page: Page, email: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
