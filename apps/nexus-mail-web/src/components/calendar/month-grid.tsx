// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/month-grid.tsx
// Responsibility:   Implements month-grid.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { coversDay, type DisplayItem, monthMatrix, withDate } from '@nexus-mail/domain';
import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { clockLabel, dayLabel } from './format';

const MAX_VISIBLE = 3;
const DRAG_TYPE = 'application/x-nexus-occurrence';

export interface MonthGridProps {
  t: Record<MessageKey, string>;
  anchor: string;
  weekStartsOn: 0 | 1;
  items: readonly DisplayItem[];
  today: string;
  locale: string;
  colorOf: (item: DisplayItem) => string;
  locked: (item: DisplayItem) => boolean;
  onCreate: (day: string) => void;
  onOpen: (item: DisplayItem) => void;
  onOpenDay: (day: string) => void;
  onMove: (item: DisplayItem, startLocal: string) => void;
}

/** Month view: a cell per day with the first items and a link to the rest; an item can be dragged to another day. */
export function MonthGrid(props: MonthGridProps) {
  const { t, anchor, items, today, locale } = props;
  const weeks = monthMatrix(anchor, props.weekStartsOn);
  const month = anchor.slice(0, 7);
  const [over, setOver] = useState<string | null>(null);
  const byKey = new Map(items.map((item) => [item.key, item]));

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" role="grid" aria-label={t.calendar}>
      <div className="grid grid-cols-7 border-b border-line" role="row">
        {(weeks[0] ?? []).map((day) => (
          <div key={day} role="columnheader" className="px-2 py-2 text-center text-muted">
            {dayLabel(day, locale, 'weekday')}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="grid min-h-24 flex-1 grid-cols-7" role="row">
          {week.map((day) => {
            const dayItems = items
              .filter((item) => coversDay(item, day))
              .sort(
                (a, b) => Number(b.allDay) - Number(a.allDay) || a.startLocal.localeCompare(b.startLocal),
              );
            const hidden = dayItems.length - MAX_VISIBLE;
            return (
              <div
                key={day}
                role="gridcell"
                aria-label={dayLabel(day, locale, 'long')}
                className={`flex min-w-0 flex-col gap-0.5 border-r border-b border-line p-1 ${day.slice(0, 7) === month ? '' : 'bg-subtle/50 text-muted'} ${over === day ? 'bg-selected' : ''}`}
                onClick={(event) => {
                  if (event.target === event.currentTarget) props.onCreate(day);
                }}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
                  event.preventDefault();
                  setOver(day);
                }}
                onDragLeave={() => {
                  setOver(null);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setOver(null);
                  const item = byKey.get(event.dataTransfer.getData(DRAG_TYPE));
                  if (item) props.onMove(item, withDate(item.startLocal, day));
                }}
              >
                <button
                  type="button"
                  aria-current={day === today ? 'date' : undefined}
                  className={`self-start rounded-full px-1.5 text-sm hover:bg-hover ${day === today ? 'bg-accent font-semibold text-on-accent' : ''}`}
                  onClick={() => {
                    props.onOpenDay(day);
                  }}
                >
                  {dayLabel(day, locale, 'number')}
                </button>
                {dayItems.slice(0, MAX_VISIBLE).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    draggable={!props.locked(item)}
                    className="flex min-w-0 items-center gap-1 rounded px-1 text-left text-xs hover:bg-hover"
                    onDragStart={(event) => {
                      event.dataTransfer.setData(DRAG_TYPE, item.key);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => {
                      props.onOpen(item);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: props.colorOf(item) }}
                    />
                    {item.allDay ? null : (
                      <span className="shrink-0 text-muted">{clockLabel(item.startLocal, locale)}</span>
                    )}
                    <span className="truncate">{item.occurrence.event.title || t.noSubject}</span>
                  </button>
                ))}
                {hidden > 0 ? (
                  <button
                    type="button"
                    className="self-start px-1 text-xs text-accent"
                    onClick={() => {
                      props.onOpenDay(day);
                    }}
                  >
                    {t.moreEvents.replace('{count}', String(hidden))}
                  </button>
                ) : null}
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
