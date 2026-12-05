// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/types.ts
// Responsibility:   Implements types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { SilnikKodu } from "./engine-code";
import type { ZaznaczenieKodu } from "./selection";
import type { JezykKodu } from "./sources";

/** Ustawienia widoku kodu wspólne dla podglądów tekstowych. */
export interface OpcjeKodu {
  silnik: SilnikKodu;
  zawijanie: boolean;
  /** Gdy podane, pasek zaznaczonego fragmentu ma przycisk „Dołącz do rozmowy”. */
  naDolaczZaznaczenie?: (zaznaczenie: ZaznaczenieKodu, jezyk: JezykKodu) => void;
}

/** Zawartość wczytana do podglądu tekstowego. */
export interface TrescPliku {
  tekst: string;
  /** Poprawny UTF-8 (tylko takie pliki można edytować bez ryzyka uszkodzenia). */
  utf8: boolean;
  /** Plik dłuższy niż limit podglądu – pokazano początek. */
  obciety: boolean;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
