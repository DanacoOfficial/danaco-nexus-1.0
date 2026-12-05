// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/modules.ts
// Responsibility:   Implements modules.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type CalendarEvent,
  type ContactCard,
  type ContactInput,
  contactName,
  type EventInput,
} from '@nexus-mail/jmap-client';

export interface TaskRow {
  id: string;
  title: string;
  done: boolean;
  due: string | null;
  overdue: boolean;
  note: string | undefined;
}

/** A task of the calendar objects as a list row; `now` decides what is overdue. */
export function taskRow(task: CalendarEvent, now: Date): TaskRow {
  const done = task.progress === 'completed';
  const due = task.due ?? null;
  const dueTime = due === null ? Number.NaN : Date.parse(`${due}Z`);
  // Due dates are local wall-clock values; comparing them to the local wall clock of `now` needs no zone.
  const local = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  );
  return {
    id: task.id,
    title: task.title,
    done,
    due,
    overdue: !done && !Number.isNaN(dueTime) && dueTime < local,
    note: task.description,
  };
}

export function newTask(title: string, due: string | null, calendarId: string, timeZone: string): EventInput {
  return {
    calendarIds: { [calendarId]: true },
    '@type': 'Task',
    title: title.trim(),
    progress: 'needs-action',
    ...(due
      ? { due: due.length === 10 ? `${due}T00:00:00` : due.length === 16 ? `${due}:00` : due, timeZone }
      : {}),
  };
}

export function taskCompletion(done: boolean): Partial<EventInput> {
  return { progress: done ? 'completed' : 'needs-action' };
}

export interface ContactForm {
  name: string;
  email: string;
  phone: string;
  organization: string;
  note: string;
}

export function contactForm(card: ContactCard | null): ContactForm {
  return {
    name: card?.name?.full ?? '',
    email: Object.values(card?.emails ?? {})[0]?.address ?? '',
    phone: Object.values(card?.phones ?? {})[0]?.number ?? '',
    organization: Object.values(card?.organizations ?? {})[0]?.name ?? '',
    note: Object.values(card?.notes ?? {})[0]?.note ?? '',
  };
}

/** A card from the form, in the address book; empty fields are left out of the card. */
export function contactInput(form: ContactForm, addressBookId: string): ContactInput {
  const name = form.name.trim();
  const email = form.email.trim();
  const phone = form.phone.trim();
  const organization = form.organization.trim();
  const note = form.note.trim();
  return {
    addressBookIds: { [addressBookId]: true },
    ...(name ? { name: { full: name } } : {}),
    ...(email ? { emails: { e1: { address: email } } } : {}),
    ...(phone ? { phones: { p1: { number: phone } } } : {}),
    ...(organization ? { organizations: { o1: { name: organization } } } : {}),
    ...(note ? { notes: { n1: { note } } } : {}),
  };
}

/** A contact with no name and no address cannot be told apart in a list, so it is not saved. */
export function isContactEmpty(form: ContactForm): boolean {
  return form.name.trim() === '' && form.email.trim() === '';
}

export { contactName };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
