// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar-feeds.ts
// Responsibility:   Implements calendar-feeds.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarFeed, SettingsApi } from '@nexus-mail/jmap-client';
import type { CalendarController } from './collab/calendar-controller.js';

/** Colours of the calendars from the web, taken in turn. */
export const FEED_COLORS = ['purple', 'teal', 'orange', 'green', 'red', 'blue'] as const;

/** The server could not read a calendar from the address; nothing was saved. */
export class FeedNotReadError extends Error {
  constructor() {
    super('feed not read');
    this.name = 'FeedNotReadError';
  }
}

type FeedPlanner = Pick<CalendarController, 'refreshFeeds' | 'snapshot'>;

/** A new subscription: the address as `https:` (`webcal:` is the same address), a name (the address when none), the next colour. */
export function newFeed(existing: readonly CalendarFeed[], name: string, url: string, id: string): CalendarFeed {
  const address = url.trim().replace(/^webcal:/i, 'https:');
  return {
    id,
    name: name.trim() === '' ? address : name.trim(),
    url: address,
    color: FEED_COLORS[existing.length % FEED_COLORS.length] ?? 'gray',
  };
}

/**
 * Subscribes to a calendar on the web: the server reads it once to prove that the address works, and only then the
 * subscription is saved in the account (so every client of the person shows it). Returns the list now in force.
 */
export async function subscribeFeed(
  planner: FeedPlanner,
  settings: Pick<SettingsApi, 'update'>,
  existing: readonly CalendarFeed[],
  name: string,
  url: string,
): Promise<CalendarFeed[]> {
  const feed = newFeed(existing, name, url, crypto.randomUUID());
  if (!/^https?:\/\//i.test(feed.url)) throw new FeedNotReadError();
  const next = [...existing, feed];
  await planner.refreshFeeds(next, true);
  if (!planner.snapshot().feeds.some((entry) => entry.id === feed.id)) throw new FeedNotReadError();
  await settings.update({ calendarFeeds: next });
  return next;
}

/** Removes a subscription from the account and from the view. Returns the list now in force. */
export async function unsubscribeFeed(
  planner: FeedPlanner,
  settings: Pick<SettingsApi, 'update'>,
  existing: readonly CalendarFeed[],
  id: string,
): Promise<CalendarFeed[]> {
  const next = existing.filter((entry) => entry.id !== id);
  await settings.update({ calendarFeeds: next });
  await planner.refreshFeeds(next, true);
  return next;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
