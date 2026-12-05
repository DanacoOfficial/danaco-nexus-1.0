// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/calendar-grid.tsx
// Responsibility:   Implements calendar-grid.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Pressable, Text, View } from 'react-native';
import { dayKey, monthWeeks, overlapsDay, sameDay, type WeekStart, weekDays } from '../web/calendar-dates.js';
import { type NativeTheme, useStyles } from './theme.js';

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
}

export interface CalendarGridLabels {
  grid: string;
  /** Spoken for a day: how many events it has, for example "2 wydarzenia". */
  events: (count: number) => string;
}

export interface CalendarGridProps {
  date: Date;
  selected: Date;
  today: Date;
  mode?: 'month' | 'week';
  events: readonly CalendarEvent[];
  locale: string;
  weekStartsOn?: WeekStart;
  labels: CalendarGridLabels;
  onSelectDate: (date: Date) => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    grid: {
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.lg,
      backgroundColor: color.surface,
      overflow: 'hidden',
    },
    row: { flexDirection: 'row' },
    weekday: { flex: 1, paddingVertical: space[2], backgroundColor: color.subtle },
    weekdayText: {
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xs,
      fontWeight: fontWeight.semibold,
      textAlign: 'center',
      textTransform: 'uppercase',
    },
    cell: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
      minHeight: theme.control.lg + space[4],
      paddingVertical: space[1],
      borderTopWidth: 1,
      borderTopColor: color.border,
    },
    selected: { backgroundColor: color.selected },
    day: {
      alignItems: 'center',
      justifyContent: 'center',
      width: theme.control.sm,
      height: theme.control.sm,
      borderRadius: radius.full,
    },
    today: { backgroundColor: color.accent },
    dayText: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
    },
    outside: { color: color.textTertiary },
    todayText: { color: color.onAccent },
    dots: { flexDirection: 'row', gap: 2 },
    dot: { width: 6, height: 6, borderRadius: radius.full, backgroundColor: color.accent },
  } as const;
}

/** Month or week grid; a day is a button, events appear as dots and are counted in the spoken label. */
export function CalendarGrid({
  date,
  selected,
  today,
  mode = 'month',
  events,
  locale,
  weekStartsOn = 1,
  labels,
  onSelectDate,
}: CalendarGridProps) {
  const styles = useStyles(createStyles);
  const weeks = mode === 'month' ? monthWeeks(date, weekStartsOn) : [weekDays(date, weekStartsOn)];
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const full = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  return (
    <View accessibilityLabel={labels.grid} style={styles.grid}>
      <View style={styles.row}>
        {(weeks[0] ?? []).map((day) => (
          <View
            key={dayKey(day)}
            style={styles.weekday}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text style={styles.weekdayText}>{weekday.format(day)}</Text>
          </View>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={dayKey(week[0] ?? date)} style={styles.row}>
          {week.map((day) => {
            const count = events.filter((event) => overlapsDay(event, day)).length;
            const isToday = sameDay(day, today);
            const outside = mode === 'month' && day.getMonth() !== date.getMonth();
            return (
              <Pressable
                key={dayKey(day)}
                accessibilityRole="button"
                accessibilityLabel={
                  count > 0 ? `${full.format(day)}, ${labels.events(count)}` : full.format(day)
                }
                accessibilityState={{ selected: sameDay(day, selected) }}
                onPress={() => {
                  onSelectDate(day);
                }}
                style={[styles.cell, sameDay(day, selected) && styles.selected]}
              >
                <View style={[styles.day, isToday && styles.today]}>
                  <Text style={[styles.dayText, outside && styles.outside, isToday && styles.todayText]}>
                    {day.getDate()}
                  </Text>
                </View>
                <View style={styles.dots}>
                  {Array.from({ length: Math.min(count, 3) }, (_, index) => (
                    <View key={index} style={styles.dot} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
