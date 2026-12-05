// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/data/inflection.ts
// Responsibility:   Implements inflection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Liczebnik z rzeczownikiem w polskiej odmianie: 1 narzędzie, 2–4 narzędzia (także 22–24, 82…),
 * 5–21 i pozostałe narzędzi. Liczba narzędzi rośnie z rejestrem, więc tekst nie może mieć formy na sztywno
 * („82 narzędzi” zatrzymał kontrolę wydań w LanguageTool).
 */
export function odmiana(liczba: number, jeden: string, kilka: string, wiele: string): string {
  if (liczba === 1) return jeden;
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  return jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? kilka : wiele;
}

/** „82 narzędzia”, „85 narzędzi”. */
export function liczbaNarzedzi(liczba: number): string {
  return `${liczba} ${odmiana(liczba, "narzędzie", "narzędzia", "narzędzi")}`;
}

/** „w 15 dziedzinach”, „w 1 dziedzinie” — miejscownik po „w” jest jeden dla każdej liczby większej od 1. */
export function wDziedzinach(liczba: number): string {
  return `w ${liczba} ${liczba === 1 ? "dziedzinie" : "dziedzinach"}`;
}

/** „ponad 1200 programów” — liczba programów serwera jest zaokrąglona w dół do setek (`data/tools.ts`). */
export function ponadProgramow(liczba: number): string {
  return `ponad ${liczba} ${odmiana(liczba, "program", "programy", "programów")}`;
}

/** Tekst z wielką pierwszą literą — dla wyrażeń, które otwierają zdanie. */
export function zWielkiej(tekst: string): string {
  return tekst.charAt(0).toLocaleUpperCase("pl-PL") + tekst.slice(1);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
