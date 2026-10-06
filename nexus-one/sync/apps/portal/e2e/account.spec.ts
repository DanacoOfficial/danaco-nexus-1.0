import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { Secret, TOTP } from 'otpauth';

const PASSWORD = 'correct horse battery staple';
const MAIL = 'http://127.0.0.1:46025/mail';

async function mailedToken(page: Page, to: string): Promise<string> {
  let text = '';
  await expect(async () => {
    const response = await page.request.get(`${MAIL}?to=${encodeURIComponent(to)}`);
    expect(response.ok()).toBe(true);
    text = ((await response.json()) as { text: string }).text;
  }).toPass({ timeout: 10_000 });
  return /token=([A-Za-z0-9_-]+)/.exec(text)![1]!;
}

/** No serious or critical accessibility violations on the current page (F4/F9 gate). */
async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

test('register, confirm, sign in, enable two-step verification and sign in with it', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.test`;

  await page.goto('/register');
  await expectAccessible(page);
  await page.getByLabel('Name').fill('End To End');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();

  await page.goto(`/verify-email?token=${await mailedToken(page, email)}`);
  await expect(page.getByText('E-mail confirmed. You can sign in now.')).toBeVisible();

  await page.goto('/signin');
  await expectAccessible(page);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  await expectAccessible(page);

  // A reload keeps the session: the refresh cookie survives, the access token is renewed.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();

  await page.getByRole('link', { name: 'Security' }).click();
  await expect(page.getByRole('heading', { name: 'Security', level: 1 })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Set up authenticator' }).click();
  const dialog = page.getByRole('dialog');
  const secret = (await dialog.locator('code').textContent())!.trim();
  const totp = new TOTP({
    secret: Secret.fromBase32(secret),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  });
  await dialog.getByLabel('Code').fill(totp.generate());
  await dialog.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Save these codes somewhere safe.', { exact: false })).toBeVisible();
  await expect(page.getByText('On', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Sessions and devices' }).click();
  await expect(page.getByText('This session')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Nexus' })).toBeVisible();

  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Two-step verification' })).toBeVisible();
  await expectAccessible(page);
  await page
    .getByLabel('Code from your authenticator app')
    .fill(totp.generate({ timestamp: Date.now() + 30_000 }));
  await page.getByRole('button', { name: 'Verify' }).click();
  // Signing out on /sessions returns there after the next sign-in (?next=/sessions).
  await expect(page.getByRole('heading', { name: 'Sessions and devices', level: 1 })).toBeVisible();

  await page.getByRole('link', { name: 'Activity' }).click();
  await expect(page.getByText('Totp enabled')).toBeVisible();
  await expectAccessible(page);
});

async function signedInAccount(page: Page, name: string) {
  // Addresses are stored lower-cased; the mail capture is keyed by the exact address.
  const email = `e2e-${name.toLowerCase()}-${Date.now()}@example.test`;
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.goto(`/verify-email?token=${await mailedToken(page, email)}`);
  await page.goto('/signin');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
}

test('a parent invites a child and sets the content filter (ADR-0033)', async ({ browser }) => {
  const parent = await (await browser.newContext()).newPage();
  const child = await (await browser.newContext()).newPage();
  await signedInAccount(parent, 'Parent');
  await signedInAccount(child, 'Kid');

  await parent.goto('/privacy');
  await parent.getByRole('button', { name: 'Invite a child' }).click();
  const invite = await parent.getByText(/valid 15 minutes/).textContent();
  const code = /: ([A-Z2-9]{10})/.exec(invite!)![1]!;

  await child.goto('/privacy');
  await child.getByLabel('Code from your parent').fill(code);
  await child.getByRole('button', { name: 'Join a family' }).click();
  await expect(child.getByText('Your account is now supervised.')).toBeVisible();
  await expect(child.getByText('Supervised by Parent')).toBeVisible();

  await parent.reload();
  const card = parent.getByRole('form', { name: 'Kid' });
  await card.getByLabel('Filtering').selectOption('allowlist');
  await card.getByLabel('Sites (one per line)').fill('https://www.kids.example/\nschool.example');
  await card.getByRole('button', { name: 'Save filter' }).click();
  await expect(card.getByText(/Filter saved/)).toBeVisible();
  await expect(card.getByLabel('Sites (one per line)')).toHaveValue('kids.example\nschool.example');
  await expectAccessible(parent);
});

test('rejects a wrong password and protects signed-in pages', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page).toHaveURL(/\/signin\?next=%2Fprivacy/);
  await page.getByLabel('E-mail').fill('nobody@example.test');
  await page.getByLabel('Password').fill('wrong password here');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('E-mail or password is incorrect.')).toBeVisible();
});
