import { connect } from 'node:tls';
import { expect, test } from '@playwright/test';
import { createUser } from './accounts';

const IMAPS_PORT = Number(process.env['IMAPS_PORT'] ?? 12993);

/** Signs in over IMAPS with LOGIN and returns the tagged answer (`OK` or `NO …`). */
function imapLogin(username: string, password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // The development stack uses a certificate of its own CA; only the protocol is under test here.
    const socket = connect({ host: '127.0.0.1', port: IMAPS_PORT, rejectUnauthorized: false });
    let buffer = '';
    let sent = false;
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      if (!sent && buffer.includes('* OK')) {
        sent = true;
        socket.write(`a1 LOGIN "${username}" "${password}"\r\n`);
      }
      const tagged = /^a1 (OK|NO|BAD).*$/m.exec(buffer);
      if (tagged) {
        socket.end('a2 LOGOUT\r\n');
        resolve(tagged[0]);
      }
    });
    // A refused login may be answered late (throttling) or by closing the connection: both are refusals.
    socket.setTimeout(20_000, () => {
      socket.destroy();
      resolve('a1 NO (no answer)');
    });
    socket.on('close', () => {
      resolve('a1 NO (closed)');
    });
    socket.on('error', reject);
  });
}

/**
 * App passwords (Stalwart `x:AppPassword`) created in the webmail let a mail program without OpenID
 * Connect sign in over IMAP while the account's own sign-in goes through Nexus Accounts.
 */
test('an app password from the webmail signs in over IMAP and stops working when revoked', async ({
  page,
}) => {
  const user = await createUser();
  await page.goto('/');
  await page.getByLabel('Adres e-mail').fill(user.login);
  await page.getByLabel('Hasło').fill(user.password);
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.getByRole('navigation', { name: 'Foldery' })).toBeVisible();

  await page.getByRole('button', { name: 'Hasła aplikacji' }).click();
  const panel = page.getByRole('dialog', { name: 'Hasła aplikacji' });
  await panel.getByLabel('Nazwa programu, np. Thunderbird w pracy').fill('Klient testowy');
  await panel.getByRole('button', { name: 'Utwórz hasło' }).click();
  const secret = (await panel.getByTestId('app-password-secret').textContent()) ?? '';
  expect(secret.length).toBeGreaterThan(8);
  await expect(panel.getByText('Klient testowy')).toBeVisible();

  expect(await imapLogin(user.email, secret)).toMatch(/^a1 OK/);
  expect(await imapLogin(user.email, `${secret}x`)).toMatch(/^a1 NO/);

  await panel.getByRole('button', { name: 'Odwołaj Klient testowy' }).click();
  await expect(panel.getByText('Klient testowy')).toHaveCount(0);
  expect(await imapLogin(user.email, secret)).toMatch(/^a1 NO/);
});
