// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/nexus-calendar.ts
// Responsibility:   Implements nexus-calendar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { nexusError } from './nexus-chat.js';

/** An event of the Nexus calendar (Nexus contract E2, `GET /api/nexus-one/kalendarz/nastepne`). */
export interface CalendarEvent {
  tytul: string;
  /** ISO 8601 with seconds and offset (Europe/Warsaw). */
  poczatek: string;
  koniec: string;
  miejsce: string | null;
}

export interface CalendarToday {
  /** Ongoing and upcoming events until the end of the day, at most 3, sorted. */
  wydarzenia: CalendarEvent[];
  /** Further events of the day beyond those listed. */
  pozostale_dzis: number;
}

/** Next events of the account's Nexus calendar; `fetchImpl` adds the account's token. */
export async function nextEvents(fetchImpl: typeof fetch, api: string): Promise<CalendarToday> {
  const response = await fetchImpl(`${api}/api/nexus-one/kalendarz/nastepne`);
  if (!response.ok) throw await nexusError(response);
  return (await response.json()) as CalendarToday;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
