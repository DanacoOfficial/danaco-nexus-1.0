// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/settings.test.ts
// Responsibility:   Implements settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import { defineSettingsApp, type NexusSettingsApp } from '../src/pages/settings/settings-app.js';
import { button, click, FakeBridge, install, mount, textOf, until } from './support.js';

defineSettingsApp();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('settings page', () => {
  it('shows the account, profile and theme and links the browser settings', async () => {
    const element = mount<NexusSettingsApp>('nexus-settings-app');
    await until(() => textOf(element).includes('Manage account'));
    expect(textOf(element)).toContain('Personal');
    expect(textOf(element)).not.toContain('managed');
    expect(element.querySelector('nexus-appearance-section')).not.toBeNull();
    expect(element.querySelector('nexus-backup-section')).not.toBeNull();
    expect(element.querySelector('a[href="#settings-backup"]')).not.toBeNull();
    expect(textOf(element)).toContain('Signed in as ala@nexus.test');
    click(button(element, 'Manage account'));
    expect(bridge.opened).toEqual(['https://nexus.test/portal/konto']);
    const visited: string[] = [];
    element.navigate = (url) => visited.push(url);
    click(button(element, 'All browser settings'));
    expect(visited).toEqual(['chrome://settings/']);
    click(button(element, 'Sign out'));
    await until(() => textOf(element).includes('Sign in'));
    expect(bridge.signOut).toHaveBeenCalledTimes(1);
  });

  it('offers sign-in and marks a managed profile', async () => {
    bridge.config.signedIn = false;
    bridge.profileKind = 'family';
    const element = mount<NexusSettingsApp>('nexus-settings-app');
    await until(() => textOf(element).includes('Family'));
    expect(textOf(element)).toContain('managed');
    click(button(element, 'Sign in'));
    await until(() => bridge.signIns === 1);
  });

  it('sends registration to Nexus Home instead of registering in the browser', async () => {
    bridge.config.signedIn = false;
    const element = mount<NexusSettingsApp>('nexus-settings-app');
    await until(() => textOf(element).includes('@nexus.mail.pl'));
    click(button(element, 'Create account'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/create-account']);
  });

  it('names the organisation whose policies apply', async () => {
    bridge.config.organization = 'Danaco';
    bridge.profileKind = 'business';
    const element = mount<NexusSettingsApp>('nexus-settings-app');
    await until(() => textOf(element).includes('Managed by Danaco'));
    expect(element.querySelector('.settings__managed')).not.toBeNull();
  });

  it('retries after a failure', async () => {
    bridge.getProfileKind.mockRejectedValueOnce(new Error('bridge'));
    const element = mount<NexusSettingsApp>('nexus-settings-app');
    await until(() => textOf(element).includes('Try again'));
    click(button(element, 'Try again'));
    await until(() => textOf(element).includes('Personal'));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
