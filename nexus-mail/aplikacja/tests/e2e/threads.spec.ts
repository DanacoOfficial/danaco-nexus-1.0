import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

/** A reply joins the original message's conversation and the reader lists the earlier message. */
test('groups a reply with the original message into one conversation', async ({ page }) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  const subject = `Spotkanie ${Date.now()}`;
  await page.getByRole('button', { name: 'Nowa wiadomość' }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(user.email);
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByLabel('Nowa wiadomość').fill('Czy pasuje wtorek?');
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();

  const original = page.getByRole('option', { name: new RegExp(subject) }).first();
  await expect(original).toBeVisible({ timeout: 45_000 });
  await original.click();
  await page.getByRole('button', { name: 'Odpowiedz', exact: true }).click();
  dialog = page.getByRole('dialog');
  // Replies leave out the user's own address; this conversation is with oneself.
  await dialog.getByLabel('Do', { exact: true }).fill(user.email);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();

  const reply = page.getByRole('option', { name: new RegExp(`Re: ${subject}`) }).first();
  await expect(reply).toBeVisible({ timeout: 45_000 });
  await reply.click();
  await expect(page.getByText(/Pozostałe wiadomości w wątku \(\d\)/)).toBeVisible({ timeout: 15_000 });
});
