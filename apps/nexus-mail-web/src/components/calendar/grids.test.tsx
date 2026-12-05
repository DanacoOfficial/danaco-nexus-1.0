// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/grids.test.tsx
// Responsibility:   Implements grids.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { expandEvents, toDisplayItems } from '@nexus-mail/domain';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../i18n/messages';
import { AgendaList } from './agenda-list';
import { MonthGrid } from './month-grid';
import { TimeGrid } from './time-grid';

const t = messages('pl');
const ZONE = 'Europe/Warsaw';

function event(
  id: string,
  start: string,
  duration: string,
  extra: Partial<CalendarEvent> = {},
): CalendarEvent {
  return { id, calendarIds: { c1: true }, title: id, start, timeZone: ZONE, duration, ...extra };
}

function items(events: CalendarEvent[]) {
  return toDisplayItems(
    expandEvents(events, new Date('2026-10-01T00:00:00Z'), new Date('2026-11-30T00:00:00Z'), ZONE),
    ZONE,
  );
}

afterEach(cleanup);

describe('TimeGrid', () => {
  const week = ['2026-10-12', '2026-10-13', '2026-10-14'];
  const base = {
    t,
    days: week,
    today: '2026-10-13',
    nowLocal: '2026-10-13T10:30:00',
    locale: 'pl-PL',
    colorOf: () => '#0078d4',
    locked: () => false,
  };

  function mount(extra: Partial<Parameters<typeof TimeGrid>[0]> = {}) {
    const handlers = { onCreate: vi.fn(), onOpen: vi.fn(), onMove: vi.fn(), onResize: vi.fn() };
    render(
      <TimeGrid
        {...base}
        items={items([
          event('Spotkanie', '2026-10-12T09:00:00', 'PT1H'),
          event('Urlop', '2026-10-12T00:00:00', 'P2D', { showWithoutTime: true, timeZone: null }),
        ])}
        {...handlers}
        {...extra}
      />,
    );
    return handlers;
  }

  it('shows the days, the timed events, the all-day ones and the line of now', () => {
    mount();
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Spotkanie, 09:00/ })).toBeTruthy();
    // A two-day all-day event shows on each of its days (allDayItems).
    expect(screen.getAllByRole('button', { name: 'Urlop' })).toHaveLength(2);
    expect(document.querySelectorAll('.border-danger')).toHaveLength(1);
    expect(screen.getByText(t.allDay)).toBeTruthy();
  });

  it('opens an event on click and creates one on a click in an empty place of a day', () => {
    const { onOpen, onCreate } = mount();
    fireEvent.click(screen.getByRole('button', { name: /Spotkanie/ }));
    expect(onOpen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getAllByRole('button', { name: 'Urlop' })[0]!);
    expect(onOpen).toHaveBeenCalledTimes(2);
    const cell = screen
      .getAllByRole('gridcell')
      .find((entry) => entry.getAttribute('aria-label')?.includes('13'));
    fireEvent.click(cell as HTMLElement, { clientY: 96 });
    expect(onCreate).toHaveBeenCalledWith('2026-10-13', 120);
    fireEvent.click(screen.getByRole('button', { name: /Spotkanie/ }).parentElement as HTMLElement);
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('moves an event with Alt and the arrow keys, by a quarter of an hour or a day', () => {
    const { onMove } = mount();
    const button = screen.getByRole('button', { name: /Spotkanie/ });
    fireEvent.keyDown(button, { key: 'ArrowDown', altKey: true });
    expect(onMove.mock.calls[0]?.[1]).toBe('2026-10-12T09:15:00');
    fireEvent.keyDown(button, { key: 'ArrowRight', altKey: true });
    expect(onMove.mock.calls[1]?.[1]).toBe('2026-10-13T09:00:00');
    fireEvent.keyDown(button, { key: 'ArrowUp' });
    fireEvent.keyDown(button, { key: 'Home', altKey: true });
    expect(onMove).toHaveBeenCalledTimes(2);
  });

  it('does not move a locked event', () => {
    const { onMove } = mount({ locked: () => true });
    fireEvent.keyDown(screen.getByRole('button', { name: /Spotkanie/ }), { key: 'ArrowDown', altKey: true });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('drags an event to a new time and resizes it, and does not open it after a drag', () => {
    const { onMove, onResize, onOpen } = mount();
    const button = screen.getByRole('button', { name: /Spotkanie/ });
    button.setPointerCapture = vi.fn();
    fireEvent.pointerDown(button, { clientX: 10, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerMove(button, { clientX: 10, clientY: 148 });
    fireEvent.pointerUp(button, { clientX: 10, clientY: 148 });
    expect(onMove).toHaveBeenCalledWith(expect.anything(), '2026-10-12T10:00:00');
    fireEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
    const handle = button.parentElement?.querySelector('span[aria-hidden="true"]') as HTMLElement;
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 200, button: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 10, clientY: 248 });
    fireEvent.pointerUp(handle, { clientX: 10, clientY: 248 });
    expect(onResize).toHaveBeenCalledWith(expect.anything(), '2026-10-12T11:00:00');
  });

  it('treats a small movement as a click and ignores other buttons', () => {
    const { onMove, onOpen } = mount();
    const button = screen.getByRole('button', { name: /Spotkanie/ });
    button.setPointerCapture = vi.fn();
    fireEvent.pointerDown(button, { clientX: 10, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerUp(button, { clientX: 11, clientY: 101 });
    fireEvent.click(button);
    expect(onMove).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledOnce();
    fireEvent.pointerDown(button, { clientX: 10, clientY: 100, button: 2, pointerId: 1 });
    fireEvent.pointerMove(button, { clientX: 10, clientY: 300 });
    fireEvent.pointerUp(button, { clientX: 10, clientY: 300 });
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.pointerCancel(button);
  });

  it('writes a single day with its full name', () => {
    render(
      <TimeGrid
        {...base}
        days={['2026-10-13']}
        items={[]}
        onCreate={vi.fn()}
        onOpen={vi.fn()}
        onMove={vi.fn()}
        onResize={vi.fn()}
      />,
    );
    expect(screen.getByRole('columnheader').textContent).toContain('wtorek');
  });
});

describe('MonthGrid', () => {
  const many = items([
    event('a', '2026-10-14T08:00:00', 'PT1H'),
    event('b', '2026-10-14T09:00:00', 'PT1H'),
    event('c', '2026-10-14T10:00:00', 'PT1H'),
    event('d', '2026-10-14T11:00:00', 'PT1H'),
    event('Urlop', '2026-10-14T00:00:00', 'P1D', { showWithoutTime: true, timeZone: null }),
  ]);

  function mount() {
    const handlers = { onCreate: vi.fn(), onOpen: vi.fn(), onOpenDay: vi.fn(), onMove: vi.fn() };
    render(
      <MonthGrid
        t={t}
        anchor="2026-10-14"
        weekStartsOn={1}
        items={many}
        today="2026-10-14"
        locale="pl-PL"
        colorOf={() => '#0078d4'}
        locked={() => false}
        {...handlers}
      />,
    );
    return handlers;
  }

  it('shows the first events of a day and the number of the rest', () => {
    const { onOpenDay, onOpen } = mount();
    expect(screen.getByText('jeszcze 2')).toBeTruthy();
    expect(screen.queryByText('d')).toBeNull();
    fireEvent.click(screen.getByText('jeszcze 2'));
    expect(onOpenDay).toHaveBeenCalledWith('2026-10-14');
    fireEvent.click(screen.getByText('Urlop'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('marks today and creates an event on a click in an empty part of a cell', () => {
    const { onCreate, onOpenDay } = mount();
    const today = document.querySelector('[aria-current="date"]') as HTMLElement;
    expect(today.textContent).toBe('14');
    const cell = screen
      .getAllByRole('gridcell')
      .find((entry) => entry.getAttribute('aria-label')?.includes('20 października'));
    fireEvent.click(cell as HTMLElement);
    expect(onCreate).toHaveBeenCalledWith('2026-10-20');
    fireEvent.click(screen.getByRole('button', { name: '21' }));
    expect(onOpenDay).toHaveBeenCalledWith('2026-10-21');
  });

  it('drops an event on another day keeping its time', () => {
    const { onMove } = mount();
    const store = new Map<string, string>();
    const dataTransfer = {
      types: ['application/x-nexus-occurrence'],
      setData: (type: string, value: string) => void store.set(type, value),
      getData: (type: string) => store.get(type) ?? '',
      effectAllowed: '',
    };
    fireEvent.dragStart(screen.getByText('a'), { dataTransfer });
    const cell = screen
      .getAllByRole('gridcell')
      .find((entry) => entry.getAttribute('aria-label')?.includes('21 października'));
    fireEvent.dragOver(cell as HTMLElement, { dataTransfer });
    fireEvent.drop(cell as HTMLElement, { dataTransfer });
    expect(onMove).toHaveBeenCalledWith(expect.anything(), '2026-10-21T08:00:00');
    fireEvent.dragLeave(cell as HTMLElement);
    fireEvent.dragOver(cell as HTMLElement, { dataTransfer: { types: ['text/plain'] } });
  });
});

describe('AgendaList', () => {
  it('groups by day, all-day first, with place and time', () => {
    const list = items([
      event('Późno', '2026-10-12T15:00:00', 'PT1H', { locations: { l: { name: 'Sala B' } } }),
      event('Rano', '2026-10-12T08:00:00', 'PT30M'),
      event('Święto', '2026-10-12T00:00:00', 'P1D', { showWithoutTime: true, timeZone: null }),
    ]);
    const onOpen = vi.fn();
    render(
      <AgendaList
        t={t}
        days={['2026-10-12', '2026-10-13']}
        items={list}
        today="2026-10-12"
        locale="pl-PL"
        colorOf={() => '#000'}
        onOpen={onOpen}
      />,
    );
    const titles = screen.getAllByRole('button').map((button) => button.textContent);
    expect(titles[0]).toContain('Święto');
    expect(titles[1]).toContain('Rano');
    expect(titles[2]).toContain('Późno');
    expect(screen.getByText('Sala B')).toBeTruthy();
    fireEvent.click(screen.getByText('Rano'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('says there is nothing when no day has events', () => {
    render(
      <AgendaList
        t={t}
        days={['2026-10-12']}
        items={[]}
        today="2026-10-12"
        locale="pl-PL"
        colorOf={() => '#000'}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByText(t.noEvents)).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
