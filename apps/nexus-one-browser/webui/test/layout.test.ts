// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/layout.test.ts
// Responsibility:   Implements layout.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineDefaultBrowserSection,
  type NexusDefaultBrowserSection,
} from '../src/pages/settings/default-browser-section.js';
import {
  defineLayoutSection,
  type NexusLayoutSection,
} from '../src/pages/settings/layout-section.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineLayoutSection();
defineDefaultBrowserSection();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

function toggle(element: Element, index: number, checked: boolean) {
  const control = element.querySelectorAll('nx-switch')[index]!;
  control.dispatchEvent(new CustomEvent('nx-change', { detail: { checked }, bubbles: true }));
}

describe('window layout', () => {
  it('moves the module bar and the assistant panel and switches bar and conversation', async () => {
    const element = mount<NexusLayoutSection>('nexus-layout-section');
    await until(() => element.layout !== undefined);
    await settle(element);
    const [right, left] = element.querySelectorAll<HTMLInputElement>('input[name="side"]');
    expect(right!.checked).toBe(true);
    left!.checked = true;
    left!.dispatchEvent(new Event('change'));
    await until(() => bridge.layout.sidePanelRight === false);
    toggle(element, 0, false);
    await until(() => bridge.layout.railVisible === false);
    toggle(element, 1, true);
    await until(() => bridge.layout.conversationCollapsed);
    expect(element.layout).toEqual({
      sidePanelRight: false,
      railVisible: false,
      conversationCollapsed: true,
    });
  });

  it('reports failures to read or store the layout', async () => {
    bridge.getLayout.mockRejectedValueOnce(new Error('prefs'));
    const element = mount<NexusLayoutSection>('nexus-layout-section');
    await until(() => element.failed);
    await settle(element);
    expect(textOf(element)).toContain('Something went wrong');
    await element.load();
    bridge.setLayout.mockRejectedValueOnce(new Error('prefs'));
    await element.change({ railVisible: false });
    expect(element.failed).toBe(true);
  });
});

describe('default browser', () => {
  it('asks the system to make Nexus One the default browser', async () => {
    const element = mount<NexusDefaultBrowserSection>('nexus-default-browser-section');
    await until(() => textOf(element).includes('Make default'));
    expect(textOf(element)).toContain('open in another browser');
    click(button(element, 'Make default'));
    await until(() => textOf(element).includes('is your default browser'));
    expect(bridge.makeDefaultBrowser).toHaveBeenCalled();
  });

  it('explains a managed default and reports errors', async () => {
    bridge.defaultBrowser = { isDefault: false, canSet: false };
    const element = mount<NexusDefaultBrowserSection>('nexus-default-browser-section');
    await until(() => textOf(element).includes('manages the default browser'));
    expect(element.querySelector('nx-button')).toBeNull();
    document.body.replaceChildren();
    bridge.getDefaultBrowser.mockRejectedValueOnce(new Error('shell'));
    const failing = mount<NexusDefaultBrowserSection>('nexus-default-browser-section');
    await until(() => failing.failed);
    await settle(failing);
    expect(textOf(failing)).toContain('Something went wrong');
  });
});

describe('protection', () => {
  it('shows the threat list and switches protection', async () => {
    const { defineProtectionSection } = await import('../src/pages/settings/protection-section.js');
    defineProtectionSection();
    const element = mount<HTMLElement & { state: unknown; failed: boolean }>(
      'nexus-protection-section',
    );
    await until(() => textOf(element).includes('not been downloaded'));
    document.body.replaceChildren();
    expect(textOf(element)).toContain('it needs a Google API key');
    // Without a Google API key in the build the Safe Browsing switch stays inactive (BLOCKERS.md).
    expect(element.querySelectorAll('nx-switch')[1]!.hasAttribute('disabled')).toBe(true);
    document.body.replaceChildren();
    bridge.protection = {
      enabled: true,
      hosts: 12345,
      updated: Date.UTC(2026, 9, 1),
      google: false,
      googleAvailable: true,
    };
    const fresh = mount<HTMLElement & { state: unknown; failed: boolean }>(
      'nexus-protection-section',
    );
    const { language } = await import('../src/i18n.js');
    // textOf() folds the narrow no-break space of grouped digits into a space.
    const hosts = (12345).toLocaleString(language()).replace(/\s/g, ' ');
    await until(() => textOf(fresh).includes(`${hosts} dangerous sites`));
    expect(textOf(fresh)).toContain('Partial hashes of the addresses you visit go to Google.');
    expect(fresh.querySelectorAll('nx-switch')[1]!.hasAttribute('disabled')).toBe(false);
    toggle(fresh, 1, true);
    await until(() => bridge.protection.google);
    toggle(fresh, 0, false);
    await until(() => !bridge.protection.enabled);
    bridge.setProtection.mockRejectedValueOnce(new Error('prefs'));
    toggle(fresh, 0, true);
    await until(() => fresh.failed);
    await settle(fresh);
    expect(textOf(fresh)).toContain('Something went wrong');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
