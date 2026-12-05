// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/protocol.ts
// Responsibility:   Implements protocol.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Protokół terminala między klientem a serwerem (kontrakt 3.1 planu naprawy, etap 9).
//
// Adres: WS /api/terminal/projects/{nazwa}[?sesja=<uuid>]. Ramka binarna to bajty wejścia
// (klient → serwer) albo wyjścia powłoki (serwer → klient); ramki tekstowe są JSON-em.

/** Limity przesyłane w pierwszej ramce `gotowe`. */
export interface LimityTerminala {
  /** Ile terminali naraz może mieć konto (według planu). */
  terminale: number;
  /** Po ilu sekundach bez ruchu serwer kończy sesję. */
  bezczynnosc_s: number;
}

export interface RamkaGotowe {
  typ: "gotowe";
  sesja: string;
  limity: LimityTerminala;
}

export type PowodKonca = "wyjscie" | "bezczynnosc" | "zamkniete";

export interface RamkaKoniec {
  typ: "koniec";
  kod: number | null;
  powod: PowodKonca;
}

export interface RamkaBlad {
  typ: "blad";
  kod: string;
  komunikat: string;
}

export type RamkaSerwera = RamkaGotowe | RamkaKoniec | RamkaBlad | { typ: "pong" };

/** Kody zamknięcia, po których nie ma sensu łączyć się ponownie. */
export const KODY_OSTATECZNE = [1000, 1011, 4401, 4403, 4404, 4408, 4409, 4429] as const;

/** Komunikaty w panelu dla kodów zamknięcia z kontraktu. */
export const KOMUNIKATY_KODOW: Readonly<Record<number, string>> = {
  4401: "Sesja logowania wygasła. Zaloguj się ponownie i otwórz terminal.",
  4403: "Terminal nie jest dostępny z tego adresu ani dla tego konta.",
  4404: "Nie znaleziono projektu. Odśwież listę projektów i otwórz terminal ponownie.",
  4408: "Sesja zakończona po 15 minutach bezczynności. Otwórz nową kartę.",
  4409: "Ta sesja terminala została otwarta w innej karcie. Otwórz nową kartę.",
  1011: "Terminal jest chwilowo niedostępny na serwerze. Spróbuj ponownie później.",
  4429: "Osiągnięto limit terminali. Zamknij inną kartę i otwórz nową.",
};

/** Po ponownym dołączeniu 4404 oznacza wygaśnięcie sesji (powłoka żyje po zerwaniu tylko 60 s), nie brak projektu. */
export const KOMUNIKAT_SESJA_WYGASLA = "Sesja terminala wygasła po zerwaniu połączenia. Otwórz nową kartę.";

/** Kody, przy których komunikat z ramki `blad` serwera (na przykład o planie i limicie) jest dokładniejszy od stałego. */
export const KODY_Z_KOMUNIKATEM_SERWERA: readonly number[] = [1011, 4429];

export const KOMUNIKATY_KONCA: Readonly<Record<PowodKonca, string>> = {
  wyjscie: "Powłoka zakończyła działanie. Otwórz nową kartę.",
  bezczynnosc: "Sesja zakończona po 15 minutach bezczynności. Otwórz nową kartę.",
  zamkniete: "Sesja została zamknięta.",
};

/** Adres WebSocket terminala projektu: wss przy https, ws przy http. */
export function adresTerminala(projekt: string, sesja?: string, lokalizacja: Pick<Location, "protocol" | "host"> = window.location): string {
  const schemat = lokalizacja.protocol === "https:" ? "wss:" : "ws:";
  const zapytanie = sesja ? `?sesja=${encodeURIComponent(sesja)}` : "";
  return `${schemat}//${lokalizacja.host}/api/terminal/projects/${encodeURIComponent(projekt)}${zapytanie}`;
}

/** Odczytuje ramkę tekstową; zwraca null dla nieznanej lub uszkodzonej. */
export function odczytajRamke(tekst: string): RamkaSerwera | null {
  try {
    const dane: unknown = JSON.parse(tekst);
    if (!dane || typeof dane !== "object" || typeof (dane as { typ?: unknown }).typ !== "string") return null;
    const typ = (dane as { typ: string }).typ;
    return typ === "gotowe" || typ === "koniec" || typ === "blad" || typ === "pong" ? (dane as RamkaSerwera) : null;
  } catch {
    return null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
