// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/calendar-controller.test.ts
// Responsibility:   Implements calendar-controller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Calendar, CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { CalendarController, type FeedContent } from './calendar-controller.js';
import { MemoryBackend, replicaOf } from './test-support/replicas.js';

const personal: Calendar = {
  id: 'c1',
  name: 'Osobisty',
  isDefault: true,
  isSubscribed: true,
  sortOrder: 0,
  isVisible: true,
};
const meeting: CalendarEvent = {
  id: 'e1',
  uid: 'uid-1',
  calendarIds: { c1: true },
  title: 'Spotkanie',
  start: '2026-10-12T09:00:00',
  timeZone: 'UTC',
  duration: 'PT1H',
};
const series: CalendarEvent = {
  id: 'e2',
  uid: 'uid-2',
  calendarIds: { c1: true },
  title: 'Codziennie',
  start: '2026-10-12T08:00:00',
  timeZone: 'UTC',
  duration: 'PT30M',
  recurrenceRule: { frequency: 'daily', count: 5 },
};
const task: CalendarEvent = {
  id: 't1',
  uid: 'uid-t',
  calendarIds: { c1: true },
  '@type': 'Task',
  title: 'Zadanie',
  progress: 'needs-action',
};

function setup(options: { feed?: string | Error; cached?: FeedContent[] } = {}) {
  const calendars = new MemoryBackend<Calendar>([personal]);
  const events = new MemoryBackend<CalendarEvent>([meeting, series, task]);
  const api = {
    respond: vi.fn(() => Promise.resolve()),
    createCalendar: vi.fn(() => Promise.resolve('c9')),
    updateCalendar: vi.fn(() => Promise.resolve()),
    removeCalendar: vi.fn(() => Promise.resolve()),
    shareCalendar: vi.fn(() => Promise.resolve()),
    byUid: vi.fn(() => Promise.resolve<CalendarEvent | null>(null)),
  };
  const written: FeedContent[][] = [];
  let hidden: string[] = [];
  const clock = { at: new Date('2026-10-12T10:00:00Z') };
  const controller = new CalendarController({
    api,
    calendars: replicaOf('Calendar', calendars),
    events: replicaOf('CalendarEvent', events),
    readFeed: () =>
      options.feed instanceof Error
        ? Promise.reject(options.feed)
        : Promise.resolve(
            options.feed ??
              'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:f1\r\nDTSTART:20261020T100000Z\r\nSUMMARY:Święto\r\nEND:VEVENT\r\nEND:VCALENDAR',
          ),
    readFeedCache: () => Promise.resolve(options.cached ?? []),
    writeFeedCache: (feeds) => {
      written.push(feeds);
      return Promise.resolve();
    },
    hiddenFeeds: { read: () => hidden, write: (ids) => void (hidden = ids) },
    now: () => clock.at,
  });
  return { controller, calendars, events, api, written, clock, hidden: () => hidden };
}

const feed = { id: 'f1', name: 'Święta', url: 'https://example.com/a.ics', color: 'red' };

describe('loading', () => {
  it('shows the copy at once and catches up with the server', async () => {
    const { controller } = setup();
    expect(controller.snapshot().loaded).toBe(false);
    await controller.start([]);
    const state = controller.snapshot();
    expect(state.loaded).toBe(true);
    expect(state.calendars.map((entry) => entry.id)).toEqual(['c1']);
    expect(state.objects.map((entry) => entry.id).sort()).toEqual(['e1', 'e2', 't1']);
    expect(state.failed).toBe(false);
  });

  it('keeps working on the copy when the connection is lost, and sends the queue when it returns', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    events.online = false;
    await controller.setOnline(false);
    await controller.patchObject('e1', { title: 'Zmienione' });
    expect(controller.snapshot().objects.find((entry) => entry.id === 'e1')?.title).toBe('Zmienione');
    expect(controller.snapshot().pending).toBe(1);
    events.online = true;
    await controller.setOnline(true);
    expect(events.objects.get('e1')?.title).toBe('Zmienione');
    expect(controller.snapshot().pending).toBe(0);
  });

  it('notes a lost connection found while syncing, and other failures', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    events.online = false;
    await controller.sync();
    expect(controller.snapshot().online).toBe(false);
    events.online = true;
    events.failure = new Error('serwer');
    await controller.setOnline(true);
    expect(controller.snapshot().failed).toBe(true);
  });
});

describe('events', () => {
  it('creates an event and changes it by the difference between the old and the new', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    await controller.saveEvent({
      calendarIds: { c1: true },
      title: 'Nowe',
      start: '2026-10-13T10:00:00',
      duration: 'PT1H',
    });
    expect([...events.objects.values()].some((entry) => entry.title === 'Nowe')).toBe(true);
    await controller.saveEvent({ ...meeting, title: 'Inny tytuł' }, meeting);
    expect(events.pushes.at(-1)?.update[0]?.patch).toEqual({ title: 'Inny tytuł' });
  });

  it('removes an event', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    await controller.removeObject('e1');
    expect(events.objects.has('e1')).toBe(false);
  });

  it('changes or removes one occurrence, the following ones, or the whole series', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    const occurrence = { recurrenceId: '2026-10-14T08:00:00' };
    await controller.editOccurrence(series, occurrence, { title: 'Tylko to' }, 'this', 'UTC');
    expect(events.objects.get('e2')?.recurrenceOverrides?.['2026-10-14T08:00:00']).toEqual({
      title: 'Tylko to',
    });
    await controller.removeOccurrence(series, { recurrenceId: '2026-10-15T08:00:00' }, 'this', 'UTC');
    expect(events.objects.get('e2')?.recurrenceOverrides?.['2026-10-15T08:00:00']).toEqual({
      excluded: true,
    });
    await controller.editOccurrence(
      series,
      { recurrenceId: '2026-10-16T08:00:00' },
      { title: 'Od teraz' },
      'following',
      'UTC',
    );
    const ended = events.objects.get('e2')?.recurrenceRule;
    expect(ended?.until).toBe('2026-10-16T07:59:00');
    expect([...events.objects.values()].some((entry) => entry.title === 'Od teraz')).toBe(true);
    await controller.editOccurrence(series, { recurrenceId: null }, { title: 'Cała' }, 'all', 'UTC');
    await controller.removeOccurrence(series, { recurrenceId: '2026-10-14T08:00:00' }, 'following', 'UTC');
    await controller.removeOccurrence(series, { recurrenceId: null }, 'all', 'UTC');
    expect(events.objects.has('e2')).toBe(false);
  });

  it('completes a task and reopens it', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    await controller.toggleTask(task, 'UTC');
    expect(events.objects.get('t1')?.progress).toBe('completed');
    const done = controller.snapshot().objects.find((entry) => entry.id === 't1');
    await controller.toggleTask(done ?? task, 'UTC');
    expect(events.objects.get('t1')?.progress).toBe('needs-action');
  });

  it('answers an invitation through the server and finds an event by UID, locally first', async () => {
    const { controller, api } = setup();
    await controller.start([]);
    await controller.respond(meeting, 'me', 'tentative', 'Może');
    expect(api.respond).toHaveBeenCalledWith('e1', 'me', 'tentative', 'Może');
    expect((await controller.findByUid('uid-1'))?.id).toBe('e1');
    expect(await controller.findByUid('nikt')).toBeNull();
    expect(api.byUid).toHaveBeenCalledWith('nikt');
    await controller.setOnline(false);
    api.byUid.mockClear();
    expect(await controller.findByUid('nikt')).toBeNull();
    expect(api.byUid).not.toHaveBeenCalled();
  });

  it('counts the changes the server refused', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    events.push = () => Promise.resolve({ created: {}, failures: { e1: 'forbidden' } });
    for (let attempt = 0; attempt < 5; attempt += 1)
      await controller.patchObject('e1', { title: `x${String(attempt)}` });
    expect(controller.snapshot().rejected).toBeGreaterThan(0);
    controller.clearRejected();
    expect(controller.snapshot().rejected).toBe(0);
  });
});

describe('calendars', () => {
  it('manages calendars through the server and reloads', async () => {
    const { controller, api, calendars } = setup();
    await controller.start([]);
    expect(await controller.createCalendar('Praca', 'blue')).toBe('c9');
    expect(api.createCalendar).toHaveBeenCalledWith({
      name: 'Praca',
      color: 'blue',
      isSubscribed: true,
      isVisible: true,
    });
    await controller.updateCalendar('c1', { isVisible: false });
    await controller.removeCalendar('c1');
    await controller.shareCalendar('c1', 'p1', { mayReadItems: true });
    expect(api.updateCalendar).toHaveBeenCalledWith('c1', { isVisible: false });
    expect(api.removeCalendar).toHaveBeenCalledWith('c1');
    expect(api.shareCalendar).toHaveBeenCalledWith('c1', 'p1', { mayReadItems: true });
    expect(calendars.pulls).toBeGreaterThan(1);
  });

  it('imports an .ics file and exports calendars', async () => {
    const { controller, events } = setup();
    await controller.start([]);
    const count = await controller.importIcs(
      'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:i1\r\nDTSTART:20261030T080000Z\r\nSUMMARY:Importowane\r\nEND:VEVENT\r\nBEGIN:VTODO\r\nUID:i2\r\nSUMMARY:Zadanie z pliku\r\nEND:VTODO\r\nEND:VCALENDAR',
      'c1',
      'UTC',
    );
    expect(count).toBe(2);
    expect([...events.objects.values()].filter((entry) => entry.calendarIds['c1']).length).toBe(5);
    const text = controller.exportIcs(['c1'], 'Osobisty');
    expect(text).toContain('SUMMARY:Importowane');
    expect(text).toContain('X-WR-CALNAME:Osobisty');
    expect(controller.exportIcs(['inny'], 'x')).not.toContain('BEGIN:VEVENT');
    expect(controller.exportIcs([], 'wszystko')).toContain('SUMMARY:Spotkanie');
  });
});

describe('calendars from the web', () => {
  it('loads a feed, caches it and shows its events with identifiers of their own', async () => {
    const { controller, written } = setup();
    await controller.start([feed]);
    const [loaded] = controller.snapshot().feeds;
    expect(loaded?.events[0]).toMatchObject({
      id: 'feed:f1:f1',
      title: 'Święto',
      calendarIds: { 'feed:f1': true },
    });
    expect(written.at(-1)?.[0]?.id).toBe('f1');
  });

  it('keeps the cached copy when the feed cannot be read, and reuses a fresh copy', async () => {
    const cached: FeedContent = { id: 'f1', fetchedAt: '2026-10-12T09:50:00.000Z', events: [] };
    const fresh = setup({ cached: [cached], feed: new Error('x') });
    await fresh.controller.start([feed]);
    expect(fresh.controller.snapshot().feeds).toEqual([cached]);
    fresh.clock.at = new Date('2026-10-12T11:00:00Z');
    await fresh.controller.refreshFeeds([feed], true);
    expect(fresh.controller.snapshot().feeds).toEqual([cached]);
    const dropped = setup({ feed: new Error('x') });
    await dropped.controller.start([feed]);
    expect(dropped.controller.snapshot().feeds).toEqual([]);
  });

  it('does not load feeds while offline and remembers hidden feeds', async () => {
    const { controller, hidden } = setup();
    await controller.start([]);
    await controller.setOnline(false);
    await controller.refreshFeeds([feed]);
    expect(controller.snapshot().feeds).toEqual([]);
    controller.setFeedHidden('f1', true);
    expect(hidden()).toEqual(['f1']);
    controller.setFeedHidden('f1', false);
    expect(controller.snapshot().hiddenFeeds).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
