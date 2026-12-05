// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/registration.e2e.ts
// Responsibility:   Implements registration.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { $, browser, expect } from '@wdio/globals';
import { application } from '../application.js';

/**
 * Registration from the app (ADR-0108) on `tests/e2e/stack.sh up` (`DANACO_NEXUS_1_E2E_HOME_URL`, `DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN`;
 * skipped without them). The system browser is the `xdg-open` of `e2e/bin`, which writes the address to
 * `DANACO_NEXUS_1_E2E_OPENED`; the spec registers in Home as the page would and hands the return address to the running app.
 */
const home = process.env['DANACO_NEXUS_1_E2E_HOME_URL'];
const domain = process.env['DANACO_NEXUS_1_E2E_ACCOUNT_DOMAIN'];
const openedFile = process.env['DANACO_NEXUS_1_E2E_OPENED'] ?? '';
const lastOpened = () =>
  existsSync(openedFile) ? (readFileSync(openedFile, 'utf8').trim().split('\n').at(-1) ?? '') : '';

describe('Registration from the desktop app', function () {
  before(function () {
    if (!home || !domain) this.skip();
    // Nobody is signed in: the key store holds no tokens of an earlier run.
    try {
      execFileSync('secret-tool', ['clear', 'service', 'pl.danaco-core.nexus-mail', 'username', 'tokens']);
    } catch {
      // nothing was stored
    }
  });

  it('opens the registration page of Nexus Home that returns to the sign-in request', async () => {
    await browser.url('tauri://localhost/');
    await $('#sign-in-title').waitForDisplayed();
    const before = lastOpened();
    await $('button=Utwórz konto Nexus').click();
    await browser.waitUntil(() => lastOpened() !== before, { timeout: 15_000 });
    const url = new URL(lastOpened());
    expect(`${url.origin}${url.pathname}`).toBe(`${home}/create-account`);
    expect(url.searchParams.get('next')).toMatch(/^\/oauth\/authorize\?/);
    // The app waits for the return and lets the person cancel.
    await expect($('button=Anuluj')).toBeDisplayed();
  });

  it('signs in to the new account after the registration', async () => {
    const next = new URL(lastOpened()).searchParams.get('next') ?? '';
    const name = `d${randomBytes(4).toString('hex')}`;

    const registered = await fetch(`${home}/api/account/registration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-nexus-request': '1' },
      body: JSON.stringify({
        nazwa: name,
        password: `Nx-${randomBytes(12).toString('base64url')}`,
        name: 'Ewa Testowa',
        zgoda: true,
        next,
      }),
    });
    expect(registered.status).toBe(201);
    const cookie = (registered.headers.get('set-cookie') ?? '').split(';')[0] ?? '';

    // Home continues the sign-in request of the app and answers with the address the system hands to the app.
    const authorize = await fetch(`${home}${next}`, { headers: { cookie }, redirect: 'manual' });
    const callback = authorize.headers.get('location') ?? '';
    expect(callback).toMatch(/^pl\.danaco-core\.nexus-mail:\/\/callback\?/);

    const second = spawn(application, [callback], { stdio: 'ignore' });
    const exited = await new Promise<number | null>((done) => {
      second.once('exit', (code) => {
        done(code);
      });
    });
    expect(exited).toBe(0);

    const folders = await $('nav[aria-label="Foldery"]');
    await folders.waitForDisplayed({ timeout: 60_000 });
    await expect($('button=Odebrane')).toBeDisplayed();
    expect(await browser.getWindowHandles()).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
