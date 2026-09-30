import type { SilnikKodu } from "./silnikKodu";

/** Ustawienia widoku kodu wspólne dla podglądów tekstowych. */
export interface OpcjeKodu {
  silnik: SilnikKodu;
  zawijanie: boolean;
}

/** Zawartość wczytana do podglądu tekstowego. */
export interface TrescPliku {
  tekst: string;
  /** Poprawny UTF-8 (tylko takie pliki można edytować bez ryzyka uszkodzenia). */
  utf8: boolean;
  /** Plik dłuższy niż limit podglądu – pokazano początek. */
  obciety: boolean;
}
