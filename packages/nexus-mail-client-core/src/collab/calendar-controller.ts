// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/calendar-controller.ts
// Responsibility:   Implements calendar-controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type Calendar,
  type CalendarApi,
  type CalendarEvent,
  type CalendarFeed,
  type CalendarRights,
  type EventInput,
  JmapNetworkError,
} from '@nexus-mail/jmap-client';
import {
  changesBetween,
  completionPatch,
  excludeOccurrence,
  occurrencePatch,
  type Occurrence,
  parseIcs,
  reopenPatch,
  serializeIcs,
  splitSeries,
} from '@nexus-mail/domain';
import type { CollectionReplica } from '@nexus-mail/sync';
import { Observable } from './observable.js';

export type SeriesScope = 'this' | 'following' | 'all';

/** Events of a calendar read from the web; they are shown next to the person's own and cannot be changed. */
export interface FeedContent {
  id: string;
  events: CalendarEvent[];
  fetchedAt: string;
}

export interface CalendarState {
  calendars: Calendar[];
  /** Events, series and tasks of every calendar. */
  objects: CalendarEvent[];
  feeds: FeedContent[];
  hiddenFeeds: string[];
  loaded: boolean;
  online: boolean;
  pending: number;
  /** The last synchronisation failed for another reason than a lost connection. */
  failed: boolean;
  /** Changes the server refused and the copy gave up on. */
  rejected: number;
}

export interface CalendarDependencies {
  api: Pick<
    CalendarApi,
    'respond' | 'createCalendar' | 'updateCalendar' | 'removeCalendar' | 'shareCalendar' | 'byUid'
  >;
  calendars: CollectionReplica<Calendar>;
  events: CollectionReplica<CalendarEvent>;
  /** Reads the text behind an address on the web, through the server of the app. */
  readFeed: (url: string) => Promise<string>;
  readFeedCache: () => Promise<FeedContent[]>;
  writeFeedCache: (feeds: FeedContent[]) => Promise<void>;
  hiddenFeeds: { read: () => string[]; write: (ids: string[]) => void };
  now?: () => Date;
}

const FEED_MAX_AGE_MS = 30 * 60_000;

/** Calendars, events and tasks: read from the offline copy at once, kept in step with the server. */
export class CalendarController extends Observable<CalendarState> {
  private readonly now: () => Date;

  constructor(private readonly deps: CalendarDependencies) {
    super({
      calendars: [],
      objects: [],
      feeds: [],
      hiddenFeeds: deps.hiddenFeeds.read(),
      loaded: false,
      online: true,
      pending: 0,
      failed: false,
      rejected: 0,
    });
    this.now = deps.now ?? (() => new Date());
  }

  private async reload(): Promise<void> {
    const [calendars, objects, pending] = await Promise.all([
      this.deps.calendars.list(),
      this.deps.events.list(),
      this.deps.events.pendingCount(),
    ]);
    this.set({
      calendars: calendars.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      objects,
      pending,
      loaded: true,
    });
  }

  /** Shows the copy held on this device, then catches up with the server when it can be reached. */
  async start(feeds: readonly CalendarFeed[]): Promise<void> {
    this.set({ feeds: await this.deps.readFeedCache() });
    await this.reload();
    await this.sync();
    await this.refreshFeeds(feeds);
  }

  async sync(): Promise<void> {
    if (!this.snapshot().online) {
      await this.reload();
      return;
    }
    try {
      await this.deps.events.flush();
      await this.deps.calendars.sync();
      await this.deps.events.sync();
      const rejections = this.deps.events.takeRejections().length;
      this.set({ failed: false, rejected: this.snapshot().rejected + rejections });
    } catch (error) {
      if (error instanceof JmapNetworkError) this.set({ online: false });
      else this.set({ failed: true });
    }
    await this.reload();
  }

  async setOnline(online: boolean): Promise<void> {
    this.set({ online });
    if (online) await this.sync();
  }

  clearRejected(): void {
    this.set({ rejected: 0 });
  }

  /** Creates the event, or changes the stored one to match `input`; people are told by the server. */
  async saveEvent(input: EventInput, existing?: CalendarEvent): Promise<void> {
    if (existing) await this.deps.events.update(existing.id, changesBetween(existing, input));
    else await this.deps.events.create(input);
    await this.afterChange();
  }

  async patchObject(id: string, patch: Record<string, unknown>): Promise<void> {
    await this.deps.events.update(id, patch);
    await this.afterChange();
  }

  async removeObject(id: string): Promise<void> {
    await this.deps.events.remove(id);
    await this.afterChange();
  }

  /** Changes one occurrence, the occurrences from it on, or the whole series. */
  async editOccurrence(
    master: CalendarEvent,
    occurrence: Pick<Occurrence, 'recurrenceId'>,
    changes: Partial<EventInput>,
    scope: SeriesScope,
    zone: string,
  ): Promise<void> {
    const recurrenceId = occurrence.recurrenceId;
    if (scope === 'all' || recurrenceId === null) await this.deps.events.update(master.id, changes);
    else if (scope === 'this')
      await this.deps.events.update(master.id, occurrencePatch(master, recurrenceId, changes));
    else {
      const split = splitSeries(master, recurrenceId, changes, zone);
      await this.deps.events.update(master.id, split.truncate);
      await this.deps.events.create(split.created);
    }
    await this.afterChange();
  }

  async removeOccurrence(
    master: CalendarEvent,
    occurrence: Pick<Occurrence, 'recurrenceId'>,
    scope: SeriesScope,
    zone: string,
  ): Promise<void> {
    const recurrenceId = occurrence.recurrenceId;
    if (scope === 'all' || recurrenceId === null) await this.deps.events.remove(master.id);
    else if (scope === 'this') await this.deps.events.update(master.id, excludeOccurrence(recurrenceId));
    else await this.deps.events.update(master.id, splitSeries(master, recurrenceId, {}, zone).truncate);
    await this.afterChange();
  }

  async toggleTask(task: CalendarEvent, zone: string): Promise<void> {
    const done = task.progress === 'completed';
    await this.patchObject(task.id, done ? reopenPatch() : completionPatch(task, this.now(), zone));
  }

  private async afterChange(): Promise<void> {
    await this.reload();
    if (this.snapshot().online) await this.sync();
  }

  /** Answers an invitation; the server tells the organizer, so this needs the connection. */
  async respond(
    event: CalendarEvent,
    participantKey: string,
    status: 'accepted' | 'declined' | 'tentative',
    comment?: string,
  ): Promise<void> {
    await this.deps.api.respond(event.id, participantKey, status, comment);
    await this.sync();
  }

  async createCalendar(name: string, color: string): Promise<string> {
    const id = await this.deps.api.createCalendar({ name, color, isSubscribed: true, isVisible: true });
    await this.sync();
    return id;
  }

  async updateCalendar(id: string, patch: Record<string, unknown>): Promise<void> {
    await this.deps.api.updateCalendar(id, patch);
    await this.sync();
  }

  async removeCalendar(id: string): Promise<void> {
    await this.deps.api.removeCalendar(id);
    await this.sync();
  }

  async shareCalendar(id: string, principalId: string, rights: CalendarRights | null): Promise<void> {
    await this.deps.api.shareCalendar(id, principalId, rights);
    await this.sync();
  }

  /** Reads an `.ics` file into a calendar; returns how many events and tasks were added. */
  async importIcs(text: string, calendarId: string, zone: string): Promise<number> {
    const document = parseIcs(text, zone);
    for (const object of document.objects)
      await this.deps.events.create({ ...object.event, calendarIds: { [calendarId]: true } });
    await this.afterChange();
    return document.objects.length;
  }

  /** The events and tasks of the given calendars (all when none are given) as an `.ics` document. */
  exportIcs(calendarIds: readonly string[], name: string): string {
    const chosen = this.snapshot().objects.filter(
      (object) =>
        calendarIds.length === 0 || Object.keys(object.calendarIds).some((id) => calendarIds.includes(id)),
    );
    return serializeIcs(chosen, { name, now: this.now() });
  }

  setFeedHidden(id: string, hidden: boolean): void {
    const next = this.snapshot().hiddenFeeds.filter((entry) => entry !== id);
    if (hidden) next.push(id);
    this.deps.hiddenFeeds.write(next);
    this.set({ hiddenFeeds: next });
  }

  /** Loads the calendars from the web whose copy is older than half an hour; failures keep the old copy. */
  async refreshFeeds(feeds: readonly CalendarFeed[], force = false): Promise<void> {
    if (!this.snapshot().online) return;
    const known = new Map(this.snapshot().feeds.map((feed) => [feed.id, feed]));
    const next: FeedContent[] = [];
    for (const feed of feeds) {
      const cached = known.get(feed.id);
      const fresh = cached && this.now().getTime() - Date.parse(cached.fetchedAt) < FEED_MAX_AGE_MS;
      if (cached && fresh && !force) {
        next.push(cached);
        continue;
      }
      try {
        const document = parseIcs(await this.deps.readFeed(feed.url), 'UTC');
        next.push({
          id: feed.id,
          fetchedAt: this.now().toISOString(),
          events: document.objects
            .filter((object) => object.kind === 'event')
            .map((object, index) => ({
              ...object.event,
              id: `feed:${feed.id}:${object.event.uid ?? String(index)}`,
              calendarIds: { [`feed:${feed.id}`]: true as const },
            })),
        });
      } catch {
        if (cached) next.push(cached);
      }
    }
    await this.deps.writeFeedCache(next);
    this.set({ feeds: next });
  }

  /** The stored event with this UID, from the copy first and then from the server. */
  async findByUid(uid: string): Promise<CalendarEvent | null> {
    const local = this.snapshot().objects.find((object) => object.uid === uid);
    if (local) return local;
    return this.snapshot().online ? this.deps.api.byUid(uid) : null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
