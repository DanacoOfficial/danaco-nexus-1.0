// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
