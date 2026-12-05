// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/agenda-list.tsx
// Responsibility:   Implements agenda-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { agendaGroups, type DisplayItem } from '@nexus-mail/domain';
import type { MessageKey } from '../../i18n/messages';
import { EmptyState } from '../module-states';
import { clockLabel, dayLabel } from './format';

export interface AgendaListProps {
  t: Record<MessageKey, string>;
  days: readonly string[];
  items: readonly DisplayItem[];
  today: string;
  locale: string;
  colorOf: (item: DisplayItem) => string;
  onOpen: (item: DisplayItem) => void;
}

/** The coming days as a list: a heading per day that has something, each item with its time and place. */
export function AgendaList({ t, days, items, today, locale, colorOf, onOpen }: AgendaListProps) {
  const groups = agendaGroups(items, days);
  if (groups.length === 0) return <EmptyState title={t.noEvents} hint={t.noEventsHint} />;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      {groups.map((group) => (
        <section key={group.date} aria-label={dayLabel(group.date, locale, 'long')}>
          <h3 className={`mb-1 font-semibold ${group.date === today ? 'text-accent' : ''}`}>
            {dayLabel(group.date, locale, 'long')}
          </h3>
          <ul className="flex flex-col">
            {group.items.map((item) => {
              const place = Object.values(item.occurrence.event.locations ?? {})[0]?.name;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    className="flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left hover:bg-hover"
                    onClick={() => {
                      onOpen(item);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2.5 shrink-0 rounded-full"
                      style={{ background: colorOf(item) }}
                    />
                    <span className="w-28 shrink-0 text-muted">
                      {item.allDay
                        ? t.allDay
                        : `${clockLabel(item.startLocal, locale)} – ${clockLabel(item.endLocal, locale)}`}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{item.occurrence.event.title || t.noSubject}</span>
                      {place ? <span className="block truncate text-muted">{place}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
