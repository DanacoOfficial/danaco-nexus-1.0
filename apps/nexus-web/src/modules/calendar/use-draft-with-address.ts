// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/calendar/use-draft-with-address.ts
// Responsibility:   Implements use-draft-with-address.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useRef } from "react";

import type { CalendarInfo } from "./api";
import { adresBezSzkicu, szkicZAdresu, type SzkicWydarzenia } from "./draft";

// Raz po poznaniu kalendarzy konta: szkic z adresu (?nowe=1) otwiera formularz, a parametry znikają z adresu,
// żeby odświeżenie strony nie otwierało go ponownie. Bez kalendarza do zapisu użytkownik dostaje komunikat.
export function useSzkicZAdresu(
  calendars: CalendarInfo[] | null,
  otworz: (szkic: SzkicWydarzenia) => void,
  powiadom: (tekst: string) => void,
): void {
  const sprawdzony = useRef(false);
  useEffect(() => {
    if (sprawdzony.current || calendars === null) return;
    sprawdzony.current = true;
    const szkic = szkicZAdresu(window.location.search);
    if (!szkic) return;
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", adresBezSzkicu(pathname, search, hash));
    if (calendars.some((calendar) => calendar.writable)) otworz(szkic);
    else powiadom("Nie można dodać wydarzenia: kalendarz nie jest dostępny do zapisu.");
  }, [calendars, otworz, powiadom]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
