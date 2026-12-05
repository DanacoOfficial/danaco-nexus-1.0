// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/welcome.test.ts
// Responsibility:   Implements welcome.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import { defineWelcomeApp, type NexusWelcomeApp } from '../src/pages/welcome/welcome-app.js';
import { button, click, FakeBridge, install, mount, textOf, until } from './support.js';

defineWelcomeApp();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

const radio = (element: Element, kind: string) =>
  element.querySelector<HTMLInputElement>(`input[value="${kind}"]`)!;

describe('welcome page', () => {
  it('offers sign-in and chooses the profile kind', async () => {
    bridge.config.signedIn = false;
    const element = mount<NexusWelcomeApp>('nexus-welcome-app');
    await until(() => element.kind !== undefined);
    await element.updateComplete;
    expect(radio(element, 'personal').checked).toBe(true);
    click(button(element, 'Sign in'));
    await until(() => bridge.signIns === 1);
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await until(() => element.signedIn === true);

    radio(element, 'family').click();
    await until(() => bridge.profileKind === 'family');
    expect(element.kind).toBe('family');

    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'Start browsing'));
    expect(visited).toEqual(['chrome://newtab/']);
  });

  it('sends registration to Nexus Home and says the account is the @nexus.mail.pl address', async () => {
    bridge.config.signedIn = false;
    const element = mount<NexusWelcomeApp>('nexus-welcome-app');
    await until(() => element.issuer !== undefined);
    await element.updateComplete;
    expect(textOf(element)).toContain('@nexus.mail.pl');
    click(button(element, 'Create account'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/create-account']);
  });

  it('offers no registration to a signed-in account', async () => {
    bridge.config.signedIn = true;
    const element = mount<NexusWelcomeApp>('nexus-welcome-app');
    await until(() => element.signedIn === true);
    await element.updateComplete;
    expect(textOf(element)).not.toContain('Create account');
  });

  it('shows a managed profile without letting the page change it', async () => {
    bridge.profileKind = 'business';
    const element = mount<NexusWelcomeApp>('nexus-welcome-app');
    await until(() => element.kind === 'business');
    await element.updateComplete;
    expect(textOf(element)).toContain('You are signed in.');
    expect(element.querySelector('fieldset')!.disabled).toBe(true);
    expect(textOf(element)).toContain('managed');

    await element.choose('personal');
    expect(bridge.profileKind).toBe('business');
    expect(element.locked).toBe(true);
  });

  it('reports other failures and falls back when the kind is unknown', async () => {
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('bridge'));
    bridge.getProfileKind.mockRejectedValueOnce(new Error('bridge'));
    const element = mount<NexusWelcomeApp>('nexus-welcome-app');
    await until(() => element.kind !== undefined);
    expect(element.kind).toBe('personal');
    expect(element.signedIn).toBe(false);

    bridge.setProfileKind.mockRejectedValueOnce(new Error('prefs'));
    await element.choose('family');
    await element.updateComplete;
    expect(element.failed).toBe(true);
    expect(element.querySelector('nx-alert')).not.toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
