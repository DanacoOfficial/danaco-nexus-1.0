// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/accounts.ts
// Responsibility:   Implements accounts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export interface TestUser {
  /** Subject of the Nexus Home account (the `sub` of its tokens). */
  id: string;
  /** Sign-in name at Nexus Home. */
  login: string;
  /** Mailbox address (equal to `login`). */
  email: string;
  password: string;
  displayName: string;
}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is set by tests/e2e/stack.sh (settings in .run/e2e/e2e.env)`);
  return value;
}

/** A Home account by public registration; the address is the sign-in name and the mailbox (`withMailbox` unused). */
export async function createUser(
  _options: { withMailbox: boolean } = { withMailbox: true },
): Promise<TestUser> {
  const name = `e2e-${randomBytes(5).toString('hex')}`;
  const login = `${name}@${setting('E2E_ACCOUNT_DOMAIN')}`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;
  const displayName = 'Ewa Testowa';
  const registered = await fetch(`${setting('E2E_HOME_URL')}/api/account/registration`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-nexus-request': '1' },
    body: JSON.stringify({ nazwa: name, password, name: displayName, zgoda: true }),
  });
  if (registered.status !== 201)
    throw new Error(`registration failed: ${registered.status} ${await registered.text()}`);
  const { id } = (await registered.json()) as { id: string };
  return { id, login, email: login, password, displayName };
}

/** The Nexus Home sign-in form, which every application sends an unsigned browser to. */
export async function signInAtHome(page: Page, user: TestUser): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`^${escape(setting('E2E_HOME_URL'))}/login`));
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
}

/** Webmail start page, Home sign-in, mailbox; `address` serves a page of another browser context. */
export async function signInToMail(page: Page, user: TestUser, address = '/'): Promise<void> {
  await page.goto(address);
  await page.getByRole('link', { name: 'Zaloguj się kontem Nexus' }).click();
  await signInAtHome(page, user);
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible({ timeout: 30_000 });
}

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
