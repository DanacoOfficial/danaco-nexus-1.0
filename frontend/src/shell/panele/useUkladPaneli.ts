// Stan układu paneli z zapisem w localStorage.
//
// Dane witryny bywają zablokowane (tryb prywatny, wyłączone ciasteczka, pełny magazyn),
// a wartość mogła zostać zapisana starszą wersją albo ręcznie. Każdy dostęp jest więc
// w try/catch, a odczyt przechodzi walidację; przy niepowodzeniu obowiązuje układ domyślny.

import { useCallback, useEffect, useMemo, useReducer } from "react";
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
