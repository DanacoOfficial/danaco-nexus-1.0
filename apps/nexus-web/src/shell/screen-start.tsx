// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/screen-start.tsx
// Responsibility:   Implements screen-start.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ekran uruchomienia aplikacji: nagranie z pakietu motion/start zamiast pustego tła.
//
// Zanim powłoka wie, czy ktoś jest zalogowany, okno stało puste — zwłaszcza w wersji
// zainstalowanej wyglądało to na zawieszenie. Pakiet ruchu ma na tę chwilę gotowe
// ujęcia (osobne dla komputera i telefonu, osobne dla motywu jasnego i ciemnego).

import { NagranieStartu, ograniczonyRuch, type IdStartu } from "../motion";

/** Ujęcie dobrane do urządzenia i motywu; krótkie warianty dla wejścia bez oczekiwania. */
export function nazwaUruchomienia(krotkie = false): IdStartu {
  const telefon = typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches;
  const jasny = typeof document !== "undefined" && !document.documentElement.classList.contains("dark");
  if (krotkie) return telefon ? "uruchomienie-krotkie-telefon-ciemny" : "uruchomienie-krotkie-komputer-ciemny";
  if (telefon) return jasny ? "uruchomienie-telefon-jasny" : "uruchomienie-telefon-ciemny";
  return jasny ? "uruchomienie-komputer-jasny" : "uruchomienie-komputer-ciemny";
}

export function EkranStartowy({ krotkie = false }: { krotkie?: boolean }) {
  if (ograniczonyRuch()) return <div className="h-full bg-app" />;
  return (
    <div className="flex h-full items-center justify-center overflow-hidden bg-app">
      <NagranieStartu nazwa={nazwaUruchomienia(krotkie)} petla className="size-full object-cover" />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
