import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { $, browser, expect } from '@wdio/globals';

const application = resolve(import.meta.dirname, '../../src-tauri/target/release/nexus-mail-desktop');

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
