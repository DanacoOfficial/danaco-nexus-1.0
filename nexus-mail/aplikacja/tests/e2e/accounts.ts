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

const MAIL_DOMAIN = 'example.edu';

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is set by tests/e2e/stack.sh (settings in .run/e2e/e2e.env)`);
  return value;
}

/**
 * Creates a Nexus Home account through its public API and, unless told otherwise, a mailbox in the
 * example.edu domain for it through the control plane (test setup only; the real path is registration at Home, F6). Stalwart then
 * authenticates the account by the mail token the control plane issues for its Home session.
 */
export async function createUser(
  options: { withMailbox: boolean } = { withMailbox: true },
): Promise<TestUser> {
  const login = `e2e-${randomBytes(5).toString('hex')}@example.org`;
  const password = `Nx-${randomBytes(12).toString('base64url')}`;
  const displayName = 'Ewa Testowa';
  const registered = await fetch(`${setting('E2E_HOME_URL')}/api/konto/rejestracja`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-nexus-request': '1' },
    body: JSON.stringify({ email: login, password, name: displayName }),
  });
  if (registered.status !== 201)
    throw new Error(`registration failed: ${registered.status} ${await registered.text()}`);
  const { id } = (await registered.json()) as { id: string };
  if (!options.withMailbox) return { id, login, email: login, password, displayName };

  const localPart = `e2e-${randomBytes(5).toString('hex')}`;
  const created = await fetch(`${setting('E2E_CONTROL_PLANE_URL')}/v1/mailboxes`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${setting('E2E_CONTROL_PLANE_TOKEN')}`,
    },
    body: JSON.stringify({ localPart, domain: MAIL_DOMAIN, ownerSubject: id, displayName }),
  });
  if (created.status !== 201)
    throw new Error(`mailbox creation failed: ${created.status} ${await created.text()}`);
  return { id, login, email: `${localPart}@${MAIL_DOMAIN}`, password, displayName };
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
