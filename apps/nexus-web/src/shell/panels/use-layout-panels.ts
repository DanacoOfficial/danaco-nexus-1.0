// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/use-layout-panels.ts
// Responsibility:   Implements use-layout-panels.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Stan układu paneli z zapisem w localStorage.
//
// Dane witryny bywają zablokowane (tryb prywatny, wyłączone ciasteczka, pełny magazyn),
// a wartość mogła zostać zapisana starszą wersją albo ręcznie. Każdy dostęp jest więc
// w try/catch, a odczyt przechodzi walidację; przy niepowodzeniu obowiązuje układ domyślny.

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  reduktorUkladu,
  ukladDomyslny,
  walidujUklad,
  type AkcjaUkladu,
  type IndeksPanelu,
  type UkladPaneli,
  type ZawartoscPanelu,
} from "./model";

export const KLUCZ_UKLADU_PANELI = "nexus-uklad-paneli:v1";

export function odczytajUklad(): UkladPaneli | null {
  try {
    const surowy = window.localStorage.getItem(KLUCZ_UKLADU_PANELI);
    if (!surowy) return null;
    return walidujUklad(JSON.parse(surowy));
  } catch {
    return null;
  }
}

export function zapiszUklad(uklad: UkladPaneli): void {
  try {
    window.localStorage.setItem(KLUCZ_UKLADU_PANELI, JSON.stringify(uklad));
  } catch {
    // Zablokowany albo pełny magazyn: układ działa dalej, tylko nie przetrwa przeładowania.
  }
}

/** Wylogowanie: układ niesie identyfikatory rozmów i nazwy plików, więc nie zostaje dla następnej osoby. */
export function zapomnijUklad(): void {
  try {
    window.localStorage.removeItem(KLUCZ_UKLADU_PANELI);
  } catch {
    // Bez dostępu do magazynu nie ma też zapisanego układu.
  }
}

export interface UkladPaneliApi {
  uklad: UkladPaneli;
  dispatch: (akcja: AkcjaUkladu) => void;
  otworzObok: (zawartosc: ZawartoscPanelu) => void;
  zamknij: (indeks: IndeksPanelu) => void;
  zamien: () => void;
  ustawProporcje: (wartosc: number, min?: number, max?: number) => void;
  przeniesFokus: (cel: IndeksPanelu | "lewo" | "prawo") => void;
  podmienZawartosc: (indeks: IndeksPanelu, zawartosc: ZawartoscPanelu, wymus?: boolean) => void;
  przypnij: (indeks: IndeksPanelu, przypiety?: boolean) => void;
}

/**
 * `domyslna` – zawartość jedynego panelu, gdy nic nie zapisano. `poczatkowy` (np. z adresu
 * `?obok=`) ma pierwszeństwo przed zapisem.
 */
export function useUkladPaneli(domyslna: ZawartoscPanelu, poczatkowy?: UkladPaneli | null): UkladPaneliApi {
  const [uklad, dispatch] = useReducer(reduktorUkladu, undefined, () => poczatkowy ?? odczytajUklad() ?? ukladDomyslny(domyslna));

  useEffect(() => {
    zapiszUklad(uklad);
  }, [uklad]);

  const otworzObok = useCallback((zawartosc: ZawartoscPanelu) => dispatch({ typ: "otworz-obok", zawartosc }), []);
  const zamknij = useCallback((indeks: IndeksPanelu) => dispatch({ typ: "zamknij", indeks }), []);
  const zamien = useCallback(() => dispatch({ typ: "zamien" }), []);
  const ustawProporcje = useCallback(
    (wartosc: number, min?: number, max?: number) => dispatch({ typ: "ustaw-proporcje", wartosc, min, max }),
    [],
  );
  const przeniesFokus = useCallback((cel: IndeksPanelu | "lewo" | "prawo") => dispatch({ typ: "przenies-fokus", cel }), []);
  const podmienZawartosc = useCallback(
    (indeks: IndeksPanelu, zawartosc: ZawartoscPanelu, wymus?: boolean) =>
      dispatch({ typ: "podmien-zawartosc", indeks, zawartosc, wymus }),
    [],
  );
  const przypnij = useCallback((indeks: IndeksPanelu, przypiety?: boolean) => dispatch({ typ: "przypnij", indeks, przypiety }), []);

  return useMemo(
    () => ({ uklad, dispatch, otworzObok, zamknij, zamien, ustawProporcje, przeniesFokus, podmienZawartosc, przypnij }),
    [uklad, otworzObok, zamknij, zamien, ustawProporcje, przeniesFokus, podmienZawartosc, przypnij],
  );
}

interface SkrotyPaneli {
  /** Ctrl+\ (na macOS ⌘+\): podział okna. */
  podziel: () => void;
  /** Ctrl+Alt+← / Ctrl+Alt+→: fokus na panelu po lewej albo po prawej. */
  fokus: (kierunek: "lewo" | "prawo") => void;
}

/** Skróty okna z panelami; pokazywane w interfejsie są dokładnie te, które tu obsługuje kod. */
export function useSkrotyPaneli({ podziel, fokus }: SkrotyPaneli): void {
  const uchwyt = useRef({ podziel, fokus });
  uchwyt.current = { podziel, fokus };
  useEffect(() => {
    const naKlawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.defaultPrevented) return;
      const dowodzenie = zdarzenie.ctrlKey || zdarzenie.metaKey;
      if (!dowodzenie) return;
      if (zdarzenie.key === "\\" && !zdarzenie.altKey && !zdarzenie.shiftKey) {
        zdarzenie.preventDefault();
        uchwyt.current.podziel();
      } else if (zdarzenie.altKey && (zdarzenie.key === "ArrowLeft" || zdarzenie.key === "ArrowRight")) {
        zdarzenie.preventDefault();
        uchwyt.current.fokus(zdarzenie.key === "ArrowLeft" ? "lewo" : "prawo");
      }
    };
    window.addEventListener("keydown", naKlawisz);
    return () => window.removeEventListener("keydown", naKlawisz);
  }, []);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
