// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/ics.ts
// Responsibility:   Implements ics.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventAlert, EventInput, Participant } from '@nexus-mail/jmap-client';
import { addMinutesLocal, diffMinutes, durationMinutes, formatDuration } from './local.js';
import { omit } from './omit.js';
import { formatRrule, parseRrule } from './rrule.js';
import { convertLocal, isValidTimeZone, zonedToInstant } from './zone.js';

/** One calendar object read from iCalendar: an event or a task, with its exceptions folded in. */
export interface ParsedObject {
  kind: 'event' | 'task';
  event: Omit<EventInput, 'calendarIds'>;
}

export interface IcsDocument {
  method: string | null;
  name: string | null;
  objects: ParsedObject[];
}

interface Property {
  name: string;
  params: Record<string, string>;
  value: string;
}

interface Component {
  name: string;
  properties: Property[];
  children: Component[];
}

const WINDOWS_ZONES: Record<string, string> = {
  'W. Europe Standard Time': 'Europe/Berlin',
  'Central Europe Standard Time': 'Europe/Budapest',
  'Central European Standard Time': 'Europe/Warsaw',
  'Romance Standard Time': 'Europe/Paris',
  'GMT Standard Time': 'Europe/London',
  'FLE Standard Time': 'Europe/Kyiv',
  'E. Europe Standard Time': 'Europe/Chisinau',
  'Russian Standard Time': 'Europe/Moscow',
  'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles',
  'India Standard Time': 'Asia/Kolkata',
  'China Standard Time': 'Asia/Shanghai',
  'Tokyo Standard Time': 'Asia/Tokyo',
  'AUS Eastern Standard Time': 'Australia/Sydney',
  UTC: 'UTC',
};

const PARTSTAT: Record<string, NonNullable<Participant['participationStatus']>> = {
  'NEEDS-ACTION': 'needs-action',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  TENTATIVE: 'tentative',
  DELEGATED: 'delegated',
};

const PROGRESS: Record<string, NonNullable<CalendarEvent['progress']>> = {
  'NEEDS-ACTION': 'needs-action',
  'IN-PROCESS': 'in-process',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const PRIVACY: Record<string, NonNullable<CalendarEvent['privacy']>> = {
  PUBLIC: 'public',
  PRIVATE: 'private',
  CONFIDENTIAL: 'secret',
};

function unfold(text: string): string[] {
  return text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_, character: string) =>
    character.toLowerCase() === 'n' ? '\n' : character,
  );
}

function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function parseLine(line: string): Property | null {
  let quoted = false;
  let split = -1;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') quoted = !quoted;
    else if (character === ':' && !quoted) {
      split = index;
      break;
    }
  }
  if (split < 1) return null;
  const head = line.slice(0, split);
  const segments: string[] = [];
  let current = '';
  quoted = false;
  for (const character of head) {
    if (character === '"') quoted = !quoted;
    if (character === ';' && !quoted) {
      segments.push(current);
      current = '';
    } else current += character;
  }
  segments.push(current);
  const [name = '', ...parameters] = segments;
  const params: Record<string, string> = {};
  for (const parameter of parameters) {
    const equals = parameter.indexOf('=');
    if (equals > 0)
      params[parameter.slice(0, equals).toUpperCase()] = parameter.slice(equals + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(split + 1) };
}

function parseComponents(text: string): Component[] {
  const roots: Component[] = [];
  const stack: Component[] = [];
  for (const line of unfold(text)) {
    const property = parseLine(line);
    if (!property) continue;
    if (property.name === 'BEGIN') {
      const component: Component = { name: property.value.toUpperCase(), properties: [], children: [] };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(component);
      else roots.push(component);
      stack.push(component);
    } else if (property.name === 'END') stack.pop();
    else stack[stack.length - 1]?.properties.push(property);
  }
  return roots;
}

const first = (component: Component, name: string) =>
  component.properties.find((entry) => entry.name === name);
const all = (component: Component, name: string) =>
  component.properties.filter((entry) => entry.name === name);

function zoneOf(params: Record<string, string>, fallback: string): string | null {
  const name = params['TZID'];
  if (!name) return null;
  if (isValidTimeZone(name)) return name;
  return WINDOWS_ZONES[name] ?? fallback;
}

interface When {
  local: string;
  zone: string | null;
  allDay: boolean;
}

function parseWhen(property: Property, fallbackZone: string): When | null {
  const value = property.value.trim();
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (date)
    return { local: `${date[1] ?? ''}-${date[2] ?? ''}-${date[3] ?? ''}T00:00:00`, zone: null, allDay: true };
  const time = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value);
  if (!time) return null;
  const local = `${time[1] ?? ''}-${time[2] ?? ''}-${time[3] ?? ''}T${time[4] ?? ''}:${time[5] ?? ''}:${time[6] ?? ''}`;
  if (time[7]) return { local, zone: 'UTC', allDay: false };
  return { local, zone: zoneOf(property.params, fallbackZone), allDay: false };
}

function minutesBetween(from: When, to: When, fallbackZone: string): number {
  if (from.allDay) return Math.max(1_440, diffMinutes(to.local, from.local));
  const start = zonedToInstant(from.local, from.zone, fallbackZone).getTime();
  const end = zonedToInstant(to.local, to.zone ?? from.zone, fallbackZone).getTime();
  return Math.round((end - start) / 60_000);
}

function parseTrigger(alarm: Component): EventAlert | null {
  const trigger = first(alarm, 'TRIGGER');
  if (!trigger) return null;
  const action = first(alarm, 'ACTION')?.value.toLowerCase() === 'email' ? 'email' : 'display';
  if (trigger.params['VALUE'] === 'DATE-TIME') {
    const when = parseWhen({ ...trigger, params: {} }, 'UTC');
    return when ? { trigger: { '@type': 'AbsoluteTrigger', when: `${when.local}Z` }, action } : null;
  }
  const minutes = durationMinutes(trigger.value);
  const relativeTo = trigger.params['RELATED'] === 'END' ? 'end' : 'start';
  return { trigger: { '@type': 'OffsetTrigger', offset: formatDuration(minutes), relativeTo }, action };
}

function mailtoAddress(value: string): string {
  return /^mailto:/i.test(value) ? `mailto:${value.slice(7)}` : value;
}

function parseParticipants(component: Component, event: Omit<EventInput, 'calendarIds'>): void {
  const participants: Record<string, Participant> = {};
  const organizer = first(component, 'ORGANIZER');
  if (organizer) {
    const address = mailtoAddress(organizer.value);
    event.organizerCalendarAddress = address;
    participants['o'] = {
      '@type': 'Participant',
      calendarAddress: address,
      ...(organizer.params['CN'] ? { name: organizer.params['CN'] } : {}),
      roles: { owner: true, attendee: true },
      participationStatus: 'accepted',
    };
  }
  let index = 0;
  for (const attendee of all(component, 'ATTENDEE')) {
    const address = mailtoAddress(attendee.value);
    if (participants['o']?.calendarAddress.toLowerCase() === address.toLowerCase()) continue;
    index += 1;
    const role = attendee.params['ROLE'];
    const kind = attendee.params['CUTYPE'];
    participants[`p${String(index)}`] = {
      '@type': 'Participant',
      calendarAddress: address,
      ...(attendee.params['CN'] ? { name: attendee.params['CN'] } : {}),
      ...(kind === 'ROOM' || kind === 'RESOURCE' ? { kind: kind === 'ROOM' ? 'location' : 'resource' } : {}),
      roles: {
        attendee: true,
        ...(role === 'CHAIR' ? { chair: true } : {}),
        ...(role === 'OPT-PARTICIPANT' ? { optional: true } : {}),
      },
      participationStatus:
        PARTSTAT[(attendee.params['PARTSTAT'] ?? 'NEEDS-ACTION').toUpperCase()] ?? 'needs-action',
      expectReply: attendee.params['RSVP'] === 'TRUE',
    };
  }
  if (Object.keys(participants).length > 0) event.participants = participants;
}

function parseCommon(component: Component, fallbackZone: string): Omit<EventInput, 'calendarIds'> {
  const event: Omit<EventInput, 'calendarIds'> = {
    title: unescapeText(first(component, 'SUMMARY')?.value ?? ''),
  };
  const uid = first(component, 'UID')?.value;
  if (uid) event.uid = uid;
  const description = first(component, 'DESCRIPTION')?.value;
  if (description) event.description = unescapeText(description);
  const location = first(component, 'LOCATION')?.value;
  if (location) event.locations = { l1: { '@type': 'Location', name: unescapeText(location) } };
  const link = first(component, 'URL')?.value ?? first(component, 'X-GOOGLE-CONFERENCE')?.value;
  if (link) event.virtualLocations = { v1: { '@type': 'VirtualLocation', uri: link } };
  const priority = Number(first(component, 'PRIORITY')?.value);
  if (Number.isInteger(priority) && priority > 0) event.priority = priority;
  const privacy = PRIVACY[(first(component, 'CLASS')?.value ?? '').toUpperCase()];
  if (privacy && privacy !== 'public') event.privacy = privacy;
  if (first(component, 'TRANSP')?.value.toUpperCase() === 'TRANSPARENT') event.freeBusyStatus = 'free';
  const status = first(component, 'STATUS')?.value.toUpperCase();
  if (status === 'CANCELLED' && component.name === 'VEVENT') event.status = 'cancelled';
  if (status === 'TENTATIVE') event.status = 'tentative';
  const sequence = Number(first(component, 'SEQUENCE')?.value);
  if (Number.isInteger(sequence) && sequence > 0) event.sequence = sequence;
  const categories = all(component, 'CATEGORIES')
    .flatMap((entry) => entry.value.split(','))
    .map((entry) => unescapeText(entry.trim()))
    .filter(Boolean);
  if (categories.length > 0)
    event.categories = Object.fromEntries(categories.map((entry) => [entry, true as const]));
  const alerts: Record<string, EventAlert> = {};
  component.children
    .filter((child) => child.name === 'VALARM')
    .forEach((alarm, index) => {
      const alert = parseTrigger(alarm);
      if (alert) alerts[`a${String(index + 1)}`] = alert;
    });
  if (Object.keys(alerts).length > 0) event.alerts = alerts;
  parseParticipants(component, event);
  const start = first(component, 'DTSTART');
  const when = start ? parseWhen(start, fallbackZone) : null;
  if (when) {
    event.start = when.local;
    event.timeZone = when.zone;
    if (when.allDay) event.showWithoutTime = true;
  }
  return event;
}

function applyEnd(component: Component, event: Omit<EventInput, 'calendarIds'>, fallbackZone: string): void {
  const startProperty = first(component, 'DTSTART');
  const from = startProperty ? parseWhen(startProperty, fallbackZone) : null;
  const duration = first(component, 'DURATION')?.value;
  if (duration) {
    event.duration = duration.startsWith('-') ? 'PT0M' : formatDuration(durationMinutes(duration));
    return;
  }
  const endProperty = first(component, component.name === 'VTODO' ? 'DUE' : 'DTEND');
  const to = endProperty ? parseWhen(endProperty, fallbackZone) : null;
  if (from && to) event.duration = formatDuration(Math.max(0, minutesBetween(from, to, fallbackZone)));
  else if (from?.allDay) event.duration = 'P1D';
}

function parseEvent(component: Component, fallbackZone: string): Omit<EventInput, 'calendarIds'> {
  const event = parseCommon(component, fallbackZone);
  event['@type'] = 'Event';
  applyEnd(component, event, fallbackZone);
  return event;
}

function parseTask(component: Component, fallbackZone: string): Omit<EventInput, 'calendarIds'> {
  const event = parseCommon(component, fallbackZone);
  event['@type'] = 'Task';
  const due = first(component, 'DUE');
  const when = due ? parseWhen(due, fallbackZone) : null;
  if (when) {
    event.due = when.local;
    event.timeZone = when.zone ?? event.timeZone ?? null;
  }
  const progress = PROGRESS[(first(component, 'STATUS')?.value ?? 'NEEDS-ACTION').toUpperCase()];
  event.progress = progress ?? 'needs-action';
  const percent = Number(first(component, 'PERCENT-COMPLETE')?.value);
  if (Number.isInteger(percent)) event.percentComplete = percent;
  const parent = all(component, 'RELATED-TO').find(
    (entry) => (entry.params['RELTYPE'] ?? 'PARENT') === 'PARENT',
  );
  if (parent) event.relatedTo = { [parent.value]: { '@type': 'Relation', relation: { parent: true } } };
  return event;
}

function excludedStarts(
  component: Component,
  zone: string | null | undefined,
  fallbackZone: string,
): string[] {
  return all(component, 'EXDATE').flatMap((entry) =>
    entry.value
      .split(',')
      .map((value) => parseWhen({ ...entry, value }, fallbackZone))
      .flatMap((when) => {
        if (!when) return [];
        const target = zone ?? fallbackZone;
        return [
          when.zone && when.zone !== (zone ?? when.zone)
            ? convertLocal(when.local, when.zone, target)
            : when.local,
        ];
      }),
  );
}

/**
 * Reads an iCalendar document. A series and the components that change its occurrences become one
 * object with `recurrenceOverrides`. Times with a zone the app does not know are read in `fallbackZone`.
 */
export function parseIcs(text: string, fallbackZone = 'UTC'): IcsDocument {
  const calendar = parseComponents(text).find((component) => component.name === 'VCALENDAR');
  if (!calendar) return { method: null, name: null, objects: [] };
  const masters = new Map<string, ParsedObject>();
  const exceptions: { uid: string; component: Component }[] = [];
  const objects: ParsedObject[] = [];
  for (const child of calendar.children) {
    if (child.name !== 'VEVENT' && child.name !== 'VTODO') continue;
    const uid = first(child, 'UID')?.value ?? '';
    if (first(child, 'RECURRENCE-ID')) {
      exceptions.push({ uid, component: child });
      continue;
    }
    const event = child.name === 'VEVENT' ? parseEvent(child, fallbackZone) : parseTask(child, fallbackZone);
    const rrule = first(child, 'RRULE');
    const rule = rrule ? parseRrule(rrule.value) : null;
    if (rule) {
      event.recurrenceRule = rule;
      const excluded = excludedStarts(child, event.timeZone, fallbackZone);
      if (excluded.length > 0)
        event.recurrenceOverrides = Object.fromEntries(excluded.map((key) => [key, { excluded: true }]));
    }
    const object: ParsedObject = { kind: child.name === 'VEVENT' ? 'event' : 'task', event };
    objects.push(object);
    if (uid) masters.set(uid, object);
  }
  for (const { uid, component } of exceptions) {
    const master = masters.get(uid);
    const idProperty = first(component, 'RECURRENCE-ID');
    if (!master || !idProperty) continue;
    const id = parseWhen(idProperty, fallbackZone);
    if (!id) continue;
    const zone = master.event.timeZone;
    const key =
      id.zone && id.zone !== (zone ?? id.zone)
        ? convertLocal(id.local, id.zone, zone ?? fallbackZone)
        : id.local;
    const patched =
      component.name === 'VEVENT' ? parseEvent(component, fallbackZone) : parseTask(component, fallbackZone);
    const overrides = (master.event.recurrenceOverrides ??= {});
    overrides[key] = omit(patched, 'uid');
  }
  return {
    method: first(calendar, 'METHOD')?.value.toUpperCase() ?? null,
    name: first(calendar, 'X-WR-CALNAME')?.value ?? null,
    objects,
  };
}

function fold(line: string): string {
  const encoder = new TextEncoder();
  const pieces: string[] = [];
  let current = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(current);
      current = '';
      bytes = 0;
    }
    current += character;
    bytes += size;
  }
  pieces.push(current);
  return pieces.join('\r\n ');
}

function compact(local: string): string {
  return local.replace(/[-:]/g, '');
}

function utcStamp(date: Date): string {
  return `${compact(date.toISOString().slice(0, 19))}Z`;
}

function dateProperty(name: string, local: string, zone: string | null | undefined, allDay: boolean): string {
  if (allDay) return `${name};VALUE=DATE:${compact(local.slice(0, 10))}`;
  if (zone === 'UTC') return `${name}:${compact(local)}Z`;
  return zone ? `${name};TZID=${zone}:${compact(local)}` : `${name}:${compact(local)}`;
}

function participantLines(event: CalendarEvent): string[] {
  const lines: string[] = [];
  const organizer = event.organizerCalendarAddress;
  if (organizer) {
    const owner = Object.values(event.participants ?? {}).find(
      (entry) => entry.calendarAddress === organizer,
    );
    lines.push(`ORGANIZER${owner?.name ? `;CN=${JSON.stringify(owner.name)}` : ''}:${organizer}`);
  }
  for (const participant of Object.values(event.participants ?? {})) {
    if (participant.calendarAddress === organizer) continue;
    const kind =
      participant.kind === 'location' ? 'ROOM' : participant.kind === 'resource' ? 'RESOURCE' : 'INDIVIDUAL';
    const role = participant.roles?.['chair']
      ? 'CHAIR'
      : participant.roles?.['optional']
        ? 'OPT-PARTICIPANT'
        : 'REQ-PARTICIPANT';
    const status = (participant.participationStatus ?? 'needs-action').toUpperCase();
    const comment = participant.participationComment;
    lines.push(
      `ATTENDEE;CUTYPE=${kind};ROLE=${role};PARTSTAT=${status};RSVP=${participant.expectReply === false ? 'FALSE' : 'TRUE'}${participant.name ? `;CN=${JSON.stringify(participant.name)}` : ''}:${participant.calendarAddress}`,
    );
    if (comment) lines.push(`COMMENT:${escapeText(comment)}`);
  }
  return lines;
}

function alarmLines(event: CalendarEvent): string[] {
  return Object.values(event.alerts ?? {}).flatMap((alert) => {
    const trigger =
      'offset' in alert.trigger
        ? `TRIGGER${alert.trigger.relativeTo === 'end' ? ';RELATED=END' : ''}:${alert.trigger.offset}`
        : `TRIGGER;VALUE=DATE-TIME:${compact(alert.trigger.when.replace(/Z$/, ''))}Z`;
    return [
      'BEGIN:VALARM',
      `ACTION:${(alert.action ?? 'display').toUpperCase()}`,
      'DESCRIPTION:Reminder',
      trigger,
      'END:VALARM',
    ];
  });
}

interface Fields {
  uid: string;
  event: CalendarEvent | (Partial<EventInput> & Pick<CalendarEvent, 'title'>);
  master: CalendarEvent;
  recurrenceId?: string;
  stamp: Date;
}

function componentLines({ uid, event, master, recurrenceId, stamp }: Fields): string[] {
  const merged: CalendarEvent = { ...master, ...event };
  const task = merged['@type'] === 'Task';
  const name = task ? 'VTODO' : 'VEVENT';
  const allDay = merged.showWithoutTime === true;
  const lines = [`BEGIN:${name}`, `UID:${uid}`, `DTSTAMP:${utcStamp(stamp)}`];
  if (recurrenceId) lines.push(dateProperty('RECURRENCE-ID', recurrenceId, master.timeZone, allDay));
  lines.push(`SUMMARY:${escapeText(merged.title)}`);
  if (merged.start) {
    lines.push(dateProperty('DTSTART', merged.start, merged.timeZone, allDay));
    const minutes = durationMinutes(merged.duration);
    if (!task && minutes > 0) {
      const end = addMinutesLocal(merged.start, minutes);
      lines.push(dateProperty('DTEND', end, merged.timeZone, allDay));
    }
  }
  if (task && merged.due) lines.push(dateProperty('DUE', merged.due, merged.timeZone, false));
  if (merged.description) lines.push(`DESCRIPTION:${escapeText(merged.description)}`);
  const place = Object.values(merged.locations ?? {})[0]?.name;
  if (place) lines.push(`LOCATION:${escapeText(place)}`);
  const link = Object.values(merged.virtualLocations ?? {})[0]?.uri;
  if (link) lines.push(`URL:${link}`);
  if (!recurrenceId && master.recurrenceRule) lines.push(`RRULE:${formatRrule(master.recurrenceRule)}`);
  if (!recurrenceId)
    for (const [key, override] of Object.entries(master.recurrenceOverrides ?? {}))
      if (override.excluded) lines.push(dateProperty('EXDATE', key, master.timeZone, allDay));
  if (merged.priority) lines.push(`PRIORITY:${String(merged.priority)}`);
  if (merged.freeBusyStatus === 'free') lines.push('TRANSP:TRANSPARENT');
  if (merged.privacy === 'private') lines.push('CLASS:PRIVATE');
  if (merged.privacy === 'secret') lines.push('CLASS:CONFIDENTIAL');
  if (merged.status) lines.push(`STATUS:${merged.status.toUpperCase()}`);
  if (task && merged.progress)
    lines.push(`STATUS:${merged.progress === 'failed' ? 'CANCELLED' : merged.progress.toUpperCase()}`);
  if (task && merged.percentComplete !== undefined)
    lines.push(`PERCENT-COMPLETE:${String(merged.percentComplete)}`);
  for (const [parent, relation] of Object.entries(merged.relatedTo ?? {}))
    if (relation.relation['parent']) lines.push(`RELATED-TO;RELTYPE=PARENT:${parent}`);
  const categories = Object.keys(merged.categories ?? {});
  if (categories.length > 0) lines.push(`CATEGORIES:${categories.map(escapeText).join(',')}`);
  lines.push(
    `SEQUENCE:${String(merged.sequence ?? 0)}`,
    ...participantLines(merged),
    ...alarmLines(merged),
    `END:${name}`,
  );
  return lines;
}

export interface SerializeOptions {
  method?: string;
  name?: string;
  productId?: string;
  now?: Date;
}

/** An iCalendar document with one component per event or task and one more per changed occurrence. */
export function serializeIcs(events: readonly CalendarEvent[], options: SerializeOptions = {}): string {
  const stamp = options.now ?? new Date();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${options.productId ?? '-//Danaco//Nexus Mail//PL'}`,
    'CALSCALE:GREGORIAN',
  ];
  if (options.method) lines.push(`METHOD:${options.method}`);
  if (options.name) lines.push(`X-WR-CALNAME:${escapeText(options.name)}`);
  for (const event of events) {
    const uid = event.uid ?? `${event.id}@nexus-mail`;
    lines.push(...componentLines({ uid, event, master: event, stamp }));
    for (const [recurrenceId, override] of Object.entries(event.recurrenceOverrides ?? {})) {
      if (override.excluded) continue;
      const patch = omit(override, 'excluded');
      lines.push(
        ...componentLines({
          uid,
          event: { ...patch, title: patch.title ?? event.title, start: patch.start ?? recurrenceId },
          master: event,
          recurrenceId,
          stamp,
        }),
      );
    }
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
