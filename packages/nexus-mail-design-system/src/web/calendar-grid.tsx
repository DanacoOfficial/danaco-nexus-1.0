// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/calendar-grid.tsx
// Responsibility:   Implements calendar-grid.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type KeyboardEvent, useEffect, useRef } from 'react';
import {
  dayKey,
  monthWeeks,
  moveDate,
  overlapsDay,
  sameDay,
  startOfDay,
  type WeekStart,
  weekDays,
} from './calendar-dates.js';
import { cx } from './internal.js';

export type CalendarEventTone = 'accent' | 'success' | 'warning' | 'danger';

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  tone?: CalendarEventTone;
}

export interface CalendarGridLabels {
  /** Accessible name of the grid, usually the month and year. */
  grid: string;
  /** Text of the overflow line, for example "+2 więcej". */
  more: (count: number) => string;
  allDay: string;
}

export interface CalendarGridProps {
  /** Any day inside the month (month mode) or the week (week mode) that is shown. */
  date: Date;
  selected: Date;
  today: Date;
  mode?: 'month' | 'week';
  events: readonly CalendarEvent[];
  locale: string;
  weekStartsOn?: WeekStart;
  /** Events shown per day in month mode before the overflow line. */
  maxVisible?: number;
  labels: CalendarGridLabels;
  onSelectDate: (date: Date) => void;
  onOpenEvent: (id: string) => void;
  className?: string;
}

/**
 * Month or week grid. One day is in the tab order; the arrow keys move by day and week, Page Up and
 * Page Down by month, Home and End to the edges of the week. Event buttons are separate tab stops.
 */
export function CalendarGrid({
  date,
  selected,
  today,
  mode = 'month',
  events,
  locale,
  weekStartsOn = 1,
  maxVisible = 3,
  labels,
  onSelectDate,
  onOpenEvent,
  className,
}: CalendarGridProps) {
  const grid = useRef<HTMLDivElement>(null);
  const weeks = mode === 'month' ? monthWeeks(date, weekStartsOn) : [weekDays(date, weekStartsOn)];
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const dayLong = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const firstWeek = weeks[0] ?? [];
  const selectedKey = dayKey(selected);
  const visibleKeys = weeks.flat().map(dayKey);
  const anchorKey = visibleKeys.includes(selectedKey) ? selectedKey : dayKey(startOfDay(date));
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-day="${selectedKey}"]`)?.focus();
  }, [selectedKey]);

  const keydown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLElement) || !event.target.hasAttribute('data-day')) return;
    const target = moveDate(event.key, selected, weekStartsOn);
    if (!target) return;
    event.preventDefault();
    moved.current = true;
    onSelectDate(target);
  };

  return (
    <div
      ref={grid}
      className={cx('nm-calendar', `nm-calendar-${mode}`, className)}
      role="grid"
      aria-label={labels.grid}
      onKeyDown={keydown}
    >
      <div className="nm-calendar-row nm-calendar-head" role="row">
        {firstWeek.map((day) => (
          <div
            key={dayKey(day)}
            className="nm-calendar-weekday"
            role="columnheader"
            aria-label={weekdayLong.format(day)}
          >
            {weekdayFormat.format(day)}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={dayKey(week[0] ?? date)} className="nm-calendar-row" role="row">
          {week.map((day) => {
            const key = dayKey(day);
            const dayEvents = events
              .filter((event) => overlapsDay(event, day))
              .sort((a, b) => a.start.getTime() - b.start.getTime());
            const shown = mode === 'week' ? dayEvents : dayEvents.slice(0, maxVisible);
            const hidden = dayEvents.length - shown.length;
            return (
              <div
                key={key}
                className="nm-calendar-cell"
                role="gridcell"
                aria-selected={key === selectedKey}
                data-outside={mode === 'month' && day.getMonth() !== date.getMonth() ? '' : undefined}
                data-today={sameDay(day, today) ? '' : undefined}
              >
                <button
                  type="button"
                  className="nm-calendar-day"
                  data-day={key}
                  tabIndex={key === anchorKey ? 0 : -1}
                  aria-current={sameDay(day, today) ? 'date' : undefined}
                  aria-label={dayLong.format(day)}
                  onClick={() => {
                    onSelectDate(day);
                  }}
                >
                  {day.getDate()}
                </button>
                <ul className="nm-calendar-events">
                  {shown.map((event) => (
                    <li key={event.id}>
                      <button
                        type="button"
                        className={cx('nm-calendar-event', `nm-calendar-event-${event.tone ?? 'accent'}`)}
                        onClick={() => {
                          onOpenEvent(event.id);
                        }}
                      >
                        <span className="nm-calendar-event-time">
                          {event.allDay ? labels.allDay : timeFormat.format(event.start)}
                        </span>
                        <span className="nm-calendar-event-title">{event.title}</span>
                      </button>
                    </li>
                  ))}
                  {hidden > 0 ? <li className="nm-calendar-more">{labels.more(hidden)}</li> : null}
                </ul>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
