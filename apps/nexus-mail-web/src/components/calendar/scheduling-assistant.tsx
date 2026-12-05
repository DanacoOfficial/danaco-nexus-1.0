// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/scheduling-assistant.tsx
// Responsibility:   Implements scheduling-assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  commonSlots,
  DEFAULT_WORK_HOURS,
  instantToLocal,
  type Period,
  zonedToInstant,
  addDaysLocal,
} from '@nexus-mail/domain';
import type { Participant } from '@nexus-mail/jmap-client';
import { useEffect, useMemo, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { clockLabel, dayLabel } from './format';

const FROM_HOUR = 7;
const TO_HOUR = 20;
const SPAN = (TO_HOUR - FROM_HOUR) * 60;
const SEARCH_DAYS = 14;

export interface SchedulingAssistantProps {
  t: Record<MessageKey, string>;
  locale: string;
  /** Zone in which the times are shown and picked. */
  zone: string;
  day: string;
  minutes: number;
  participants: Record<string, Participant>;
  /** The busy periods of the signed-in person. */
  own: (from: Date, to: Date) => Period[];
  /** The busy periods of a person or room, or null when nothing is known about the address. */
  busyOf: (address: string, from: Date, to: Date) => Promise<Period[] | null>;
  onPick: (startLocal: string) => void;
}

interface Row {
  key: string;
  name: string;
  busy: Period[] | null;
}

/** Shows when the invited are busy and which times suit all of them, within working hours. */
export function SchedulingAssistant({
  t,
  locale,
  zone,
  day,
  minutes,
  participants,
  own,
  busyOf,
  onPick,
}: SchedulingAssistantProps) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const from = useMemo(() => zonedToInstant(`${day}T00:00:00`, zone), [day, zone]);
  const to = useMemo(() => zonedToInstant(addDaysLocal(`${day}T00:00:00`, SEARCH_DAYS), zone), [day, zone]);
  const people = Object.entries(participants).filter(([key]) => key !== 'owner');

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setFailed(false);
    Promise.all(
      people.map(async ([key, participant]): Promise<Row> => {
        const address = participant.calendarAddress.replace(/^mailto:/i, '');
        return { key, name: participant.name ?? address, busy: await busyOf(address, from, to) };
      }),
    ).then(
      (loaded) => {
        if (!cancelled) setRows(loaded);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
    // The invited are compared by address, so a change of answer does not reload the busy periods.
  }, [
    Object.values(participants)
      .map((entry) => entry.calendarAddress)
      .join('|'),
    from,
    to,
    busyOf,
  ]);

  if (failed)
    return (
      <p role="alert" className="text-danger">
        {t.schedulingFailed}
      </p>
    );
  if (!rows)
    return (
      <p role="status" className="text-muted">
        {t.loading}
      </p>
    );

  const mine = own(from, to);
  const known = rows.filter((row): row is Row & { busy: Period[] } => row.busy !== null);
  const slots = commonSlots(
    [mine, ...known.map((row) => row.busy)],
    { from, to, minutes, hours: { ...DEFAULT_WORK_HOURS, timeZone: zone } },
    10,
  );
  const dayStart = zonedToInstant(`${day}T${String(FROM_HOUR).padStart(2, '0')}:00:00`, zone).getTime();
  const bar = (busy: readonly Period[]) =>
    busy
      .filter((period) => period.end > dayStart && period.start < dayStart + SPAN * 60_000)
      .map((period) => {
        const left = Math.max(0, (period.start - dayStart) / 60_000 / SPAN) * 100;
        const right = Math.min(1, (period.end - dayStart) / 60_000 / SPAN) * 100;
        return { left, width: right - left, key: period.start };
      });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">{dayLabel(day, locale, 'long')}</h3>
        <ul className="flex flex-col gap-2">
          {[{ key: 'me', name: t.schedulingYou, busy: mine as Period[] | null }, ...rows].map((row) => (
            <li key={row.key} className="grid grid-cols-[8rem_1fr] items-center gap-3">
              <span className="truncate">{row.name}</span>
              {row.busy ? (
                <span
                  className="relative h-5 rounded bg-subtle"
                  role="img"
                  aria-label={`${row.name}: ${String(bar(row.busy).length)} ${t.schedulingBusyBlocks}`}
                >
                  {bar(row.busy).map((block) => (
                    <span
                      key={block.key}
                      className="absolute inset-y-0 rounded bg-danger/70"
                      style={{ left: `${String(block.left)}%`, width: `${String(block.width)}%` }}
                    />
                  ))}
                </span>
              ) : (
                <span className="text-muted">{t.schedulingUnknown}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">
          {clockLabel(`${day}T${String(FROM_HOUR).padStart(2, '0')}:00:00`, locale)} –{' '}
          {clockLabel(`${day}T${String(TO_HOUR)}:00:00`, locale)}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">{t.schedulingSuggestions}</h3>
        {slots.length === 0 ? (
          <p className="text-muted">{t.schedulingNone}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {slots.map((slot) => {
              const local = instantToLocal(slot, zone);
              return (
                <li key={slot}>
                  <button
                    type="button"
                    className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
                    onClick={() => {
                      onPick(local);
                    }}
                  >
                    {dayLabel(local.slice(0, 10), locale, 'short')}, {clockLabel(local, locale)}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
