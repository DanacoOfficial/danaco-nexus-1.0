// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/login-home/login.spec.ts
// Responsibility:   Implements login.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { type APIRequestContext, type Browser, expect, type Page, test } from '@playwright/test';

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is set by run.sh`);
  return value;
};
const HOME = env('E2E_HOME_URL');
const WEB = env('E2E_WEB_URL');
const CENTER = env('E2E_CENTER_URL');
const ADMIN = env('E2E_ADMIN_URL');
const JMAP = env('E2E_JMAP_URL');
const PASSWORD = env('E2E_PASSWORD');
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const atHomeSignIn = new RegExp(`^${escape(HOME)}/login`);

/** A new Nexus Home account, made through the Home API outside the browser (no session is kept). */
async function homeAccount(request: APIRequestContext, name = 'Ewa Testowa'): Promise<string> {
  const email = `e2e-${randomBytes(5).toString('hex')}@example.org`;
  const response = await request.post(`${HOME}/api/account/registration`, {
    data: { email, password: PASSWORD, name, zgoda: true },
    headers: { 'x-nexus-request': '1' },
  });
  expect(response.status()).toBe(201);
  return email;
}

async function signInAtHome(page: Page, email: string): Promise<void> {
  await expect(page).toHaveURL(atHomeSignIn);
  await page.getByLabel('Adres e-mail').fill(email);
  await page.getByLabel('Hasło').fill(PASSWORD);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
}

async function freshPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

// The mailbox is made together with the account at registration (decisions 33 and 34); this runner has no mail
// domain at Home, so its accounts have no mailbox. The mailbox, the mail token and sign-out from the inbox are
// covered by the scenarios of the full stack (registration-home.spec.ts, webmail.spec.ts).
test('webmail: konto Home bez skrzynki loguje się i czeka na skrzynkę', async ({ page, request }) => {
  const email = await homeAccount(request);
  await page.goto(WEB);
  await page.getByRole('link', { name: 'Zaloguj się kontem Nexus' }).click();
  await signInAtHome(page, email);
  await expect(page).toHaveURL(`${WEB}/`);
  await expect(page.getByRole('heading', { name: 'Przygotowujemy Twoją skrzynkę' })).toBeVisible();
  const seen = (await (await request.get(`${JMAP}/e2e/seen`)).json()) as string[];
  expect(seen).toEqual([]);
});

test('Account Center: wylogowanie i ponowne logowanie tym samym kontem', async ({ browser, request }) => {
  const email = await homeAccount(request, 'Ola Testowa');
  const page = await freshPage(browser);
  await page.goto(CENTER);
  await signInAtHome(page, email);
  await expect(page).toHaveURL(CENTER);
  await expect(page.getByRole('heading', { name: 'Twoje konto nie ma jeszcze skrzynki' })).toBeVisible();
  await page.getByRole('button', { name: 'Wyloguj' }).click();
  await expect(page).toHaveURL(atHomeSignIn);
  await page.goto(CENTER);
  await signInAtHome(page, email);
  await expect(page.getByRole('heading', { name: 'Twoje konto nie ma jeszcze skrzynki' })).toBeVisible();
});

test('portal administratora: właściciel platformy z Home zakłada organizację', async ({
  browser,
  request,
}) => {
  const owner = await freshPage(browser);
  await owner.goto(ADMIN);
  await signInAtHome(owner, env('E2E_OWNER_EMAIL'));
  await expect(owner.getByRole('heading', { name: 'Nexus Mail — administracja' })).toBeVisible();
  await owner.getByLabel('Nazwa nowej organizacji').fill('Organizacja E2E');
  await owner.getByRole('button', { name: 'Załóż organizację' }).click();
  await expect(owner.getByText('Zapisano.')).toBeVisible();
  await expect(owner.getByRole('region', { name: 'Usługi' })).toContainText('Nexus Home: działa');
  await expect(owner.getByRole('region', { name: 'Usługi' })).toContainText('Płaszczyzna sterowania: działa');

  const stranger = await freshPage(browser);
  await stranger.goto(ADMIN);
  await signInAtHome(stranger, await homeAccount(request, 'Obcy'));
  await expect(stranger.getByText(/nie ma uprawnień administracyjnych/)).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
