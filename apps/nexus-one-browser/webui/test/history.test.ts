// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/history.test.ts
// Responsibility:   Implements history.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@nexus/lit';
import { defineHistoryApp, type NexusHistoryApp } from '../src/pages/history/history-app.js';
import { button, click, FakeBridge, install, mount, settle, textOf, until } from './support.js';

defineHistoryApp();

let bridge: FakeBridge;

beforeEach(() => {
  bridge = install();
  bridge.history = [
    { title: 'Trip report', url: 'https://example.com/trip', lastVisit: '2026-09-30T10:00:00Z' },
    { title: '', url: 'https://krakow.example/', lastVisit: '2026-09-29T08:00:00Z' },
  ];
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('history panel', () => {
  it('lists entries by day, opens and deletes them', async () => {
    const element = mount<NexusHistoryApp>('nexus-history-app');
    await until(() => textOf(element).includes('Trip report'));
    expect(element.querySelectorAll('h2')).toHaveLength(2);
    expect(textOf(element)).toContain('https://krakow.example/');
    click(button(element, 'Trip report'));
    expect(bridge.opened).toEqual(['https://example.com/trip']);
    click(element.querySelector('[aria-label="Delete: Trip report"]') as HTMLElement);
    await until(() => !textOf(element).includes('Trip report'));
    click(element.querySelector('[aria-label="Delete: https://krakow.example/"]') as HTMLElement);
    await until(() => textOf(element).includes('No pages in history.'));
  });

  it('searches after a pause', async () => {
    const element = mount<NexusHistoryApp>('nexus-history-app');
    await until(() => element.entries !== undefined);
    vi.useFakeTimers();
    element.search('tri');
    element.search('trip');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await until(() => element.entries?.length === 1);
    expect(bridge.queryHistory).toHaveBeenLastCalledWith('trip');
    element.remove();
  });

  it('reports failures and retries', async () => {
    bridge.queryHistory.mockRejectedValueOnce(new Error('history'));
    const element = mount<NexusHistoryApp>('nexus-history-app');
    await until(() => element.failed);
    await settle(element);
    (element.querySelector('nx-alert nx-button') as HTMLElement).click();
    await until(() => !element.failed && element.entries?.length === 2);
    bridge.deleteHistoryUrl.mockRejectedValueOnce(new Error('gone'));
    await element.deleteEntry(bridge.history[0]!);
    expect(element.failed).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
