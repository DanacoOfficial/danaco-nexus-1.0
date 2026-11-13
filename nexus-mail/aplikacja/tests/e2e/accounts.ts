import { randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export interface TestUser {
  /** Subject of the Nexus Home account (the `sub` of its tokens). */
  id: string;
  /** Sign-in name at Nexus Home. */
  login: string;
  /** Mailbox address when the user has one, else the sign-in name. */
  email: string;
  password: string;
  displayName: string;
}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is set by tests/e2e/stack.sh (settings in .run/e2e/e2e.env)`);
  return value;
}

/**
 * Creates a Nexus Home account through its public registration API (decisions of 12.10.2026 on the account starting at Nexus Home). The address chosen
 * (`<name>@E2E_ACCOUNT_DOMAIN`) is the sign-in name and the mailbox: Home asks Mail to create the mailbox, so no
 * account is without one. The option `withMailbox` is kept for the specs that name the intent, but it has no
 * effect any more.
 */
export async function createUser(
  _options: { withMailbox: boolean } = { withMailbox: true },
): Promise<TestUser> {
  const name = `e2e-${randomBytes(5).toString('hex')}`;
  const login = `${name}@${setting('E2E_ACCOUNT_DOMAIN')}`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;
  const displayName = 'Ewa Testowa';
  const registered = await fetch(`${setting('E2E_HOME_URL')}/api/konto/rejestracja`, {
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
  await expect(page).toHaveURL(new RegExp(`^${escape(setting('E2E_HOME_URL'))}/zaloguj`));
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
}

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
