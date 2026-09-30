import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { createUser, type TestUser } from './accounts';

const ADMIN_URL = process.env['ADMIN_URL'] ?? 'http://127.0.0.1:13102';
const NO_ACCESS = /nie ma uprawnień administracyjnych/;
const FORBIDDEN = 'Twoja rola nie pozwala na tę operację.';

/** Direct SQL on the E2E Accounts database: the platform role and organizations have no public API. */
function accountsSql(statement: string): string {
  return execFileSync('sudo', [
    'docker',
    'exec',
    'nexus-mail-postgres',
    'psql',
    '-U',
    'accounts',
    '-d',
    'nexus_e2e',
    '-tAqc',
    statement,
  ])
    .toString()
    .trim();
}

async function signIn(browser: Browser, user: TestUser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(ADMIN_URL);
  await page.getByLabel('Adres e-mail').fill(user.email);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Dalej' }).click();
  // Next.js adds its own role="alert" route announcer, so messages are matched by their text.
  await expect(
    page.getByRole('heading', { name: 'Nexus Mail — administracja' }).or(page.getByText(NO_ACCESS)),
  ).toBeVisible();
  return page;
}

/**
 * The administration portal on the E2E stack (ADR-0025): a platform owner adds a domain to an
 * organization and gives a helpdesk role; the helpdesk member is refused a domain change by the live
 * admin API, and the owner sees the refusal in the audit.
 */
test('portal roles: owner acts, helpdesk is refused and audited', async ({ browser }) => {
  test.setTimeout(120_000);
  const owner = await createUser({ withMailbox: false });
  const helper = await createUser({ withMailbox: false });
  const organization = randomUUID();
  const slug = `e2e-${randomBytes(4).toString('hex')}`;
  accountsSql(
    `INSERT INTO organizations (id, name, slug) VALUES ('${organization}', 'E2E ${slug}', '${slug}')`,
  );
  accountsSql(`UPDATE users SET roles = '{admin}' WHERE email = '${owner.email}'`);
  const helperId = accountsSql(`SELECT id FROM users WHERE email = '${helper.email}'`);

  const ownerPage = await signIn(browser, owner);
  await ownerPage.getByLabel('Organizacja').fill(organization);
  // The portal opens on the overview; the live admin API probes the control plane and Accounts.
  await expect(ownerPage.getByRole('region', { name: 'Usługi' })).toContainText('Nexus Accounts: działa');
  await ownerPage.getByRole('tab', { name: 'Domeny' }).click();
  // Stalwart accepts only names under public suffixes, so not the bare reserved `.example`.
  const domain = `${slug}.example.com`;
  await ownerPage.getByLabel('Nazwa domeny').fill(domain);
  await ownerPage.getByRole('button', { name: 'Dodaj domenę' }).click();
  await expect(ownerPage.getByText(`${domain} — oczekuje na DNS`)).toBeVisible();

  // Groups need a verified domain (DNS in place); a fresh domain offers none yet.
  await expect(ownerPage.getByRole('button', { name: `Grupy ${domain}` })).toHaveCount(0);

  await ownerPage.getByRole('tab', { name: 'Administratorzy' }).click();
  await ownerPage.getByLabel('Identyfikator użytkownika').fill(helperId);
  await ownerPage.getByLabel('Rola').selectOption('helpdesk');
  await ownerPage.getByRole('button', { name: 'Nadaj rolę' }).click();
  await expect(ownerPage.getByText(`${helperId} — helpdesk`)).toBeVisible();

  const helperPage = await signIn(browser, helper);
  await expect(helperPage.getByLabel('Organizacja')).toHaveValue(organization);
  await helperPage.getByRole('tab', { name: 'Domeny' }).click();
  await expect(helperPage.getByText(`${domain} — oczekuje na DNS`)).toBeVisible();
  await helperPage.getByLabel('Nazwa domeny').fill(`other-${domain}`);
  await helperPage.getByRole('button', { name: 'Dodaj domenę' }).click();
  await expect(helperPage.getByText(FORBIDDEN)).toBeVisible();
  await helperPage.getByRole('tab', { name: 'Administratorzy' }).click();
  await helperPage.getByLabel('Identyfikator użytkownika').fill(helperId);
  await helperPage.getByLabel('Rola').selectOption('owner');
  await helperPage.getByRole('button', { name: 'Nadaj rolę' }).click();
  await expect(helperPage.getByText(FORBIDDEN)).toBeVisible();

  await ownerPage.getByRole('tab', { name: 'Audyt' }).click();
  await expect(ownerPage.getByRole('row', { name: /domains\.write.*odmowa — operation/ })).toBeVisible();
  await expect(ownerPage.getByRole('row', { name: /admins\.manage.*odmowa — operation/ })).toBeVisible();

  // Sign-in policy: the portal changes it in Nexus Accounts, which applies it at the next sign-in.
  await ownerPage.getByRole('tab', { name: 'Zasady' }).click();
  await ownerPage.getByLabel(/Wymagaj drugiego składnika/).check();
  await ownerPage.getByLabel('Minimalna długość hasła').fill('14');
  await ownerPage.getByRole('button', { name: 'Zapisz zasady' }).click();
  await expect(ownerPage.getByText('Zapisano.')).toBeVisible();
  expect(
    accountsSql(
      `SELECT mfa_required || ':' || password_min_length FROM organizations WHERE id = '${organization}'`,
    ),
  ).toBe('true:14');
});

test('a user without a portal role is told so', async ({ browser }) => {
  const stranger = await createUser({ withMailbox: false });
  const page = await signIn(browser, stranger);
  await expect(page.getByText(NO_ACCESS)).toBeVisible();
});
