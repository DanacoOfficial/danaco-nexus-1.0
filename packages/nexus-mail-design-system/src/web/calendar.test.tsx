// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/calendar.test.tsx
// Responsibility:   Implements calendar.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  addMonths,
  dayKey,
  monthWeeks,
  moveDate,
  overlapsDay,
  sameDay,
  startOfDay,
  startOfWeek,
  weekDays,
} from './calendar-dates.js';
import { CalendarGrid, type CalendarEvent, type CalendarGridProps } from './calendar-grid.js';

afterEach(cleanup);

describe('calendar dates', () => {
  it('adds days and months across boundaries', () => {
    expect(dayKey(addDays(new Date(2026, 9, 31), 1))).toBe('2026-11-01');
    expect(dayKey(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-28');
    expect(dayKey(addMonths(new Date(2028, 0, 31), 1))).toBe('2028-02-29');
    expect(dayKey(addMonths(new Date(2026, 0, 15), -1))).toBe('2025-12-15');
  });

  it('compares and keys days', () => {
    expect(sameDay(new Date(2026, 9, 11, 1), new Date(2026, 9, 11, 23))).toBe(true);
    expect(sameDay(new Date(2026, 9, 11), new Date(2026, 9, 12))).toBe(false);
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(startOfDay(new Date(2026, 9, 11, 15, 30)).getHours()).toBe(0);
  });

  it('finds the start of the week for both conventions', () => {
    const sunday = new Date(2026, 9, 11);
    expect(dayKey(startOfWeek(sunday, 1))).toBe('2026-10-05');
    expect(dayKey(startOfWeek(sunday, 0))).toBe('2026-10-11');
    expect(weekDays(sunday, 1).map((day) => day.getDate())).toEqual([5, 6, 7, 8, 9, 10, 11]);
  });

  it('builds the weeks of a month with padding days', () => {
    const weeks = monthWeeks(new Date(2026, 9, 15), 1);
    expect(weeks).toHaveLength(5);
    expect(dayKey(weeks[0]?.[0] ?? new Date(0))).toBe('2026-09-28');
    expect(dayKey(weeks[4]?.[6] ?? new Date(0))).toBe('2026-11-01');
    expect(monthWeeks(new Date(2027, 1, 1), 1)).toHaveLength(4);
    expect(monthWeeks(new Date(2026, 7, 1), 1)).toHaveLength(6);
  });

  it('assigns multi-day, same-day and zero-length events to days', () => {
    const trip = { start: new Date(2026, 9, 14), end: new Date(2026, 9, 17) };
    expect(overlapsDay(trip, new Date(2026, 9, 14))).toBe(true);
    expect(overlapsDay(trip, new Date(2026, 9, 16, 23))).toBe(true);
    expect(overlapsDay(trip, new Date(2026, 9, 17))).toBe(false);
    expect(overlapsDay(trip, new Date(2026, 9, 13))).toBe(false);
    const instant = { start: new Date(2026, 9, 14, 10), end: new Date(2026, 9, 14, 10) };
    expect(overlapsDay(instant, new Date(2026, 9, 14))).toBe(true);
    expect(overlapsDay(instant, new Date(2026, 9, 15))).toBe(false);
  });

  it('maps keys to moves', () => {
    const from = new Date(2026, 9, 14);
    expect(dayKey(moveDate('ArrowLeft', from, 1) ?? from)).toBe('2026-10-13');
    expect(dayKey(moveDate('ArrowRight', from, 1) ?? from)).toBe('2026-10-15');
    expect(dayKey(moveDate('ArrowUp', from, 1) ?? from)).toBe('2026-10-07');
    expect(dayKey(moveDate('ArrowDown', from, 1) ?? from)).toBe('2026-10-21');
    expect(dayKey(moveDate('PageUp', from, 1) ?? from)).toBe('2026-09-14');
    expect(dayKey(moveDate('PageDown', from, 1) ?? from)).toBe('2026-11-14');
    expect(dayKey(moveDate('Home', from, 1) ?? from)).toBe('2026-10-12');
    expect(dayKey(moveDate('End', from, 1) ?? from)).toBe('2026-10-18');
    expect(moveDate('x', from, 1)).toBeNull();
  });
});

const today = new Date(2026, 9, 11);
const events: CalendarEvent[] = [
  { id: 'e1', title: 'Spotkanie', start: new Date(2026, 9, 12, 9), end: new Date(2026, 9, 12, 10) },
  {
    id: 'e2',
    title: 'Przegląd',
    start: new Date(2026, 9, 12, 13),
    end: new Date(2026, 9, 12, 14),
    tone: 'warning',
  },
  {
    id: 'e3',
    title: 'Lunch',
    start: new Date(2026, 9, 12, 12),
    end: new Date(2026, 9, 12, 13),
    tone: 'success',
  },
  {
    id: 'e4',
    title: 'Płatność',
    start: new Date(2026, 9, 12, 17),
    end: new Date(2026, 9, 12, 18),
    tone: 'danger',
  },
  { id: 'e5', title: 'Urlop', start: new Date(2026, 9, 14), end: new Date(2026, 9, 16), allDay: true },
];
const labels = {
  grid: 'Październik 2026',
  more: (count: number) => `+${count} więcej`,
  allDay: 'Cały dzień',
};

function Harness(props: Partial<CalendarGridProps>) {
  const [selected, setSelected] = useState(today);
  return (
    <CalendarGrid
      date={today}
      today={today}
      events={events}
      locale="pl-PL"
      labels={labels}
      onOpenEvent={() => undefined}
      {...props}
      selected={selected}
      onSelectDate={setSelected}
    />
  );
}

describe('CalendarGrid', () => {
  it('is a labelled grid with weekday headers and a row per week', () => {
    render(<Harness />);
    expect(screen.getByRole('grid', { name: 'Październik 2026' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);
    expect(screen.getAllByRole('row')).toHaveLength(6);
    expect(screen.getAllByRole('gridcell')).toHaveLength(35);
  });

  it('marks today and the selection and keeps one tab stop', () => {
    render(<Harness />);
    const dayButtons = screen.getAllByRole('button').filter((button) => button.hasAttribute('data-day'));
    expect(dayButtons.filter((button) => button.tabIndex === 0)).toHaveLength(1);
    expect(screen.getByRole('button', { name: /11 października 2026/ }).getAttribute('aria-current')).toBe(
      'date',
    );
    expect(document.querySelector('[aria-selected="true"]')).not.toBeNull();
  });

  it('limits visible events per day and says how many are hidden', () => {
    render(<Harness />);
    expect(screen.getByText('+1 więcej')).toBeTruthy();
    expect(screen.queryByText('Płatność')).toBeNull();
    expect(screen.getAllByText('Urlop')).toHaveLength(2);
  });

  it('shows every event in week mode and labels all-day events', () => {
    render(<Harness mode="week" date={new Date(2026, 9, 12)} />);
    expect(screen.getByText('Płatność')).toBeTruthy();
    expect(screen.getAllByText('Cały dzień').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('gridcell')).toHaveLength(7);
  });

  it('opens an event and selects a day on click', () => {
    const onOpenEvent = vi.fn();
    render(<Harness onOpenEvent={onOpenEvent} />);
    fireEvent.click(screen.getByText('Spotkanie'));
    expect(onOpenEvent).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByRole('button', { name: /20 października 2026/ }));
    expect(screen.getByRole('button', { name: /20 października 2026/ }).tabIndex).toBe(0);
  });

  it('moves the selection and focus with the keyboard', () => {
    render(<Harness />);
    const start = screen.getByRole('button', { name: /11 października 2026/ });
    start.focus();
    fireEvent.keyDown(start, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /12 października 2026/ }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /19 października 2026/ }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'x' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /19 października 2026/ }));
  });

  it('ignores keys pressed on events and dims days of other months', () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByText('Spotkanie'), { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /11 października 2026/ }).tabIndex).toBe(0);
    expect(document.querySelectorAll('[data-outside]').length).toBeGreaterThan(0);
  });

  it('keeps a tab stop when the selection is outside the shown range', () => {
    render(
      <CalendarGrid
        date={today}
        selected={new Date(2027, 0, 1)}
        today={today}
        events={[]}
        locale="pl-PL"
        labels={labels}
        onSelectDate={() => undefined}
        onOpenEvent={() => undefined}
        weekStartsOn={0}
      />,
    );
    expect(
      screen
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('data-day') && button.tabIndex === 0),
    ).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
