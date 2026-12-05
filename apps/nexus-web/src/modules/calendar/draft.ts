// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/calendar/draft.ts
// Responsibility:   Implements draft.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Szkic wydarzenia z adresu /m/kalendarz?nowe=1&tytul=…&opis=… (akcja „Dodaj do kalendarza” z Nexus One).
// Parametry pochodzą z cudzej strony: trafiają tylko do formularza, który użytkownik zatwierdza sam.

export const MAX_TYTUL = 200;
export const MAX_OPIS = 2000;
const PARAMETRY = ["nowe", "tytul", "opis"];

export interface SzkicWydarzenia {
  summary: string;
  description: string;
}

// Znaki sterujące i znaczniki kierunku tekstu mogłyby ukryć treść w polu; koniec wiersza zostaje.
function niedozwolony(znak: string): boolean {
  const kod = znak.codePointAt(0) ?? 0;
  if (kod === 0x0a) return false;
  const sterujacy = kod < 0x20 || (kod >= 0x7f && kod <= 0x9f);
  return sterujacy || (kod >= 0x202a && kod <= 0x202e) || (kod >= 0x2066 && kod <= 0x2069);
}

function oczysc(wartosc: string | null, limit: number): string {
  const znaki = Array.from(wartosc ?? "").filter((znak) => !niedozwolony(znak));
  return znaki.slice(0, limit).join("").trim();
}

export function szkicZAdresu(search: string): SzkicWydarzenia | null {
  const parametry = new URLSearchParams(search);
  if (parametry.get("nowe") !== "1") return null;
  return { summary: oczysc(parametry.get("tytul"), MAX_TYTUL), description: oczysc(parametry.get("opis"), MAX_OPIS) };
}

export function adresBezSzkicu(sciezka: string, search: string, hash: string): string {
  const parametry = new URLSearchParams(search);
  for (const nazwa of PARAMETRY) parametry.delete(nazwa);
  const reszta = parametry.toString();
  return `${sciezka}${reszta ? `?${reszta}` : ""}${hash}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
