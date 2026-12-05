// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/lib/trace-timeline.ts
// Responsibility:   Implements trace-timeline.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { TraceEvent } from '../client/admin-client';

export interface TimelineStep extends TraceEvent {
  /** Seconds after the first event of the same message. */
  offsetSeconds: number;
}

export interface MessageTimeline {
  key: string;
  messageId: string | null;
  queueId: string | null;
  steps: TimelineStep[];
}

/** Events grouped by message (Message-ID, else queue id), each group in time order, oldest message first. */
export function messageTimelines(events: readonly TraceEvent[]): MessageTimeline[] {
  const groups = new Map<string, TraceEvent[]>();
  for (const event of events) {
    const key = event.messageId ?? event.queueId ?? '';
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return [...groups]
    .map(([key, grouped]) => {
      const ordered = [...grouped].sort((left, right) => Date.parse(left.at) - Date.parse(right.at));
      const first = Date.parse(ordered[0]?.at ?? '');
      return {
        key,
        messageId: ordered.find((event) => event.messageId)?.messageId ?? null,
        queueId: ordered.find((event) => event.queueId)?.queueId ?? null,
        steps: ordered.map((event) => ({
          ...event,
          offsetSeconds: Math.max(0, Math.round((Date.parse(event.at) - first) / 1000)),
        })),
      };
    })
    .sort((left, right) => Date.parse(left.steps[0]?.at ?? '') - Date.parse(right.steps[0]?.at ?? ''));
}

export const traceRows = (events: readonly TraceEvent[]): string[][] =>
  events.map((event) => [
    event.at,
    event.event,
    event.sender ?? '',
    event.recipient ?? '',
    event.status ?? '',
    event.messageId ?? '',
    event.queueId ?? '',
    event.remoteHost ?? '',
  ]);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
