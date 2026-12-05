// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/workspaces.test.ts
// Responsibility:   Implements workspaces.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineWorkspacesSection,
  type NexusWorkspacesSection,
} from '../src/pages/collections/workspaces-section.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineWorkspacesSection();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('workspaces section', () => {
  it('saves the window, replaces by name, opens and deletes', async () => {
    const element = mount<NexusWorkspacesSection>('nexus-workspaces-section');
    await until(() => textOf(element).includes('Save the tabs'));
    await element.save();
    expect(bridge.saveWorkspace).not.toHaveBeenCalled();

    element.newName = ' Work ';
    await element.save(new Event('submit'));
    await settle(element);
    expect(textOf(element)).toContain('Work');
    expect(textOf(element)).toContain('Tabs: 1');
    expect(element.newName).toBe('');

    bridge.windowTabs = [
      { url: 'https://a.example/', title: 'A', pinned: true },
      { url: 'https://b.example/', title: 'B', pinned: false },
    ];
    element.newName = 'Work';
    await element.save();
    await settle(element);
    expect(element.workspaces).toHaveLength(1);
    expect(textOf(element)).toContain('Tabs: 2');

    click(button(element, 'Open'));
    await until(() => bridge.openedWorkspaces.length === 1);
    expect(bridge.openedWorkspaces).toEqual(['w1']);

    click(element.querySelector('[aria-label="Delete: Work"]') as HTMLElement);
    await until(() => textOf(element).includes('Save the tabs'));
    expect(bridge.workspaces).toEqual([]);
  });

  it('reports bridge failures', async () => {
    bridge.listWorkspaces.mockRejectedValueOnce(new Error('storage'));
    const element = mount<NexusWorkspacesSection>('nexus-workspaces-section');
    await until(() => element.failed);
    expect(element.querySelector('nx-alert')).not.toBeNull();
    await element.load();
    await settle(element);
    expect(element.failed).toBe(false);

    bridge.deleteWorkspace.mockRejectedValueOnce(new Error('gone'));
    await element.deleteWorkspace({ id: 'x', name: 'X', updatedAt: '', tabs: [] });
    expect(element.failed).toBe(true);
  });

  it('removes and opens before the list is loaded', async () => {
    const element = document.createElement('nexus-workspaces-section') as NexusWorkspacesSection;
    element.bridge = bridge;
    await element.deleteWorkspace({ id: 'x', name: 'X', updatedAt: '', tabs: [] });
    expect(element.workspaces).toEqual([]);
    element.workspaces = undefined;
    element.newName = 'Fresh';
    await element.save();
    expect(element.workspaces).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
