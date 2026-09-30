import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import { defineNewTabApp, type NexusNewTabApp } from '../src/pages/newtab/newtab-app.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineNewTabApp();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('new tab page', () => {
  it('shows shortcuts, workspaces and recent collections', async () => {
    bridge.sites = [
      { title: 'Example', url: 'https://example.com/' },
      { title: '', url: 'https://kids.example/path' },
    ];
    bridge.workspaces = [{ id: 'w1', name: 'Work', updatedAt: '', tabs: [] }];
    bridge.collections = [
      {
        id: 'c1',
        name: 'Travel',
        items: [
          { id: 'i', kind: 'page', title: 'x', url: 'https://x.example/', text: '', createdAt: '' },
        ],
      },
      { id: 'c2', name: 'Empty', items: [] },
    ];
    const element = mount<NexusNewTabApp>('nexus-newtab-app');
    await until(() => textOf(element).includes('Example'));
    expect(textOf(element)).toContain('kids.example');
    expect(textOf(element)).toContain('Travel');
    expect(textOf(element)).not.toContain('Empty');
    click(button(element, 'Example'));
    expect(bridge.opened).toEqual(['https://example.com/']);
    click(button(element, 'Work'));
    await until(() => bridge.openedWorkspaces.length === 1);
    expect(bridge.openedWorkspaces).toEqual(['w1']);
  });

  it('searches with the default engine', async () => {
    const element = mount<NexusNewTabApp>('nexus-newtab-app');
    await until(() => element.sites !== undefined);
    await element.search();
    expect(bridge.searches).toEqual([]);
    element.query = '  kraków  ';
    await settle(element);
    await element.search(new Event('submit'));
    expect(bridge.searches).toEqual(['kraków']);
  });

  it('keeps working when a source fails', async () => {
    bridge.topSites.mockRejectedValueOnce(new Error('top sites'));
    bridge.listWorkspaces.mockRejectedValueOnce(new Error('prefs'));
    bridge.listCollections.mockRejectedValueOnce(new Error('prefs'));
    const element = mount<NexusNewTabApp>('nexus-newtab-app');
    await until(() => element.sites !== undefined);
    expect(element.sites).toEqual([]);
    expect(element.workspaces).toEqual([]);
    expect(element.collections).toEqual([]);
    expect(element.querySelector('form[role="search"]')).not.toBeNull();
  });
});
