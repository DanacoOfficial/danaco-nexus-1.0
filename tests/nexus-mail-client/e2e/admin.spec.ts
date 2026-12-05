// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/admin.spec.ts
// Responsibility:   Implements admin.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Browser, expect, type Page, test } from '@playwright/test';
import { createUser, signInAtHome, type TestUser } from './accounts';

const ADMIN_URL = process.env['ADMIN_URL'] ?? '';
const NO_ACCESS = /nie ma uprawnień administracyjnych/;
const FORBIDDEN = 'Twoja rola nie pozwala na tę operację.';

/** The platform owner stack.sh registers at Nexus Home and lists in PLATFORM_OWNERS of the admin API. */
function platformOwner(): TestUser {
  const login = process.env['E2E_OWNER_EMAIL'];
  const password = process.env['E2E_PASSWORD'];
  const id = process.env['E2E_PLATFORM_OWNER'];
  if (!login || !password || !id)
    throw new Error('E2E_OWNER_EMAIL, E2E_PASSWORD and E2E_PLATFORM_OWNER are set by stack.sh');
  return { id, login, email: login, password, displayName: 'Właściciel Platformy' };
}

async function signIn(browser: Browser, user: TestUser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(ADMIN_URL);
  await signInAtHome(page, user);
  // Next.js adds its own role="alert" route announcer, so messages are matched by their text.
  await expect(
    page.getByRole('heading', { name: 'Nexus Mail — administracja' }).or(page.getByText(NO_ACCESS)),
  ).toBeVisible();
  return page;
}

/**
 * The administration portal on the E2E stack (ADR-0025): the platform owner founds an organization,
 * adds a domain and gives a helpdesk role; the helpdesk member is refused a domain change by the live
 * admin API, and the owner sees the refusal in the audit.
 */
test('portal roles: owner acts, helpdesk is refused and audited', async ({ browser }) => {
  test.setTimeout(120_000);
  const helper = await createUser({ withMailbox: false });
  const slug = `e2e-${Date.now().toString(36)}`;

  const ownerPage = await signIn(browser, platformOwner());
  await ownerPage.getByLabel('Nazwa nowej organizacji').fill(`E2E ${slug}`);
  await ownerPage.getByRole('button', { name: 'Załóż organizację' }).click();
  await expect(ownerPage.getByText('Zapisano.')).toBeVisible();
  const organization = await ownerPage.getByLabel('Organizacja').inputValue();
  expect(organization).not.toBe('');
  // The portal opens on the overview; the live admin API probes the control plane and Nexus Home.
  await expect(ownerPage.getByRole('region', { name: 'Usługi' })).toContainText('Nexus Home: działa');
  await ownerPage.getByRole('tab', { name: 'Domeny' }).click();
  // Stalwart accepts only names under public suffixes, so not the bare reserved `.example`.
  const domain = `${slug}.example.com`;
  await ownerPage.getByLabel('Nazwa domeny').fill(domain);
  await ownerPage.getByRole('button', { name: 'Dodaj domenę' }).click();
  // The entry of the domain holds its DNS records as a nested list; the outer item comes first.
  await expect(ownerPage.getByRole('listitem').filter({ hasText: domain }).first()).toContainText('oczekuje na DNS');

  // Groups need a verified domain (DNS in place); a fresh domain offers none yet.
  await expect(ownerPage.getByRole('button', { name: `Grupy ${domain}` })).toHaveCount(0);

  await ownerPage.getByRole('tab', { name: 'Administratorzy' }).click();
  await ownerPage.getByLabel('Identyfikator użytkownika').fill(helper.id);
  await ownerPage.getByLabel('Rola').selectOption('helpdesk');
  await ownerPage.getByRole('button', { name: 'Nadaj rolę' }).click();
  await expect(ownerPage.getByText(`${helper.id} — helpdesk`)).toBeVisible();

  const helperPage = await signIn(browser, helper);
  await expect(helperPage.getByLabel('Organizacja')).toHaveValue(organization);
  await helperPage.getByRole('tab', { name: 'Domeny' }).click();
  await expect(helperPage.getByRole('listitem').filter({ hasText: domain }).first()).toContainText('oczekuje na DNS');
  await helperPage.getByLabel('Nazwa domeny').fill(`other-${domain}`);
  await helperPage.getByRole('button', { name: 'Dodaj domenę' }).click();
  await expect(helperPage.getByText(FORBIDDEN)).toBeVisible();
  await helperPage.getByRole('tab', { name: 'Administratorzy' }).click();
  await helperPage.getByLabel('Identyfikator użytkownika').fill(helper.id);
  await helperPage.getByLabel('Rola').selectOption('owner');
  await helperPage.getByRole('button', { name: 'Nadaj rolę' }).click();
  await expect(helperPage.getByText(FORBIDDEN)).toBeVisible();

  await ownerPage.getByRole('tab', { name: 'Audyt' }).click();
  await expect(ownerPage.getByRole('row', { name: /domains\.write.*odmowa — operation/ })).toBeVisible();
  await expect(ownerPage.getByRole('row', { name: /admins\.manage.*odmowa — operation/ })).toBeVisible();
});

test('a user without a portal role is told so', async ({ browser }) => {
  const stranger = await createUser({ withMailbox: false });
  const page = await signIn(browser, stranger);
  await expect(page.getByText(NO_ACCESS)).toBeVisible();
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
