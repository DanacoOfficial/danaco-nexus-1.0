import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** A message sent to oneself shows in the open inbox through push, without reloading the page. */
test('delivers a new message to the open inbox within the latency budget', async ({ page }, info) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  const subject = `Pomiar ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(page.getByText('Wiadomość wysłana.')).toBeVisible();
  const started = Date.now();
  await expect(page.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });
  // The server holds a sent message for the undo window (UNDO_SECONDS = 10) before release.
  const elapsed = Date.now() - started - 10_000;
  info.annotations.push({ type: 'latency-ms', description: String(elapsed) });
  process.stdout.write(`latency-ms ${String(elapsed)}\n`);
  expect(elapsed).toBeLessThan(2_000);
});
