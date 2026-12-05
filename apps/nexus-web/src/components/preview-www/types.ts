// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/types.ts
// Responsibility:   Implements types.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Wspólny kontrakt narzędzi inspekcji: podgląd stron własnych (postMessage) i przeglądarka na żywo (CDP). */

export type PoziomKonsoli = "log" | "info" | "warn" | "error" | "debug";

export interface WpisKonsoli {
  poziom: PoziomKonsoli;
  tekst: string;
  /** Plik skryptu, w którym wystąpił błąd. */
  zrodlo?: string;
  wiersz?: number;
  kolumna?: number;
  /** Znacznik czasu w milisekundach (Date.now). */
  czas: number;
}

export type RodzajZadania = "fetch" | "xhr" | "zasob" | "dokument";

export interface WpisSieci {
  metoda: string;
  adres: string;
  /** 0 = brak odpowiedzi (błąd sieci). */
  status: number;
  czasMs: number;
  rodzaj: RodzajZadania;
}

export interface PudelkoElementu {
  szerokosc: number;
  wysokosc: number;
  margines: [number, number, number, number];
  ramka: [number, number, number, number];
  wypelnienie: [number, number, number, number];
}

export interface WezelDom {
  selektor: string;
  znacznik: string;
  atrybuty: Record<string, string>;
  dzieci?: WezelDom[];
  outerHTML?: string;
  style?: Record<string, string>;
  pudelko?: PudelkoElementu;
}

export interface NaruszenieDostepnosci {
  id: string;
  waznosc: "minor" | "moderate" | "serious" | "critical" | null;
  opis: string;
  pomoc: string;
  adresPomocy?: string;
  wezly: { selektor: string; html: string; komunikat?: string }[];
}

export type ZdarzenieInspekcji =
  | { rodzaj: "konsola"; wpis: WpisKonsoli }
  | { rodzaj: "siec"; wpis: WpisSieci }
  | { rodzaj: "wskazano"; wezel: WezelDom }
  | { rodzaj: "nawigacja"; adres: string }
  | { rodzaj: "gotowe" };

export interface ZrodloInspekcji {
  /** Zwraca funkcję kończącą subskrypcję. */
  subskrybuj(cb: (zdarzenie: ZdarzenieInspekcji) => void): () => void;
  wlaczWskazywanie(): void;
  wylaczWskazywanie(): void;
  pobierzWezel(selektor: string): Promise<WezelDom | null>;
  /** Zrzut całego podglądu albo (z selektorem) wycinek z jednym elementem. */
  zrzut(selektor?: string): Promise<Blob>;
  /** Opcjonalnie: audyt dostępności (podgląd stron własnych – axe-core w ramce). */
  dostepnosc?(): Promise<NaruszenieDostepnosci[]>;
}

/** Co trafia do pola wiadomości rozmowy z narzędzi inspekcji (podpięcie robi powłoka paneli). */
export interface DolaczenieDoRozmowy {
  /** Krótki opis po polsku, na przykład „Popraw ten element”. */
  opis: string;
  selektor?: string;
  html?: string;
  zrzut?: Blob;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
