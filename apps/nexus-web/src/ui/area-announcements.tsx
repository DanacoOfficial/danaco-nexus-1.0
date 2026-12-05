// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/area-announcements.tsx
// Responsibility:   Implements area-announcements.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jeden obszar „status” osadzony w powłoce na stałe. Czytnik ekranu zna go od chwili
// otwarcia powłoki, więc tekst wpisany później jest ogłaszany bez zależności od tego,
// czy czytnik zdążył podchwycić świeżo wstawiony region (WCAG 2.2, 4.1.3).

import { useSyncExternalStore } from "react";

let tresc = "";
const sluchacze = new Set<() => void>();

/** Wpisuje komunikat do obszaru powłoki; pusty ciąg go czyści. */
export function ogloszenie(tekst: string): void {
  if (tekst === tresc) return;
  tresc = tekst;
  for (const sluchacz of sluchacze) sluchacz();
}

function subskrybuj(sluchacz: () => void): () => void {
  sluchacze.add(sluchacz);
  return () => void sluchacze.delete(sluchacz);
}

export function ObszarOgloszen() {
  const tekst = useSyncExternalStore(
    subskrybuj,
    () => tresc,
    () => "",
  );
  return (
    <span role="status" aria-live="polite" className="sr-only">
      {tekst}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
