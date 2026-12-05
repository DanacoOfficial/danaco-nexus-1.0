// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/protection-warning.test.ts
// Responsibility:   Implements protection-warning.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  blockedSite,
  defineProtectionWarningApp,
  type NexusProtectionWarningApp,
} from '../src/pages/protection-warning/protection-warning-app.js';
import { button, click, FakeBridge, install, mount, textOf, until } from './support.js';

defineProtectionWarningApp();

let bridge: FakeBridge;
const BLOCKED = 'https://login.phish.example/signin?next=1';

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

function warning(url: string | undefined = BLOCKED) {
  const element = document.createElement(
    'nexus-protection-warning-app',
  ) as NexusProtectionWarningApp;
  element.site = url === undefined ? undefined : blockedSite(`?url=${encodeURIComponent(url)}`);
  document.body.append(element);
  return element;
}

describe('blocked site from the address of the page', () => {
  it('takes only web addresses', () => {
    expect(blockedSite(`?url=${encodeURIComponent(BLOCKED)}`)?.hostname).toBe(
      'login.phish.example',
    );
    expect(blockedSite('?url=javascript:alert(1)')).toBeUndefined();
    expect(blockedSite('?url=chrome://settings')).toBeUndefined();
    expect(blockedSite('?url=not a url')).toBeUndefined();
    expect(blockedSite('')).toBeUndefined();
  });
});

describe('protection warning page', () => {
  it('names the site and the list it was found on', async () => {
    const element = warning();
    await until(() => textOf(element).includes('This site may be dangerous'));
    expect(textOf(element)).toContain('blocked login.phish.example');
    expect(textOf(element)).toContain('Open threat list');
    expect(element.querySelector('h1')?.textContent).toBe('This site may be dangerous');
    expect(element.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('goes back on request', async () => {
    const element = warning();
    await element.updateComplete;
    click(button(element, 'Go back'));
    await until(() => bridge.leaveWarning.mock.calls.length === 1);
  });

  it('opens the site anyway only after the explicit button and says for how long', async () => {
    const element = warning();
    await element.updateComplete;
    expect(textOf(element)).toContain(
      'The exception for login.phish.example lasts until you close the browser',
    );
    expect(bridge.proceeded).toEqual([]);
    click(button(element, 'Continue anyway'));
    await until(() => bridge.proceeded.length === 1);
    expect(bridge.proceeded).toEqual([new URL(BLOCKED).href]);
  });

  it('reports a mistake once and confirms', async () => {
    const element = warning();
    await element.updateComplete;
    click(button(element, 'Report a mistake'));
    await until(() => textOf(element).includes('Thank you'));
    expect(bridge.reportMistake).toHaveBeenCalledTimes(1);
    click(button(element, 'Report a mistake'));
    expect(bridge.reportMistake).toHaveBeenCalledTimes(1);
  });

  it('says so when the report could not be sent', async () => {
    bridge.reportAccepted = false;
    const element = warning();
    await element.updateComplete;
    click(button(element, 'Report a mistake'));
    await until(() => textOf(element).includes('could not be sent'));
    bridge.reportMistake.mockRejectedValueOnce(new Error('bridge'));
    click(button(element, 'Report a mistake'));
    await until(() => element.report === 'failed');
  });

  it('shows an error when leaving or continuing fails', async () => {
    bridge.leaveWarning.mockRejectedValueOnce(new Error('bridge'));
    const element = warning();
    await element.updateComplete;
    click(button(element, 'Go back'));
    await until(() => element.failed);
    bridge.proceedAnyway.mockRejectedValueOnce(new Error('bridge'));
    click(button(element, 'Continue anyway'));
    await until(() => element.failed && element.querySelector('nx-alert') !== null);
  });

  it('explains itself when no site is blocked', async () => {
    const element = mount<NexusProtectionWarningApp>('nexus-protection-warning-app');
    element.site = undefined;
    element.requestUpdate();
    await until(() => textOf(element).includes('opens when Nexus One blocks'));
    await element.proceed();
    await element.sendReport();
    expect(bridge.proceedAnyway).not.toHaveBeenCalled();
    expect(bridge.reportMistake).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
