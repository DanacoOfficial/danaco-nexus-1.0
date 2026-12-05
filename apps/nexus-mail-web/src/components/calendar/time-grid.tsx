// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/time-grid.tsx
// Responsibility:   Implements time-grid.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  addMinutesLocal,
  allDayItems,
  DAY_MINUTES,
  type DisplayItem,
  movedStart,
  placeDay,
  snapMinutes,
} from '@nexus-mail/domain';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { clockLabel, dayLabel, minuteLabel } from './format';

const HOUR_HEIGHT = 48;
const SNAP = 15;
const DRAG_THRESHOLD = 4;

export interface TimeGridProps {
  t: Record<MessageKey, string>;
  days: readonly string[];
  items: readonly DisplayItem[];
  today: string;
  /** The current wall-clock time in the zone of the screen, for the line that marks "now". */
  nowLocal: string;
  locale: string;
  colorOf: (item: DisplayItem) => string;
  /** Items the person may not change (read only calendars, calendars from the web). */
  locked: (item: DisplayItem) => boolean;
  onCreate: (day: string, minute: number) => void;
  onOpen: (item: DisplayItem) => void;
  onMove: (item: DisplayItem, startLocal: string) => void;
  onResize: (item: DisplayItem, endLocal: string) => void;
}

interface Drag {
  key: string;
  mode: 'move' | 'resize';
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  active: boolean;
}

/** Day and week view: hours down the side, a column per day, all-day items on top, a line at "now". */
export function TimeGrid(props: TimeGridProps) {
  const { t, days, items, today, nowLocal, locale } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    // The grid opens at the start of the working day. Setting the offset (not `scrollTo`) also works where scrolling
    // by method is not implemented.
    if (scroller.current) scroller.current.scrollTop = 7 * HOUR_HEIGHT;
  }, []);

  function columnAt(clientX: number): number {
    const rects = columns.current.map((column) => column?.getBoundingClientRect());
    const found = rects.findIndex((rect) => rect && clientX >= rect.left && clientX < rect.right);
    return found === -1 ? 0 : found;
  }

  function begin(event: PointerEvent<HTMLElement>, item: DisplayItem, mode: Drag['mode']) {
    if (props.locked(item) || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      key: item.key,
      mode,
      originX: event.clientX,
      originY: event.clientY,
      dx: 0,
      dy: 0,
      active: false,
    });
  }

  function track(event: PointerEvent<HTMLElement>) {
    setDrag((current) => {
      if (!current) return current;
      const dx = event.clientX - current.originX;
      const dy = event.clientY - current.originY;
      return {
        ...current,
        dx,
        dy,
        active: current.active || Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD,
      };
    });
  }

  function finish(event: PointerEvent<HTMLElement>, item: DisplayItem, dayIndex: number) {
    const current = drag;
    setDrag(null);
    if (!current?.active) return;
    suppressClick.current = true;
    const minutes = snapMinutes((current.dy / HOUR_HEIGHT) * 60, SNAP);
    if (current.mode === 'resize') {
      props.onResize(item, addMinutesLocal(item.endLocal, minutes));
      return;
    }
    const target = days[columnAt(event.clientX)] ?? days[dayIndex] ?? item.startLocal.slice(0, 10);
    const start = Number(item.startLocal.slice(11, 13)) * 60 + Number(item.startLocal.slice(14, 16));
    props.onMove(item, movedStart(target, start + minutes));
  }

  function nudge(event: KeyboardEvent<HTMLButtonElement>, item: DisplayItem) {
    if (!event.altKey || props.locked(item)) return;
    const step: Record<string, number | undefined> = {
      ArrowUp: -SNAP,
      ArrowDown: SNAP,
      ArrowLeft: -DAY_MINUTES,
      ArrowRight: DAY_MINUTES,
    };
    const delta = step[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    props.onMove(item, addMinutesLocal(item.startLocal, delta));
  }

  const nowDay = nowLocal.slice(0, 10);
  const nowMinute = Number(nowLocal.slice(11, 13)) * 60 + Number(nowLocal.slice(14, 16));
  const template = { gridTemplateColumns: `3.5rem repeat(${String(days.length)}, minmax(0, 1fr))` };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      role="grid"
      aria-label={t.calendar}
      aria-colcount={days.length}
    >
      <div className="grid border-b border-line" style={template} role="row">
        <div />
        {days.map((day) => (
          <div
            key={day}
            role="columnheader"
            aria-current={day === today ? 'date' : undefined}
            className={`px-2 py-2 text-center ${day === today ? 'font-semibold text-accent' : ''}`}
          >
            {days.length === 1 ? dayLabel(day, locale, 'long') : dayLabel(day, locale, 'short')}
          </div>
        ))}
      </div>
      <div className="grid border-b border-line" style={template} role="row">
        <div className="px-1 py-1 text-right text-xs text-muted">{t.allDay}</div>
        {days.map((day) => (
          <div key={day} role="gridcell" className="flex min-h-7 flex-col gap-0.5 border-l border-line p-0.5">
            {allDayItems(items, day).map((item) => (
              <button
                key={item.key}
                type="button"
                className="truncate rounded px-1.5 py-0.5 text-left text-xs text-white"
                style={{ background: props.colorOf(item) }}
                onClick={() => {
                  props.onOpen(item);
                }}
              >
                {item.occurrence.event.title}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid" style={template} role="row">
          <div className="relative" aria-hidden="true">
            {Array.from({ length: 24 }, (_, hour) => (
              <div
                key={hour}
                className="relative text-right text-xs text-muted"
                style={{ height: HOUR_HEIGHT }}
              >
                {hour > 0 ? (
                  <span className="absolute -top-2 right-1">{minuteLabel(hour * 60, locale)}</span>
                ) : null}
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => (
            <div
              key={day}
              ref={(element) => {
                columns.current[dayIndex] = element;
              }}
              role="gridcell"
              aria-label={dayLabel(day, locale, 'long')}
              className="relative border-l border-line"
              style={{ height: HOUR_HEIGHT * 24 }}
              onClick={(event) => {
                if (event.target !== event.currentTarget) return;
                const rect = event.currentTarget.getBoundingClientRect();
                props.onCreate(day, snapMinutes(((event.clientY - rect.top) / HOUR_HEIGHT) * 60, 30));
              }}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <div
                  key={hour}
                  aria-hidden="true"
                  className="pointer-events-none border-t border-line/60"
                  style={{ height: HOUR_HEIGHT }}
                />
              ))}
              {placeDay(items, day).map((placed) => {
                const dragging = drag?.key === placed.item.key && drag.active;
                const resizing = dragging && drag.mode === 'resize';
                const shiftY = dragging ? (drag.dy / HOUR_HEIGHT) * 60 : 0;
                const top = ((placed.startMinute + (resizing ? 0 : shiftY)) / 60) * HOUR_HEIGHT;
                const height = Math.max(
                  ((placed.endMinute - placed.startMinute + (resizing ? shiftY : 0)) / 60) * HOUR_HEIGHT,
                  14,
                );
                const locked = props.locked(placed.item);
                return (
                  <div
                    key={placed.item.key}
                    className="absolute"
                    style={{
                      top,
                      height,
                      left: `${String((placed.column / placed.columns) * 100)}%`,
                      width: `${String(100 / placed.columns)}%`,
                      transform: dragging && !resizing ? `translateX(${String(drag.dx)}px)` : undefined,
                      zIndex: dragging ? 5 : 1,
                    }}
                  >
                    <button
                      type="button"
                      className={`flex size-full flex-col overflow-hidden rounded border border-canvas px-1.5 py-0.5 text-left text-xs text-white ${locked ? '' : 'cursor-grab'} ${dragging ? 'opacity-80 shadow-lg' : ''}`}
                      style={{ background: props.colorOf(placed.item), touchAction: 'none' }}
                      aria-label={`${placed.item.occurrence.event.title}, ${clockLabel(placed.item.startLocal, locale)}`}
                      onClick={() => {
                        if (suppressClick.current) suppressClick.current = false;
                        else props.onOpen(placed.item);
                      }}
                      onKeyDown={(event) => {
                        nudge(event, placed.item);
                      }}
                      onPointerDown={(event) => {
                        begin(event, placed.item, 'move');
                      }}
                      onPointerMove={track}
                      onPointerUp={(event) => {
                        finish(event, placed.item, dayIndex);
                      }}
                      onPointerCancel={() => {
                        setDrag(null);
                      }}
                    >
                      <span className="truncate font-semibold">
                        {placed.item.occurrence.event.title || t.noSubject}
                      </span>
                      <span className="truncate opacity-90">
                        {clockLabel(placed.item.startLocal, locale)} –{' '}
                        {clockLabel(placed.item.endLocal, locale)}
                      </span>
                    </button>
                    {locked ? null : (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                        style={{ touchAction: 'none' }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          begin(event, placed.item, 'resize');
                        }}
                        onPointerMove={track}
                        onPointerUp={(event) => {
                          finish(event, placed.item, dayIndex);
                        }}
                      />
                    )}
                  </div>
                );
              })}
              {day === nowDay ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-danger"
                  style={{ top: (nowMinute / 60) * HOUR_HEIGHT }}
                >
                  <span className="absolute -top-1.5 -left-1 size-2.5 rounded-full bg-danger" />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
