// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-page-flows.test.tsx
// Responsibility:   Implements calendar-page-flows.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import {
  CALENDAR_ACCESS,
  type Calendar,
  type CalendarEvent,
  type CalendarFeed,
} from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarController } from '@nexus-mail/client-core';
import { DEFAULT_ROUTE, type Route } from '../../client/route';
import { MemoryBackend, replicaOf } from '../../client/test-support/replicas';
import { messages } from '../../i18n/messages';
import { CalendarPage, type CalendarPageProps } from './calendar-page';

const t = messages('pl');
const personal: Calendar = {
  id: 'c1',
  name: 'Osobisty',
  color: 'blue',
  isDefault: true,
  isSubscribed: true,
  sortOrder: 0,
  isVisible: true,
};
const meeting: CalendarEvent = {
  id: 'e1',
  uid: 'u1',
  calendarIds: { c1: true },
  title: 'Spotkanie zespołu',
  start: '2026-10-14T09:00:00',
  timeZone: 'Europe/Warsaw',
  duration: 'PT1H',
};
const daily: CalendarEvent = {
  id: 'e3',
  uid: 'u3',
  calendarIds: { c1: true },
  title: 'Codziennie',
  start: '2026-10-12T07:00:00',
  timeZone: 'Europe/Warsaw',
  duration: 'PT15M',
  recurrenceRule: { frequency: 'daily', count: 5 },
};
const invitation: CalendarEvent = {
  id: 'e5',
  uid: 'u5',
  calendarIds: { c1: true },
  title: 'Zaproszenie',
  start: '2026-10-15T10:00:00',
  timeZone: 'Europe/Warsaw',
  duration: 'PT1H',
  organizerCalendarAddress: 'mailto:szef@example.com',
  participants: {
    owner: {
      '@type': 'Participant',
      calendarAddress: 'mailto:szef@example.com',
      name: 'Szef',
      roles: { owner: true, attendee: true },
      participationStatus: 'accepted',
    },
    me: {
      '@type': 'Participant',
      calendarAddress: 'mailto:jan@example.com',
      roles: { attendee: true },
      participationStatus: 'needs-action',
    },
  },
};
const FEED: CalendarFeed = { id: 'f1', name: 'Święta', url: 'https://example.com/f.ics', color: 'purple' };
const FEED_TEXT =
  'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:f1\r\nDTSTART:20261014T150000Z\r\nSUMMARY:Święto z sieci\r\nEND:VEVENT\r\nEND:VCALENDAR';

interface Options {
  principals?: object;
  people?: object;
  route?: Partial<Route>;
  calendars?: Calendar[];
  events?: CalendarEvent[];
  feeds?: CalendarFeed[];
  readFeed?: () => Promise<string>;
  start?: boolean;
  failLoad?: boolean;
}

async function setup(options: Options = {}) {
  const events = new MemoryBackend<CalendarEvent>(options.events ?? [meeting, daily]);
  if (options.failLoad) events.failure = new Error('offline');
  const api = {
    respond: vi.fn(() => Promise.resolve()),
    createCalendar: vi.fn(() => Promise.resolve('c9')),
    updateCalendar: vi.fn(() => Promise.resolve()),
    removeCalendar: vi.fn(() => Promise.resolve()),
    shareCalendar: vi.fn(() => Promise.resolve()),
    byUid: vi.fn(() => Promise.resolve(null)),
  };
  const feeds = options.feeds ?? [];
  const controller = new CalendarController({
    api,
    calendars: replicaOf('Calendar', new MemoryBackend<Calendar>(options.calendars ?? [personal])),
    events: replicaOf('CalendarEvent', events),
    readFeed: options.readFeed ?? (() => Promise.resolve(FEED_TEXT)),
    readFeedCache: () => Promise.resolve([]),
    writeFeedCache: () => Promise.resolve(),
    hiddenFeeds: { read: () => [], write: () => undefined },
  });
  if (options.start !== false) await controller.start(feeds).catch(() => undefined);
  const navigate = vi.fn();
  const updateFeeds = vi.fn(() => Promise.resolve());
  const onToast = vi.fn();
  const props: CalendarPageProps = {
    t,
    locale: 'pl-PL',
    controller,
    people: (options.people ?? null) as CalendarPageProps['people'],
    principals: (options.principals ?? null) as CalendarPageProps['principals'],
    route: { ...DEFAULT_ROUTE, module: 'calendar', view: 'week', date: '2026-10-14', ...options.route },
    navigate,
    settings: {
      calendarFeeds: feeds,
      taskLists: [],
      weekStartsOn: 1,
      timeZone: '',
      defaultReminderMinutes: 15,
    },
    updateFeeds,
    me: { address: 'jan@example.com', name: 'Jan' },
    addresses: ['jan@example.com'],
    zone: 'Europe/Warsaw',
    onToast,
    onOpenBooking: vi.fn(),
  };
  render(<CalendarPage {...props} />);
  return { controller, events, api, navigate, updateFeeds, onToast, props };
}

const scopeDialogConfirm = (name: string) =>
  within(screen.getAllByRole('dialog').at(-1) as HTMLElement).getByRole('button', { name });

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
    value: () => undefined,
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CalendarPage before and after loading', () => {
  it('shows a placeholder until the calendar is loaded', async () => {
    await setup({ start: false });
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('opens on the current week when the route names no date, and adds an event there', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-20T10:00:00Z'));
    await setup({ route: { date: null } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('16 lis – 22 lis');
    expect(screen.queryByRole('button', { name: /Spotkanie zespołu/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.addEvent }));
    expect(screen.getByLabelText(t.eventTitle)).toBeTruthy();
  });

  it('says that the calendar could not be loaded and loads it again on request', async () => {
    const { events } = await setup({ failLoad: true });
    expect(screen.getByText(t.moduleLoadFailed)).toBeTruthy();
    events.failure = null;
    const pulls = events.pulls;
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(events.pulls).toBeGreaterThan(pulls);
    });
  });
});

describe('CalendarPage with a calendar that is not the default', () => {
  it('adds new events to the first calendar one may write to', async () => {
    const { controller } = await setup({ calendars: [{ ...personal, isDefault: false }] });
    fireEvent.click(screen.getByRole('button', { name: t.addEvent }));
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'W pierwszym kalendarzu' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      const saved = controller.snapshot().objects.find((object) => object.title === 'W pierwszym kalendarzu');
      expect(saved?.calendarIds).toEqual({ c1: true });
    });
  });
});

describe('CalendarPage with calendars from the web', () => {
  it('shows an event of a web calendar and opens it without a way to change it', async () => {
    await setup({ feeds: [FEED] });
    fireEvent.click(await screen.findByRole('button', { name: /Święto z sieci/ }));
    expect(screen.getByLabelText(t.eventTitle)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.save })).toBeNull();
    expect(screen.queryByRole('button', { name: t.delete })).toBeNull();
  });

  it('hides the events of a web calendar that is switched off', async () => {
    await setup({ feeds: [FEED] });
    await screen.findByRole('button', { name: /Święto z sieci/ });
    fireEvent.click(
      within(screen.getByRole('complementary', { name: t.calendars })).getByRole('checkbox', {
        name: /Święta/,
      }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Święto z sieci/ })).toBeNull();
    });
  });

  it('forgets a web calendar when asked', async () => {
    const { updateFeeds } = await setup({ feeds: [FEED] });
    fireEvent.click(screen.getByRole('button', { name: `${t.calendarUnsubscribe}: Święta` }));
    expect(updateFeeds).toHaveBeenCalledWith([]);
  });

  it('does not remember an address that could not be read', async () => {
    const { updateFeeds } = await setup({ readFeed: () => Promise.reject(new Error('unreachable')) });
    fireEvent.click(screen.getByRole('button', { name: t.calendarSubscribe }));
    fireEvent.change(screen.getByLabelText(t.calendarFeedUrl), {
      target: { value: 'https://example.com/zly.ics' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: t.calendarSubscribe }).at(-1) as HTMLElement);
    expect(await screen.findByText(t.calendarSubscribeFailed)).toBeTruthy();
    expect(updateFeeds).not.toHaveBeenCalled();
  });
});

describe('CalendarPage: the month', () => {
  it('creates an event by clicking an empty day', async () => {
    await setup({ route: { view: 'month' } });
    const cells = screen.getAllByRole('gridcell');
    fireEvent.click(cells[cells.length - 1] as HTMLElement);
    expect(screen.getByLabelText(t.eventTitle)).toBeTruthy();
  });

  it('opens a day in the day view by its number', async () => {
    const { navigate } = await setup({ route: { view: 'month' } });
    const cell = screen.getAllByRole('gridcell')[10] as HTMLElement;
    fireEvent.click(within(cell).getAllByRole('button')[0] as HTMLElement);
    expect(navigate).toHaveBeenLastCalledWith(
      expect.objectContaining({ view: 'day', date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string }),
    );
  });

  it('moves an event to another day by dragging it', async () => {
    const { controller } = await setup({ route: { view: 'month' } });
    const data = new Map<string, string>();
    const dataTransfer = {
      effectAllowed: '',
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
      get types() {
        return [...data.keys()];
      },
    };
    const target = screen
      .getAllByRole('gridcell')
      .find(
        (cell) =>
          /15/.test(cell.getAttribute('aria-label') ?? '') &&
          /paźdz/i.test(cell.getAttribute('aria-label') ?? ''),
      );
    expect(target).toBeTruthy();
    fireEvent.dragStart(screen.getByRole('button', { name: /Spotkanie zespołu/ }), { dataTransfer });
    fireEvent.dragOver(target as HTMLElement, { dataTransfer });
    fireEvent.drop(target as HTMLElement, { dataTransfer });
    await waitFor(() => {
      expect(controller.snapshot().objects.find((object) => object.id === 'e1')?.start).toBe(
        '2026-10-15T09:00:00',
      );
    });
  });
});

describe('CalendarPage: resizing', () => {
  it('lengthens an event by dragging its lower edge', async () => {
    const { controller } = await setup();
    const handle = screen
      .getByRole('button', { name: /Spotkanie zespołu/ })
      .parentElement?.querySelector('span[aria-hidden="true"]') as HTMLElement;
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 100, clientY: 148 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 100, clientY: 148 });
    await waitFor(() => {
      expect(controller.snapshot().objects.find((object) => object.id === 'e1')?.duration).toBe('PT2H');
    });
  });
});

describe('CalendarPage: series', () => {
  it('changes the whole series after asking for the scope', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getAllByRole('button', { name: /Codziennie/ })[1] as HTMLElement);
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'Cała seria' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    fireEvent.click(screen.getByLabelText(t.seriesScope_all));
    fireEvent.click(scopeDialogConfirm(t.save));
    await waitFor(() => {
      expect(controller.snapshot().objects.find((object) => object.id === 'e3')?.title).toBe('Cała seria');
    });
  });

  it('removes one occurrence of a series after asking for the scope', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getAllByRole('button', { name: /Codziennie/ })[1] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    fireEvent.click(scopeDialogConfirm(t.delete));
    await waitFor(() => {
      const series = controller.snapshot().objects.find((object) => object.id === 'e3');
      expect(Object.values(series?.recurrenceOverrides ?? {})).toEqual([{ excluded: true }]);
    });
  });
});

describe('CalendarPage: managing a calendar', () => {
  const work: Calendar = {
    id: 'c3',
    name: 'Praca',
    color: 'green',
    isSubscribed: true,
    sortOrder: 1,
    isVisible: true,
    shareWith: { p1: CALENDAR_ACCESS.read },
  };
  const principals = () => ({
    byIds: vi.fn(() =>
      Promise.resolve([{ id: 'p1', name: 'Ola', email: 'ola@example.com', type: 'individual' }]),
    ),
    byEmail: vi.fn((address: string) =>
      Promise.resolve(address === 'nikt@example.com' ? null : { id: 'p2', name: 'Ewa', email: address }),
    ),
    resources: vi.fn(() => Promise.resolve([])),
    availability: vi.fn(() => Promise.resolve([])),
  });
  const open = () => {
    fireEvent.click(screen.getByRole('button', { name: `${t.calendarEdit}: Praca` }));
    return screen.getByRole('dialog');
  };

  it('renames a calendar', async () => {
    const { api } = await setup({ calendars: [personal, work] });
    const dialog = open();
    fireEvent.change(within(dialog).getByLabelText(t.calendarName), { target: { value: 'Projekty' } });
    fireEvent.click(within(dialog).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(api.updateCalendar).toHaveBeenCalledWith('c3', expect.objectContaining({ name: 'Projekty' }));
    });
  });

  it('removes a calendar after asking again', async () => {
    const { api } = await setup({ calendars: [personal, work] });
    const dialog = open();
    fireEvent.click(within(dialog).getByRole('button', { name: t.calendarDelete }));
    expect(api.removeCalendar).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(api.removeCalendar).toHaveBeenCalledWith('c3');
    });
  });

  it('changes what a person may do, stops sharing and shares with another person', async () => {
    const people = principals();
    const { api } = await setup({ calendars: [personal, work], principals: people });
    const dialog = open();
    fireEvent.change(within(dialog).getAllByLabelText(t.calendarAccess)[0] as HTMLElement, {
      target: { value: 'write' },
    });
    await waitFor(() => {
      expect(api.shareCalendar).toHaveBeenCalledWith('c3', 'p1', CALENDAR_ACCESS.write);
    });
    fireEvent.click(within(dialog).getByRole('button', { name: t.calendarUnshare }));
    await waitFor(() => {
      expect(api.shareCalendar).toHaveBeenLastCalledWith('c3', 'p1', null);
    });
    fireEvent.change(within(dialog).getByLabelText(t.delegateAddress), {
      target: { value: 'ewa@example.com' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: t.calendarShare }));
    await waitFor(() => {
      expect(api.shareCalendar).toHaveBeenLastCalledWith('c3', 'p2', CALENDAR_ACCESS.read);
    });
  });
});

describe('CalendarPage: guests of an event', () => {
  it('suggests people, lists rooms, and compares the busy times of the guests in the assistant', async () => {
    const principals = {
      byEmail: vi.fn((address: string) =>
        Promise.resolve(address === 'nikt@example.com' ? null : { id: 'p1', name: 'Ola', email: address }),
      ),
      resources: vi.fn(() => Promise.resolve([])),
      availability: vi.fn(() => Promise.resolve([])),
    };
    const people = { suggest: vi.fn(() => Promise.resolve([])) };
    await setup({ principals, people });
    fireEvent.click(screen.getByRole('button', { name: t.addEvent }));
    const guests = screen.getByLabelText(t.eventGuests);
    fireEvent.change(guests, { target: { value: 'ola' } });
    await waitFor(() => {
      expect(people.suggest).toHaveBeenCalledWith('ola');
    });
    fireEvent.change(guests, { target: { value: 'ola@example.com' } });
    fireEvent.keyDown(guests, { key: 'Enter' });
    fireEvent.change(guests, { target: { value: 'nikt@example.com' } });
    fireEvent.keyDown(guests, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: t.addRoom }));
    await waitFor(() => {
      expect(principals.resources).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole('tab', { name: t.eventAssistant }));
    await waitFor(() => {
      expect(principals.availability).toHaveBeenCalled();
    });
    expect(principals.byEmail).toHaveBeenCalledWith('nikt@example.com');
  });
});

describe('CalendarPage: import', () => {
  it('reports a file the calendar did not accept', async () => {
    const { controller, onToast } = await setup();
    vi.spyOn(controller, 'importIcs').mockRejectedValue(new Error('refused'));
    const file = Object.assign(new File(['x'], 'a.ics'), { text: () => Promise.resolve('x') });
    fireEvent.change(screen.getByLabelText(t.calendarImport, { selector: 'input' }), {
      target: { files: [file] },
    });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.calendarImportFailed);
    });
  });
});

describe('CalendarPage: invitations', () => {
  it('answers an invitation from the dialog of the event', async () => {
    const { api } = await setup({ events: [meeting, invitation] });
    fireEvent.click(screen.getByRole('button', { name: /Zaproszenie/ }));
    fireEvent.click(screen.getByRole('button', { name: t.rsvp_accepted }));
    await waitFor(() => {
      expect(api.respond).toHaveBeenCalled();
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
