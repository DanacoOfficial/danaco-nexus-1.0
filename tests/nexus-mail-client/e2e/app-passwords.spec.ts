// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/app-passwords.spec.ts
// Responsibility:   Implements app-passwords.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { connect } from 'node:tls';
import { expect, test } from '@playwright/test';
import { createUser, signInToMail } from './accounts';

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

/** App passwords (Stalwart `x:AppPassword`) let a mail program without OpenID Connect sign in over IMAP. */
test('an app password from the webmail signs in over IMAP and stops working when revoked', async ({
  page,
}) => {
  const user = await createUser();
  await signInToMail(page, user);

  await page.getByRole('button', { name: 'Ustawienia', exact: true }).click();
  await page.getByRole('button', { name: 'Hasła aplikacji', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Hasła aplikacji' });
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
