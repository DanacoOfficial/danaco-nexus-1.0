// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-host.ts
// Responsibility:   Implements assistant-host.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarApi, MailApi } from '@nexus-mail/jmap-client';
import {
  calendarMaterial,
  mailboxMaterial,
  rescheduleEvent,
  saveTask,
  unreadMaterial,
} from './assistant-material.js';
import type { AssistantHost } from './assistant-session.js';

export interface AssistantHostDependencies {
  mail: Pick<MailApi, 'queryIds' | 'emails'>;
  /** The account's calendar; null when it has none. */
  calendar: (() => Promise<CalendarApi>) | null;
  inboxId: string | undefined;
  categories: readonly { id: string; name: string }[];
  timeZone: string;
  categorize: (emailId: string, categoryId: string) => Promise<void>;
  now?: () => Date;
}

/** The ways the assistant reads material and the ways a confirmed proposal changes the account. */
export function createAssistantHost(deps: AssistantHostDependencies): AssistantHost {
  const now = deps.now ?? (() => new Date());
  const { calendar } = deps;
  const noCalendar = () => Promise.reject(new Error('no calendar'));
  const defaultCalendar = async (api: CalendarApi): Promise<string> => {
    const calendars = await api.calendars();
    const target = calendars.find((entry) => entry.isDefault) ?? calendars[0];
    if (!target) throw new Error('no calendar');
    return target.id;
  };
  return {
    searchMailbox: (question) => mailboxMaterial(deps.mail, question),
    unread: () => (deps.inboxId ? unreadMaterial(deps.mail, deps.inboxId) : Promise.resolve([])),
    calendar: calendar ? async () => calendarMaterial(await calendar(), now()) : null,
    categories: deps.categories.map((category) => ({ id: category.id, name: category.name })),
    timeZone: deps.timeZone,
    now,
    addEvent: async (event) => {
      if (!calendar) return noCalendar();
      const api = await calendar();
      await api.save({
        calendarIds: { [await defaultCalendar(api)]: true },
        title: event.title,
        start: event.start.slice(0, 19),
        timeZone: deps.timeZone,
        duration: `PT${String(event.durationMinutes)}M`,
      });
    },
    addTask: async (task) => (calendar ? saveTask(await calendar(), task, deps.timeZone) : noCalendar()),
    reschedule: async (move) => (calendar ? rescheduleEvent(await calendar(), move) : noCalendar()),
    categorize: deps.categorize,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
