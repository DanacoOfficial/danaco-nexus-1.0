// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/shared-mailbox.spec.ts
// Responsibility:   Implements shared-mailbox.spec.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { expect, test, type Page } from '@playwright/test';
import { createUser, signInToMail, type TestUser } from './accounts';

async function signIn(page: Page, user: TestUser) {
  await signInToMail(page, user);
}

/** A mailbox shared through JMAP (`shareWith`) is reachable from the delegate's account switcher. */
test('opens a mailbox shared by another user', async ({ browser }) => {
  test.setTimeout(180_000);
  const owner = await createUser();
  const delegate = await createUser();
  const ownerPage = await (await browser.newContext()).newPage();
  await signIn(ownerPage, owner);

  const subject = `Faktura ${Date.now()}`;
  await ownerPage.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const dialog = ownerPage.getByRole('dialog');
  await expect(dialog.getByRole('combobox').first()).toContainText(owner.email);
  await dialog.getByLabel('Do', { exact: true }).fill(owner.email);
  await dialog.getByLabel('Temat').fill(subject);
  await dialog.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(ownerPage.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 45_000,
  });

  const shared = await ownerPage.evaluate(async (delegateEmail) => {
    const headers = { 'x-requested-with': 'nexus', 'content-type': 'application/json' };
    const session = (await (await fetch('/bff/jmap/session', { headers })).json()) as {
      apiUrl: string;
      primaryAccounts: Record<string, string>;
    };
    const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail'];
    const call = async (using: string[], methodCalls: unknown[]) =>
      (await (
        await fetch(`/bff${new URL(session.apiUrl).pathname}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ using: ['urn:ietf:params:jmap:core', ...using], methodCalls }),
        })
      ).json()) as { methodResponses: [string, Record<string, unknown>, string][] };
    const found = await call(
      ['urn:ietf:params:jmap:principals'],
      [['Principal/query', { accountId, filter: { email: delegateEmail } }, 'q']],
    );
    const principalId = (found.methodResponses[0]![1]['ids'] as string[])[0];
    const boxes = await call(['urn:ietf:params:jmap:mail'], [['Mailbox/get', { accountId, ids: null }, 'm']]);
    const inbox = (boxes.methodResponses[0]![1]['list'] as { id: string; role: string | null }[]).find(
      (mailbox) => mailbox.role === 'inbox',
    )!.id;
    return call(
      ['urn:ietf:params:jmap:mail', 'urn:ietf:params:jmap:mail:share'],
      [
        [
          'Mailbox/set',
          { accountId, update: { [inbox]: { [`shareWith/${principalId}`]: { mayReadItems: true } } } },
          's',
        ],
      ],
    );
  }, delegate.email);
  expect(JSON.stringify(shared)).toContain('"updated"');

  const delegatePage = await (await browser.newContext()).newPage();
  await signIn(delegatePage, delegate);
  // The combined inbox lists the owner's message next to the delegate's own mail.
  await delegatePage.getByRole('button', { name: 'Wszystkie skrzynki' }).click();
  const all = delegatePage.getByRole('dialog', { name: 'Wszystkie skrzynki' });
  await expect(all.getByText(subject)).toBeVisible({ timeout: 30_000 });
  await all.getByRole('button', { name: 'Zamknij' }).click();

  const picker = delegatePage.getByRole('combobox', { name: 'Konto' });
  await picker.selectOption({ label: `${owner.email} (udostępniona)` });
  await expect(delegatePage.getByRole('option', { name: new RegExp(subject) }).first()).toBeVisible({
    timeout: 30_000,
  });

  // The shared account refuses identities and submissions: the message is written from the delegate's own account.
  const reply = `Z udostępnionej ${Date.now()}`;
  await delegatePage.getByRole('button', { name: 'Nowa wiadomość' }).click();
  const compose = delegatePage.getByRole('dialog');
  await expect(compose.getByRole('combobox').first()).toContainText(delegate.email);
  await compose.getByLabel('Do', { exact: true }).fill(delegate.email);
  await compose.getByLabel('Temat').fill(reply);
  await compose.getByRole('button', { name: 'Wyślij', exact: true }).click();
  await expect(compose).toBeHidden({ timeout: 30_000 });
  await picker.selectOption({ label: delegate.email });
  await expect(delegatePage.getByRole('option', { name: new RegExp(reply) }).first()).toBeVisible({
    timeout: 45_000,
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
