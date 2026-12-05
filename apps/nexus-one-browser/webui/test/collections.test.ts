// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/collections.test.ts
// Responsibility:   Implements collections.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineCollectionsApp,
  type NexusCollectionsApp,
} from '../src/pages/collections/collections-app.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineCollectionsApp();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('collections panel', () => {
  it('creates collections, adds the current page, opens and removes items', async () => {
    const element = mount<NexusCollectionsApp>('nexus-collections-app');
    await until(() => textOf(element).includes('Create a collection'));
    await element.create();
    element.newName = 'Travel';
    await element.create();
    await settle(element);
    expect(textOf(element)).toContain('Travel');
    click(button(element, 'Add current page'));
    await until(() => textOf(element).includes('Trip report'));
    expect(textOf(element)).toContain('Items: 1');
    click(button(element, 'Trip report'));
    expect(bridge.opened).toEqual(['https://example.com/trip']);
    click(element.querySelector('[aria-label="Delete: Trip report"]') as HTMLElement);
    await until(() => textOf(element).includes('Items: 0'));
    click(button(element, 'Delete'));
    await until(() => textOf(element).includes('Create a collection'));
    expect(bridge.collections).toEqual([]);
  });

  it('shows and writes notes in notes mode', async () => {
    bridge.collections = [
      {
        id: 'travel',
        name: 'Travel',
        items: [
          {
            id: 'i1',
            kind: 'page',
            title: 'Page',
            url: 'https://a.example',
            text: '',
            createdAt: '',
          },
        ],
      },
    ];
    const element = mount<NexusCollectionsApp>('nexus-collections-app', { mode: 'notes' });
    await until(() => textOf(element).includes('No notes yet'));
    await element.saveNote();
    element.draft = 'Buy tickets\nfor Friday';
    await element.saveNote();
    await settle(element);
    expect(textOf(element)).toContain('Buy tickets');
    expect(bridge.collections.find((c) => c.name === 'Notes')!.items[0]).toMatchObject({
      kind: 'note',
      title: 'Buy tickets',
    });
    element.draft = 'Second';
    await element.saveNote();
    expect(bridge.createCollection).toHaveBeenCalledTimes(1);
    const field = element.querySelector('nx-text-field')!;
    field.dispatchEvent(new CustomEvent('nx-input', { detail: { value: 'x' }, bubbles: true }));
    expect(element.draft).toBe('x');
  });

  it('reports storage errors and retries', async () => {
    bridge.failCollections = true;
    const element = mount<NexusCollectionsApp>('nexus-collections-app');
    await until(() => textOf(element).includes('Something went wrong'));
    bridge.failCollections = false;
    click(button(element, 'Try again'));
    await until(() => textOf(element).includes('Create a collection'));
    const name = element.querySelector('nx-text-field')!;
    name.dispatchEvent(new CustomEvent('nx-input', { detail: { value: 'Work' }, bubbles: true }));
    expect(element.newName).toBe('Work');
    bridge.failCollections = true;
    const notes = mount<NexusCollectionsApp>('nexus-collections-app', { mode: 'notes' });
    await until(() => textOf(notes).includes('Something went wrong'));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
