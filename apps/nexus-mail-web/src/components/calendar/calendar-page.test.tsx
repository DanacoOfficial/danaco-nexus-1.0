// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-page.test.tsx
// Responsibility:   Implements calendar-page.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Calendar, CalendarEvent } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
const readOnly: Calendar = {
  id: 'c2',
  name: 'Szefa',
  isSubscribed: true,
  sortOrder: 1,
  isVisible: true,
  myRights: { mayReadItems: true },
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
const bosses: CalendarEvent = {
  id: 'e2',
  uid: 'u2',
  calendarIds: { c2: true },
  title: 'Zebranie szefa',
  start: '2026-10-14T12:00:00',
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
const task: CalendarEvent = {
  id: 't1',
  calendarIds: { c1: true },
  '@type': 'Task',
  title: 'Zadanie ukryte',
  start: '2026-10-14T10:00:00',
};

async function setup(options: { route?: Partial<Route>; feed?: string; sharedVisible?: boolean } = {}) {
  const events = new MemoryBackend<CalendarEvent>([meeting, bosses, daily, task]);
  const api = {
    respond: vi.fn(() => Promise.resolve()),
    createCalendar: vi.fn(() => Promise.resolve('c9')),
    updateCalendar: vi.fn(() => Promise.resolve()),
    removeCalendar: vi.fn(() => Promise.resolve()),
    shareCalendar: vi.fn(() => Promise.resolve()),
    byUid: vi.fn(() => Promise.resolve(null)),
  };
  const controller = new CalendarController({
    api,
    calendars: replicaOf(
      'Calendar',
      new MemoryBackend<Calendar>([personal, { ...readOnly, isVisible: options.sharedVisible ?? true }]),
    ),
    events: replicaOf('CalendarEvent', events),
    readFeed: () =>
      Promise.resolve(
        options.feed ??
          'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:f1\r\nDTSTART:20261014T150000Z\r\nSUMMARY:Święto z sieci\r\nEND:VEVENT\r\nEND:VCALENDAR',
      ),
    readFeedCache: () => Promise.resolve([]),
    writeFeedCache: () => Promise.resolve(),
    hiddenFeeds: { read: () => [], write: () => undefined },
  });
  await controller.start([]);
  const navigate = vi.fn();
  const updateFeeds = vi.fn(() => Promise.resolve());
  const onToast = vi.fn();
  const route: Route = {
    ...DEFAULT_ROUTE,
    module: 'calendar',
    view: 'week',
    date: '2026-10-14',
    ...options.route,
  };
  const props: CalendarPageProps = {
    t,
    locale: 'pl-PL',
    controller,
    people: null,
    principals: null,
    route,
    navigate,
    settings: { calendarFeeds: [], taskLists: [], weekStartsOn: 1, timeZone: '', defaultReminderMinutes: 15 },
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

afterEach(cleanup);

describe('CalendarPage: reading', () => {
  it('shows the week with events of the visible calendars, series expanded, tasks left out', async () => {
    await setup();
    expect(screen.getByRole('button', { name: /Spotkanie zespołu/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Zebranie szefa/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Codziennie/ })).toHaveLength(5);
    expect(screen.queryByText('Zadanie ukryte')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('12 paź – 18 paź');
  });

  it('hides the events of a calendar that is switched off', async () => {
    await setup({ sharedVisible: false });
    expect(screen.getByRole('button', { name: /Spotkanie zespołu/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Zebranie szefa/ })).toBeNull();
  });

  it('moves between periods and views through the route', async () => {
    const { navigate } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.next }));
    expect(navigate).toHaveBeenLastCalledWith(expect.objectContaining({ date: '2026-10-21' }));
    fireEvent.click(screen.getByRole('button', { name: t.previous }));
    expect(navigate).toHaveBeenLastCalledWith(expect.objectContaining({ date: '2026-10-07' }));
    fireEvent.click(screen.getByRole('button', { name: t.today }));
    expect(navigate).toHaveBeenLastCalledWith(expect.objectContaining({ date: null }));
    fireEvent.click(screen.getByRole('button', { name: t.calendarView_month }));
    expect(navigate).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'month' }));
    expect(screen.getByRole('button', { name: t.calendarView_week }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('shows the month and the agenda', async () => {
    await setup({ route: { view: 'month' } });
    expect(screen.getByText('Spotkanie zespołu')).toBeTruthy();
    cleanup();
    await setup({ route: { view: 'agenda' } });
    expect(screen.getByText('Spotkanie zespołu')).toBeTruthy();
    expect(screen.getByText('Zebranie szefa')).toBeTruthy();
  });

  it('shows a single day', async () => {
    await setup({ route: { view: 'day' } });
    expect(screen.getByRole('button', { name: /Spotkanie zespołu/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Codziennie/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Zebranie szefa/ })).not.toBeNull();
  });
});

describe('CalendarPage: changing', () => {
  it('opens an event, and removes it', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getByRole('button', { name: /Spotkanie zespołu/ }));
    expect((screen.getByLabelText(t.eventTitle) as HTMLInputElement).value).toBe('Spotkanie zespołu');
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(controller.snapshot().objects.some((object) => object.id === 'e1')).toBe(false);
    });
  });

  it('opens an event of a calendar one may only read without a way to change it', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: /Zebranie szefa/ }));
    expect(screen.queryByRole('button', { name: t.save })).toBeNull();
    expect(screen.queryByRole('button', { name: t.delete })).toBeNull();
  });

  it('creates an event with the button and saves it', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.addEvent }));
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'Nowe spotkanie' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(controller.snapshot().objects.some((object) => object.title === 'Nowe spotkanie')).toBe(true);
    });
  });

  it('changes one occurrence of a series after asking for the scope', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getAllByRole('button', { name: /Codziennie/ })[1] as HTMLElement);
    fireEvent.change(screen.getByLabelText(t.eventTitle), { target: { value: 'Tylko dziś inaczej' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    fireEvent.click(screen.getAllByRole('button', { name: t.save }).at(-1) as HTMLElement);
    await waitFor(() => {
      const series = controller.snapshot().objects.find((object) => object.id === 'e3');
      expect(Object.values(series?.recurrenceOverrides ?? {})[0]?.title).toBe('Tylko dziś inaczej');
    });
  });

  it('answers with a notice when a change cannot be stored', async () => {
    const { controller, onToast } = await setup();
    vi.spyOn(controller, 'patchObject').mockRejectedValue(new Error('x'));
    const button = screen.getByRole('button', { name: /Spotkanie zespołu/ });
    fireEvent.keyDown(button, { key: 'ArrowDown', altKey: true });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.saveFailed);
    });
  });

  it('moves an event with the keyboard', async () => {
    const { controller } = await setup();
    fireEvent.keyDown(screen.getByRole('button', { name: /Spotkanie zespołu/ }), {
      key: 'ArrowRight',
      altKey: true,
    });
    await waitFor(() => {
      expect(controller.snapshot().objects.find((object) => object.id === 'e1')?.start).toBe(
        '2026-10-15T09:00:00',
      );
    });
  });

  it('moves one occurrence of a series without touching the others', async () => {
    const { controller } = await setup();
    fireEvent.keyDown(screen.getAllByRole('button', { name: /Codziennie/ })[0] as HTMLElement, {
      key: 'ArrowDown',
      altKey: true,
    });
    await waitFor(() => {
      const series = controller.snapshot().objects.find((object) => object.id === 'e3');
      expect(series?.start).toBe('2026-10-12T07:00:00');
      expect(Object.keys(series?.recurrenceOverrides ?? {})).toHaveLength(1);
    });
  });
});

describe('CalendarPage: the lists of calendars', () => {
  it('lists the calendars and changes visibility through the server', async () => {
    const { api } = await setup();
    fireEvent.click(
      within(screen.getByRole('complementary', { name: t.calendars })).getByRole('checkbox', {
        name: /Osobisty/,
      }),
    );
    await waitFor(() => {
      expect(api.updateCalendar).toHaveBeenCalledWith('c1', { isVisible: false });
    });
  });

  it('opens the settings of a calendar and creates one', async () => {
    const { api } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.calendarNew }));
    fireEvent.change(screen.getByLabelText(t.calendarName), { target: { value: 'Projekt' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(api.createCalendar).toHaveBeenCalledWith({
        name: 'Projekt',
        color: 'blue',
        isSubscribed: true,
        isVisible: true,
      });
    });
  });

  it('imports a file and reports how many items came in', async () => {
    const { onToast } = await setup();
    const content =
      'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:i1\r\nDTSTART:20261030T080000Z\r\nSUMMARY:Z pliku\r\nEND:VEVENT\r\nEND:VCALENDAR';
    // jsdom's File has no `text()`, which every browser has; the file gets it here.
    const file = Object.assign(new File([content], 'a.ics'), { text: () => Promise.resolve(content) });
    fireEvent.change(screen.getByLabelText(t.calendarImport, { selector: 'input' }), {
      target: { files: [file] },
    });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.calendarImported.replace('{count}', '1'));
    });
    const broken = { text: () => Promise.reject(new Error('x')), name: 'b.ics' } as unknown as File;
    fireEvent.change(screen.getByLabelText(t.calendarImport, { selector: 'input' }), {
      target: { files: [broken] },
    });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.calendarImportFailed);
    });
  });

  it('exports calendars as a file', async () => {
    await setup();
    const link = { href: '', download: '', click: vi.fn() };
    const create = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'a' ? link : document.createElementNS('http://www.w3.org/1999/xhtml', tag)) as never);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    fireEvent.click(screen.getByRole('button', { name: t.calendarExport }));
    create.mockRestore();
    expect(link.download).toBe('calendar.ics');
    expect(link.click).toHaveBeenCalledOnce();
  });

  it('subscribes to a calendar from the web and remembers it in the settings', async () => {
    const { updateFeeds } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.calendarSubscribe }));
    fireEvent.change(screen.getByLabelText(t.calendarFeedUrl), {
      target: { value: 'https://example.com/a.ics' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: t.calendarSubscribe }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(updateFeeds).toHaveBeenCalledWith([
        expect.objectContaining({ url: 'https://example.com/a.ics', name: 'https://example.com/a.ics' }),
      ]);
    });
  });

  it('opens the booking pages', async () => {
    const { props } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.bookingPages }));
    expect(props.onOpenBooking).toHaveBeenCalledOnce();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
