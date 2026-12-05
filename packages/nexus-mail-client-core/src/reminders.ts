// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/reminders.ts
// Responsibility:   Implements reminders.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ClientMessageKey } from './messages.js';

/** Minutes before the start that the reminder menus offer. */
export const REMINDER_CHOICES: readonly number[] = [0, 5, 10, 15, 30, 60, 120, 1_440, 2_880, 10_080];

/** The text of a reminder: "when it starts", or minutes, hours or days before, as the whole units that fit. */
export function reminderText(minutes: number): { key: ClientMessageKey; params?: { count: number } } {
  if (minutes <= 0) return { key: 'reminders.atStart' };
  if (minutes % 1_440 === 0) return { key: 'reminders.daysBefore', params: { count: minutes / 1_440 } };
  if (minutes % 60 === 0) return { key: 'reminders.hoursBefore', params: { count: minutes / 60 } };
  return { key: 'reminders.minutesBefore', params: { count: minutes } };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
