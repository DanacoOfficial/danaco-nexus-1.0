// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/appearance.test.ts
// Responsibility:   Implements appearance.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineAppearanceSection,
  type NexusAppearanceSection,
} from '../src/pages/collections/appearance-section.js';
import { FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineAppearanceSection();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('appearance section', () => {
  it('shows the stored variant and changes it', async () => {
    bridge.darkVariant = 'amoled';
    const element = mount<NexusAppearanceSection>('nexus-appearance-section');
    await until(() => element.variant === 'amoled');
    await settle(element);
    expect(textOf(element)).toContain('Dark theme');
    const radios = [...element.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    radios[2]!.click();
    await until(() => element.variant === 'midnight');
    expect(bridge.darkVariant).toBe('midnight');
    radios[0]!.click();
    await until(() => bridge.darkVariant === 'dark');
  });

  it('reports failures to read and to store the variant', async () => {
    bridge.getDarkVariant.mockRejectedValueOnce(new Error('prefs'));
    const element = mount<NexusAppearanceSection>('nexus-appearance-section');
    await until(() => element.failed);
    await settle(element);
    expect(element.querySelector('nx-alert')).not.toBeNull();
    expect((element.querySelector('input[type="radio"]') as HTMLInputElement).disabled).toBe(true);
    await element.load();
    expect(element.failed).toBe(false);
    bridge.setDarkVariant.mockRejectedValueOnce(new Error('prefs'));
    await element.choose('amoled');
    expect(element.failed).toBe(true);
    expect(element.variant).toBe('dark');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
