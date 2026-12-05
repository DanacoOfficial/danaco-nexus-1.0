// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/data/pages-seo.ts
// Responsibility:   Implements pages-seo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólne źródło tytułów i opisów stron stałych: `pages-seo.json` (ścieżka → znaczniki).
//
// Ten sam plik wczytuje serwer (`backend/nexus/api/markers.py`, `STALE`), więc robot bez
// JavaScriptu i przeglądarka po wykonaniu skryptów widzą ten sam tytuł i opis. Zmiana tekstu
// strony to zmiana wpisu w pliku JSON — nie w komponencie ani w kodzie serwera.

import STRONY_SEO_JSON from "./pages-seo.json";

export interface WpisSeo {
  tytul: string;
  opis: string;
  /** Adres kanoniczny i „og:url”; strona produktu spod „/start” wskazuje korzeń witryny. */
  kanoniczny?: string;
  obraz?: string;
  /** Podgląd społecznościowy, gdy różni się od tytułu i opisu strony. */
  spoleczny_tytul?: string;
  spoleczny_opis?: string;
  /** Brak pola znaczy „indeksuj”; `false` — strona z „noindex”. */
  indeksuj?: boolean;
}

/** Strony stałe: ścieżka → znaczniki. */
export const STRONY_SEO: Record<string, WpisSeo> = STRONY_SEO_JSON;

/** Tytuł i opis strony stałej; `zapas` tylko dla adresu, którego nie ma w pliku. */
export function seoStrony(
  sciezka: string,
  zapas?: { tytul: string; opis: string },
): { tytul: string; opis: string } {
  const wpis = STRONY_SEO[sciezka] ?? zapas;
  if (!wpis) throw new Error(`Brak wpisu „${sciezka}” w data/pages-seo.json`);
  return { tytul: wpis.tytul, opis: wpis.opis };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
