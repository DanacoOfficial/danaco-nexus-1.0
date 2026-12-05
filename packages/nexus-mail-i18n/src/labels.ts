// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/labels.ts
// Responsibility:   Implements labels.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Translator } from './translator.js';

/**
 * Label sets of the design-system components, built from one translator so every client words them alike.
 * The objects are plain data and match the label interfaces of `@nexus-mail/design-system` structurally.
 */
export function componentLabels(translator: Translator) {
  const { t } = translator;
  return {
    messageList: {
      list: t('mail.list'),
      noSubject: t('mail.noSubject'),
      unread: t('mail.unread'),
      flagged: t('mail.flagged'),
      attachment: t('mail.attachment'),
      empty: t('mail.emptyTitle'),
    },
    reader: { noSubject: t('mail.noSubject'), to: t('mail.to'), attachments: t('mail.attachments') },
    tasks: {
      list: t('tasks.list'),
      empty: t('tasks.empty'),
      overdue: t('tasks.overdue'),
      highPriority: t('tasks.highPriority'),
    },
    calendar: {
      more: (count: number) => t('calendar.more', { count }),
      allDay: t('calendar.allDay'),
      events: (count: number) => t('calendar.eventCount', { count }),
    },
    contacts: {
      field: t('mail.to'),
      remove: (name: string) => t('contacts.remove', { name }),
      noResults: t('contacts.noResults'),
      resultCount: (count: number) => t('contacts.resultCount', { count }),
      invalid: (value: string) => t('contacts.invalid', { value }),
    },
    assistant: {
      title: t('assistant.name'),
      log: t('assistant.log'),
      composer: t('assistant.composer'),
      placeholder: t('assistant.placeholder'),
      send: t('actions.send'),
      stop: t('assistant.stop'),
      empty: t('assistant.empty'),
      suggestions: t('assistant.suggestions'),
      you: t('assistant.you'),
      assistant: t('assistant.name'),
      retry: t('actions.retry'),
    },
    notifications: { regionLabel: t('notifications.region'), dismissLabel: t('notifications.dismiss') },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
