import type { EventInput, RecurrenceRule } from '@nexus-mail/jmap-client';

/** Frequencies the calendar server accepts; finer ones (hourly and below) are not recurrences it can store. */
const FREQUENCIES: readonly RecurrenceRule['frequency'][] = ['daily', 'weekly', 'monthly', 'yearly'];

/** The parts of an iCalendar event (RFC 5545) that Nexus Mail shows and imports. */
export interface IcsEvent {
  uid: string | null;
  summary: string;
  description: string;
  location: string;
  /** Local date-time `YYYY-MM-DDTHH:mm:ss`, or a date `YYYY-MM-DD` for all-day events. */
  start: string;
  allDay: boolean;
  timeZone: string | null;
  /** ISO 8601 duration. */
  duration: string;
  organizer: { email: string; name: string | null } | null;
  attendees: { email: string; name: string | null; status: string | null }[];
  recurrence: {
    frequency: RecurrenceRule['frequency'];
    interval: number | null;
    count: number | null;
    until: string | null;
  } | null;
  /** iTIP method of the message (`REQUEST`, `REPLY`, `CANCEL`) when the file is an invitation. */
  method: string | null;
}

interface Property {
  name: string;
  params: Map<string, string>;
  value: string;
}

function unfold(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n');
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_match, character: string) =>
    character.toLowerCase() === 'n' ? '\n' : character,
  );
}

function parseLine(line: string): Property | null {
  let quoted = false;
  let colon = -1;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') quoted = !quoted;
    else if (character === ':' && !quoted) {
      colon = index;
      break;
    }
  }
  if (colon < 1) return null;
  const [name, ...rawParams] = line.slice(0, colon).split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  const params = new Map<string, string>();
  for (const raw of rawParams) {
    const equals = raw.indexOf('=');
    if (equals > 0)
      params.set(raw.slice(0, equals).toUpperCase(), raw.slice(equals + 1).replace(/^"|"$/g, ''));
  }
  return { name: (name ?? '').toUpperCase(), params, value: line.slice(colon + 1) };
}

/** `20261011T093000Z`, `20261011T093000` or `20261011` as `[local date-time, is UTC, is date only]`. */
function parseDateValue(value: string): { local: string; utc: boolean; dateOnly: boolean } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day, hour, minute, second, zulu] = match;
  if (hour === undefined) return { local: `${year}-${month}-${day}`, utc: false, dateOnly: true };
  return { local: `${year}-${month}-${day}T${hour}:${minute}:${second}`, utc: zulu === 'Z', dateOnly: false };
}

function toMilliseconds(local: string): number {
  return Date.parse(local.length === 10 ? `${local}T00:00:00Z` : `${local}Z`);
}

export function isoDuration(milliseconds: number): string {
  const total = Math.max(0, Math.round(milliseconds / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const time = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`;
  if (days === 0 && time === '') return 'PT0S';
  return `P${days ? `${days}D` : ''}${time ? `T${time}` : ''}`;
}

function address(property: Property): { email: string; name: string | null } {
  return { email: property.value.replace(/^mailto:/i, '').trim(), name: property.params.get('CN') ?? null };
}

function parseRule(value: string): IcsEvent['recurrence'] {
  const parts = new Map(value.split(';').map((part) => part.split('=') as [string, string]));
  const frequency = parts.get('FREQ')?.toLowerCase();
  if (!frequency || !FREQUENCIES.some((known) => known === frequency)) return null;
  const until = parts.get('UNTIL');
  const parsedUntil = until ? parseDateValue(until) : null;
  return {
    frequency: frequency as RecurrenceRule['frequency'],
    interval: parts.has('INTERVAL') ? Number(parts.get('INTERVAL')) : null,
    count: parts.has('COUNT') ? Number(parts.get('COUNT')) : null,
    until: parsedUntil ? (parsedUntil.dateOnly ? `${parsedUntil.local}T00:00:00` : parsedUntil.local) : null,
  };
}

/** The events of an iCalendar file (first calendar object; invitations carry one event). */
export function parseIcs(text: string): IcsEvent[] {
  const events: IcsEvent[] = [];
  let method: string | null = null;
  let current: Property[] | null = null;
  for (const line of unfold(text)) {
    const property = parseLine(line);
    if (!property) continue;
    if (property.name === 'BEGIN' && property.value.toUpperCase() === 'VEVENT') current = [];
    else if (property.name === 'END' && property.value.toUpperCase() === 'VEVENT' && current) {
      const event = buildEvent(current);
      if (event) events.push({ ...event, method });
      current = null;
    } else if (current) current.push(property);
    else if (property.name === 'METHOD') method = property.value.toUpperCase();
  }
  return events;
}

function buildEvent(properties: Property[]): IcsEvent | null {
  const find = (name: string) => properties.find((property) => property.name === name);
  const dtstart = find('DTSTART');
  const start = dtstart ? parseDateValue(dtstart.value) : null;
  if (!dtstart || !start) return null;
  const dtend = find('DTEND');
  const end = dtend ? parseDateValue(dtend.value) : null;
  const duration = find('DURATION');
  const explicit = duration && /^[-+]?P/.test(duration.value) ? duration.value.replace(/^\+/, '') : null;
  const rule = find('RRULE');
  const organizer = find('ORGANIZER');
  const zone = dtstart.params.get('TZID');
  return {
    uid: find('UID')?.value ?? null,
    summary: unescapeText(find('SUMMARY')?.value ?? ''),
    description: unescapeText(find('DESCRIPTION')?.value ?? ''),
    location: unescapeText(find('LOCATION')?.value ?? ''),
    start: start.local,
    allDay: start.dateOnly,
    timeZone: start.utc ? 'UTC' : zone?.includes('/') ? zone : null,
    duration:
      explicit ??
      (end
        ? isoDuration(toMilliseconds(end.local) - toMilliseconds(start.local))
        : start.dateOnly
          ? 'P1D'
          : 'PT0S'),
    organizer: organizer ? address(organizer) : null,
    attendees: properties
      .filter((property) => property.name === 'ATTENDEE')
      .map((property) => ({
        ...address(property),
        status: property.params.get('PARTSTAT')?.toLowerCase() ?? null,
      })),
    recurrence: rule ? parseRule(rule.value) : null,
    method: null,
  };
}

const PARTICIPATION: Record<
  string,
  NonNullable<NonNullable<EventInput['participants']>[string]['participationStatus']>
> = {
  'needs-action': 'needs-action',
  accepted: 'accepted',
  declined: 'declined',
  tentative: 'tentative',
  delegated: 'delegated',
};

/** The event as JSCalendar for `CalendarEvent/set`; guests are kept so the server shows them, not invited again. */
export function toEventInput(event: IcsEvent, calendarId: string): EventInput {
  const participants: NonNullable<EventInput['participants']> = {};
  event.attendees.forEach((attendee, index) => {
    participants[`p${index + 1}`] = {
      '@type': 'Participant',
      ...(attendee.name ? { name: attendee.name } : {}),
      calendarAddress: `mailto:${attendee.email}`,
      roles: { attendee: true },
      participationStatus: PARTICIPATION[attendee.status ?? ''] ?? 'needs-action',
    };
  });
  const rule = event.recurrence;
  return {
    calendarIds: { [calendarId]: true },
    '@type': 'Event',
    title: event.summary,
    ...(event.description ? { description: event.description } : {}),
    start: event.allDay ? `${event.start}T00:00:00` : event.start,
    timeZone: event.allDay ? null : event.timeZone,
    duration: event.duration,
    ...(event.allDay ? { showWithoutTime: true } : {}),
    ...(event.location ? { locations: { l1: { name: event.location } } } : {}),
    ...(event.attendees.length > 0 ? { participants } : {}),
    ...(event.organizer ? { organizerCalendarAddress: `mailto:${event.organizer.email}` } : {}),
    ...(event.uid ? { uid: event.uid } : {}),
    ...(rule
      ? {
          recurrenceRule: {
            '@type': 'RecurrenceRule' as const,
            frequency: rule.frequency,
            ...(rule.interval ? { interval: rule.interval } : {}),
            ...(rule.count ? { count: rule.count } : {}),
            ...(rule.until ? { until: rule.until } : {}),
          },
        }
      : {}),
  };
}
