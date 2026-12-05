// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/login-home/login.spec.ts
// Responsibility:   Implements login.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { type APIRequestContext, type Browser, expect, type Page, test } from '@playwright/test';

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is set by uruchom.sh`);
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

test('webmail i Account Center: konto Home, skrzynka, token poczty, wylogowanie', async ({
  page,
  request,
}) => {
  const email = await homeAccount(request);
  const localPart = `e2e${randomBytes(4).toString('hex')}`;
  const address = `${localPart}@example.com`;

  // PKCE sign-in at Home; an account without a mailbox goes straight on to the settings under
  // /ustawienia of the same host, which sign in with the Home session, without the password.
  await page.goto(WEB);
  await signInAtHome(page, email);
  await expect(page).toHaveURL(CENTER);
  await expect(page.getByRole('heading', { name: 'Załóż pierwszą skrzynkę' })).toBeVisible();
  await page.getByLabel('Nazwa', { exact: true }).fill(localPart);
  await expect(page.getByText(`Adres jest dostępny: ${address}`)).toBeVisible();
  await page.getByRole('button', { name: 'Utwórz skrzynkę' }).click();
  await expect(page.getByText(`Skrzynka ${address} jest gotowa`)).toBeVisible();

  // The webmail exchanges the Home token for a mail token naming the new mailbox; the JMAP double
  // accepts only tokens the control plane signed.
  await page.getByRole('link', { name: 'Przejdź teraz' }).click();
  await expect(page).toHaveURL(`${WEB}/`);
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible();
  await expect(page.getByText('Ewa Testowa')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ustawienia poczty' })).toHaveAttribute('href', CENTER);
  const seen = (await (await request.get(`${JMAP}/e2e/seen`)).json()) as string[];
  expect(seen).toContain(address);

  // Sign-out ends the webmail session and the Home session: signing in again needs the password.
  // (Account Center keeps its own session until its token ends; Home has no back-channel logout yet.)
  await page.getByRole('button', { name: 'Wyloguj' }).click();
  await expect(page).toHaveURL(atHomeSignIn);
  await page.goto(WEB);
  await expect(page).toHaveURL(atHomeSignIn);
});

test('Account Center: wylogowanie i ponowne logowanie tym samym kontem', async ({ browser, request }) => {
  const email = await homeAccount(request, 'Ola Testowa');
  const page = await freshPage(browser);
  await page.goto(CENTER);
  await signInAtHome(page, email);
  await expect(page).toHaveURL(CENTER);
  await expect(page.getByRole('heading', { name: 'Załóż pierwszą skrzynkę' })).toBeVisible();
  await page.getByRole('button', { name: 'Wyloguj' }).click();
  await expect(page).toHaveURL(atHomeSignIn);
  await page.goto(CENTER);
  await signInAtHome(page, email);
  await expect(page.getByRole('heading', { name: 'Załóż pierwszą skrzynkę' })).toBeVisible();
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
