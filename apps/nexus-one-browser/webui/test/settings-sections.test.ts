// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/settings-sections.test.ts
// Responsibility:   Implements settings-sections.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import { defineAssistantSection } from '../src/pages/settings/assistant-section.js';
import {
  defineLanguageSection,
  type NexusLanguageSection,
} from '../src/pages/settings/language-section.js';
import { definePlanSection, type NexusPlanSection } from '../src/pages/settings/plan-section.js';
import { defineSyncSection, type NexusSyncSection } from '../src/pages/settings/sync-section.js';
import {
  defineVersionSection,
  type NexusVersionSection,
} from '../src/pages/settings/version-section.js';
import {
  button,
  click,
  FakeBridge,
  install,
  json,
  mount,
  settle,
  textOf,
  until,
} from './support.js';

definePlanSection();
defineSyncSection();
defineAssistantSection();
defineLanguageSection();
defineVersionSection();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

const ACTIVE = {
  plan: 'pro',
  aktywny: true,
  asystent: true,
  chmura: true,
  kredyty: 1420,
  zakup_url: 'https://nexus.test/portal/cennik?z=nexus-one',
};

function plan(answer: () => Response) {
  const element = document.createElement('nexus-plan-section') as NexusPlanSection;
  element.fetchImpl = (async () => answer()) as typeof fetch;
  document.body.append(element);
  return element;
}

describe('plan and credits section', () => {
  it('shows the plan, the credits and what the plan includes', async () => {
    const element = plan(() => json(ACTIVE));
    await until(() => textOf(element).includes('Pro'));
    expect(textOf(element)).toContain('Active');
    expect(textOf(element)).toContain('Credits left');
    expect(textOf(element)).toMatch(/1\D?420/);
    expect(textOf(element)).toContain('Nexus Assistant');
    expect(textOf(element)).toContain('Included');
    await settle(element);
    click(button(element, 'Manage plan'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/portal/konto']);
  });

  it('marks a service the plan does not include', async () => {
    const element = plan(() => json({ ...ACTIVE, chmura: false }));
    await until(() => textOf(element).includes('Not included'));
  });

  it('offers the purchase to an account without a plan', async () => {
    const element = plan(() =>
      json({
        ...ACTIVE,
        plan: null,
        aktywny: false,
        asystent: false,
        chmura: false,
        kredyty: null,
      }),
    );
    await until(() => textOf(element).includes('No plan'));
    expect(textOf(element)).toContain('need an active plan');
    expect(textOf(element)).not.toContain('Credits left');
    click(button(element, 'Choose a plan'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual([ACTIVE.zakup_url]);
  });

  it('asks a signed-out visitor to sign in without calling the API', async () => {
    bridge.config.signedIn = false;
    let calls = 0;
    const element = plan(() => ((calls += 1), json(ACTIVE)));
    await until(() => textOf(element).includes('Sign in'));
    click(button(element, 'Sign in'));
    await until(() => bridge.signIns === 1);
    expect(calls).toBe(0);
  });

  it('reports a plan that cannot be read and retries', async () => {
    let up = false;
    const element = plan(() => (up ? json(ACTIVE) : json({ detail: 'down' }, 503)));
    await until(() => textOf(element).includes('Cannot read the plan'));
    up = true;
    click(button(element, 'Try again'));
    await until(() => textOf(element).includes('Active'));
  });
});

describe('sync section', () => {
  it('shows the state of sync and opens the browser sync settings', async () => {
    bridge.syncStatus = 'paused';
    const element = mount<NexusSyncSection>('nexus-sync-section');
    await until(() => textOf(element).includes('Paused'));
    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'Choose what to sync'));
    expect(visited).toEqual(['chrome://settings/syncSetup']);
  });

  it.each([
    ['active', 'Up to date'],
    ['starting', 'Starting'],
    ['error', 'Needs attention'],
    ['off', 'Off'],
  ] as const)('names the state %s', async (status, label) => {
    bridge.syncStatus = status;
    const element = mount<NexusSyncSection>('nexus-sync-section');
    await until(() => textOf(element).includes(label));
  });

  it('asks to sign in when there is no account and reloads after sign-in', async () => {
    bridge.config.signedIn = false;
    const element = mount<NexusSyncSection>('nexus-sync-section');
    await until(() => textOf(element).includes('Sign in to your Nexus account to turn on sync'));
    click(button(element, 'Sign in'));
    await until(() => bridge.signIns === 1);
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await until(() => textOf(element).includes('Up to date'));
  });

  it('treats an unreadable state as off', async () => {
    bridge.getSyncStatus.mockRejectedValueOnce(new Error('sync'));
    const element = mount<NexusSyncSection>('nexus-sync-section');
    await until(() => textOf(element).includes('Off'));
  });
});

describe('assistant section', () => {
  it('says who chooses the model and opens Nexus', async () => {
    const element = mount<HTMLElement>('nexus-assistant-section');
    await until(() => textOf(element).includes('Nexus chooses the model'));
    await settle(element);
    click(button(element, 'Open Nexus'));
    expect(bridge.opened).toEqual(['https://nexus.test']);
  });
});

describe('language section', () => {
  it('names the language of the browser and leads to its language settings', async () => {
    document.documentElement.lang = 'en';
    const element = mount<NexusLanguageSection>('nexus-language-section');
    await settle(element);
    expect(textOf(element)).toContain('Interface language');
    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'Language settings'));
    expect(visited).toEqual(['chrome://settings/languages']);
  });
});

describe('version section', () => {
  it('shows the version and sends Linux to the About page', async () => {
    const element = mount<NexusVersionSection>('nexus-version-section');
    await until(() => textOf(element).includes('154.0.8037.1004'));
    expect(textOf(element)).toContain('Updates arrive with the other updates of your system');
    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'About Nexus One'));
    expect(visited).toEqual(['chrome://help/']);
  });

  it('offers a check for updates where the browser updates itself', async () => {
    bridge.config = { ...bridge.config, updates: 'updater' };
    const element = mount<NexusVersionSection>('nexus-version-section');
    await until(() => textOf(element).includes('updates itself in the background'));
    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'Check for updates'));
    expect(visited).toEqual(['chrome://help/']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
