import type { JmapClient } from './client.js';
import { CAPABILITIES, type GetResponse, type Id, type QueryResponse, type SetResponse } from './types.js';

/** JMAP for Calendars calendar. */
export interface Calendar {
  id: Id;
  name: string;
  color?: string | null;
  isDefault?: boolean;
  isSubscribed: boolean;
  isVisible?: boolean;
  sortOrder: number;
}

/** The parts of a JSCalendar event (RFC 8984) Nexus clients read and write. */
export interface CalendarEvent {
  id: Id;
  calendarIds: Record<Id, true>;
  '@type'?: 'Event' | 'Task';
  title: string;
  description?: string;
  /** Local date-time (`YYYY-MM-DDTHH:mm:ss`) in `timeZone`, or floating when it is null. */
  /** Events only; tasks carry `due` instead. */
  start?: string;
  timeZone?: string | null;
  /** ISO 8601 duration, e.g. `PT1H`. */
  duration?: string;
  showWithoutTime?: boolean;
  locations?: Record<string, { name?: string }> | null;
  /**
   * JSCalendar 2.0 participants, addressed by `calendarAddress` (`mailto:…`) — Stalwart ignores the
   * RFC 8984 `sendTo`/`email` form and then sends no invitations.
   */
  participants?: Record<
    string,
    {
      '@type'?: 'Participant';
      name?: string;
      calendarAddress: string;
      roles?: Record<string, true>;
      participationStatus?: 'needs-action' | 'accepted' | 'declined' | 'tentative' | 'delegated';
      expectReply?: boolean;
    }
  > | null;
  /** The organizer's `calendarAddress`; with participants, the server schedules the event. */
  organizerCalendarAddress?: string;
  /**
   * Stalwart implements JSCalendar 2.0 (JMAP for Calendars): a single `recurrenceRule`, not the
   * `recurrenceRules` array of RFC 8984, which it rejects as an invalid property.
   */
  recurrenceRule?: {
    '@type'?: 'RecurrenceRule';
    frequency: string;
    interval?: number;
    count?: number;
    until?: string;
  } | null;
  /** Tasks (`@type: Task`): local due date-time in `timeZone`. */
  due?: string;
  progress?: 'needs-action' | 'in-process' | 'completed' | 'failed' | 'cancelled';
  /** Set on occurrences returned by a query with `expandRecurrences`. */
  recurrenceId?: string;
  uid?: string;
}

export type EventInput = Omit<CalendarEvent, 'id'>;

const USING = [CAPABILITIES.calendars];

/** Calendars and events; each method is one JMAP request. */
export class CalendarApi {
  constructor(
    private readonly client: JmapClient,
    readonly accountId: Id,
  ) {}

  static async open(client: JmapClient): Promise<CalendarApi> {
    return new CalendarApi(client, await client.accountId(CAPABILITIES.calendars));
  }

  async calendars(): Promise<Calendar[]> {
    const response = await this.client.call<GetResponse<Calendar>>(
      'Calendar/get',
      { accountId: this.accountId, ids: null },
      USING,
    );
    return response.list;
  }

  /**
   * Events overlapping a UTC range, with recurring events expanded by the server into their
   * occurrences in that range, in one request.
   */
  async events(after: string, before: string, calendarId?: Id): Promise<CalendarEvent[]> {
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>(
      'CalendarEvent/query',
      {
        accountId: this.accountId,
        filter: { after, before, ...(calendarId ? { inCalendar: calendarId } : {}) },
        sort: [{ property: 'start', isAscending: true }],
        expandRecurrences: true,
      },
      USING,
    );
    const events = batch.call<GetResponse<CalendarEvent>>(
      'CalendarEvent/get',
      { accountId: this.accountId, '#ids': query.ref('/ids') },
      USING,
    );
    await batch.send();
    return events.result().list;
  }

  /**
   * Tasks of all calendars, open ones first and then by due date. Stalwart keeps them as
   * `@type: Task` calendar objects, so they are selected from the account's calendar objects.
   */
  async tasks(scan = 1000): Promise<CalendarEvent[]> {
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>(
      'CalendarEvent/query',
      { accountId: this.accountId, filter: null, limit: scan },
      USING,
    );
    const objects = batch.call<GetResponse<CalendarEvent>>(
      'CalendarEvent/get',
      { accountId: this.accountId, '#ids': query.ref('/ids') },
      USING,
    );
    await batch.send();
    const done = (task: CalendarEvent) => (task.progress === 'completed' ? 1 : 0);
    return objects
      .result()
      .list.filter((object) => object['@type'] === 'Task')
      .sort((a, b) => done(a) - done(b) || (a.due ?? '\uffff').localeCompare(b.due ?? '\uffff'));
  }

  /**
   * Stores an event or task. With `invite`, the server sends the scheduling messages (iMIP
   * invitations or updates) to the participants.
   */
  async save(event: EventInput, id?: Id, invite = false): Promise<Id> {
    const response = await this.client.call<SetResponse<CalendarEvent>>(
      'CalendarEvent/set',
      {
        accountId: this.accountId,
        ...(invite ? { sendSchedulingMessages: true } : {}),
        ...(id ? { update: { [id]: event } } : { create: { event } }),
      },
      USING,
    );
    const failure = id ? response.notUpdated?.[id] : response.notCreated?.['event'];
    if (failure) throw new Error(failure.description ?? failure.type);
    return id ?? (response.created?.['event'] as { id: Id }).id;
  }

  /** Changes only the given properties, leaving server-managed ones (uid, updated…) untouched. */
  async update(id: Id, patch: Partial<EventInput>): Promise<void> {
    const response = await this.client.call<SetResponse<CalendarEvent>>(
      'CalendarEvent/set',
      { accountId: this.accountId, update: { [id]: patch } },
      USING,
    );
    const failure = response.notUpdated?.[id];
    if (failure) throw new Error(failure.description ?? failure.type);
  }

  /**
   * Answers an invitation as one participant of the event; the server tells the organizer
   * (iTIP REPLY).
   */
  async respond(
    id: Id,
    participantId: string,
    status: 'accepted' | 'declined' | 'tentative',
  ): Promise<void> {
    const response = await this.client.call<SetResponse<CalendarEvent>>(
      'CalendarEvent/set',
      {
        accountId: this.accountId,
        sendSchedulingMessages: true,
        update: { [id]: { [`participants/${participantId}/participationStatus`]: status } },
      },
      USING,
    );
    const failure = response.notUpdated?.[id];
    if (failure) throw new Error(failure.description ?? failure.type);
  }

  async remove(id: Id): Promise<void> {
    const response = await this.client.call<SetResponse<CalendarEvent>>(
      'CalendarEvent/set',
      { accountId: this.accountId, destroy: [id] },
      USING,
    );
    const failure = response.notDestroyed?.[id];
    if (failure) throw new Error(failure.description ?? failure.type);
  }
}
