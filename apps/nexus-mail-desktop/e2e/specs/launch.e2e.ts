// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/specs/launch.e2e.ts
// Responsibility:   Implements launch.e2e.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { spawn } from 'node:child_process';
import { $, browser, expect } from '@wdio/globals';
import { application } from '../application.js';

describe('Launch of Nexus Mail desktop', () => {
  it('opens one window titled Nexus Mail', async () => {
    await expect(browser).toHaveTitle('Nexus Mail');
    expect(await browser.getWindowHandles()).toHaveLength(1);
  });

  it('asks for the Nexus account when nobody is signed in', async () => {
    const title = await $('#sign-in-title');
    await title.waitForDisplayed();
    await expect(title).toHaveText('Zaloguj się kontem Nexus');
    const action = await $('button=Zaloguj się kontem Nexus');
    await expect(action).toBeClickable();
  });

  it('applies a theme of the design system to the page', async () => {
    const theme = await browser.execute(() => document.documentElement.dataset['theme']);
    expect(['light', 'dark', 'amoled', 'midnight']).toContain(theme);
    const language = await browser.execute(() => document.documentElement.lang);
    expect(['pl', 'en']).toContain(language);
  });

  it('keeps a single instance when the app is started again with a mailto: link', async () => {
    const second = spawn(application, ['mailto:anna@example.com?subject=Test'], { stdio: 'ignore' });
    const exited = await new Promise<number | null>((done) => {
      second.once('exit', (code) => {
        done(code);
      });
    });
    expect(exited).toBe(0);
    expect(await browser.getWindowHandles()).toHaveLength(1);
    await expect(browser).toHaveTitle('Nexus Mail');
  });

  it('does not show technical text on the sign-in screen', async () => {
    const text = await $('main').getText();
    expect(text).not.toMatch(/undefined|\[object|Error:|TypeError/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
