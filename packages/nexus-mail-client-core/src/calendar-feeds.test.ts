// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar-feeds.test.ts
// Responsibility:   Implements calendar-feeds.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarFeed } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { FeedNotReadError, newFeed, subscribeFeed, unsubscribeFeed } from './calendar-feeds.js';

const feed = (id: string): CalendarFeed => ({ id, name: id, url: `https://example.com/${id}.ics`, color: 'blue' });

function planner(readable: boolean) {
  const feeds: { id: string }[] = [];
  return {
    refreshFeeds: vi.fn((list: readonly CalendarFeed[]) => {
      feeds.length = 0;
      if (readable) feeds.push(...list.map((entry) => ({ id: entry.id })));
      return Promise.resolve();
    }),
    snapshot: () => ({ feeds }) as never,
  };
}

describe('newFeed', () => {
  it('turns webcal into https, names the feed after the address when there is no name and takes colours in turn', () => {
    const first = newFeed([], ' ', 'webcal://example.com/a.ics', 'f1');
    expect(first).toEqual({ id: 'f1', name: 'https://example.com/a.ics', url: 'https://example.com/a.ics', color: 'purple' });
    expect(newFeed([first], 'Święta', 'https://example.com/b.ics', 'f2').color).toBe('teal');
  });
});

describe('subscribeFeed', () => {
  it('saves the subscription only after the server read the calendar', async () => {
    const settings = { update: vi.fn(() => Promise.resolve({} as never)) };
    const next = await subscribeFeed(planner(true), settings, [feed('a')], 'Święta', 'https://example.com/b.ics');
    expect(next.map((entry) => entry.name)).toEqual(['a', 'Święta']);
    expect(settings.update).toHaveBeenCalledWith({ calendarFeeds: next });
  });

  it('saves nothing when the calendar cannot be read', async () => {
    const settings = { update: vi.fn(() => Promise.resolve({} as never)) };
    await expect(subscribeFeed(planner(false), settings, [], 'x', 'https://example.com/x.ics')).rejects.toBeInstanceOf(
      FeedNotReadError,
    );
    expect(settings.update).not.toHaveBeenCalled();
  });

  it('refuses an address that is not http or https without asking the server', async () => {
    const view = planner(true);
    await expect(subscribeFeed(view, { update: vi.fn() }, [], 'x', 'ftp://example.com/x.ics')).rejects.toBeInstanceOf(
      FeedNotReadError,
    );
    expect(view.refreshFeeds).not.toHaveBeenCalled();
  });
});

describe('unsubscribeFeed', () => {
  it('removes the subscription from the account and from the view', async () => {
    const settings = { update: vi.fn(() => Promise.resolve({} as never)) };
    const view = planner(true);
    const next = await unsubscribeFeed(view, settings, [feed('a'), feed('b')], 'a');
    expect(next.map((entry) => entry.id)).toEqual(['b']);
    expect(settings.update).toHaveBeenCalledWith({ calendarFeeds: next });
    expect(view.refreshFeeds).toHaveBeenCalledWith(next, true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
