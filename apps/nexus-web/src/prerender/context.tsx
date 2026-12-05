// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/prerender/context.tsx
// Responsibility:   Implements context.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Dane początkowe prerenderu: kontekst wspólny dla serwera (budowa strony) i przeglądarki
// (hydratacja). Serwer zbiera dane strony i znaczniki nagłówka, przeglądarka odczytuje je
// z `<script type="application/json" id="dane-poczatkowe">` i rysuje ten sam drzewo.

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

/** Dane wypełnione przez prerender; klucze zasobów są tymi samymi, których używa `useZasob`. */
export interface DanePoczatkowe {
  /** Adres strony, dla której wykonano prerender. */
  sciezka: string;
  zasoby: Record<string, unknown>;
}

/** Zbieracz działa wyłącznie po stronie serwera: zapisuje, czego strona chce i co ustawia w nagłówku. */
export interface Zbieracz {
  zasob(klucz: string, pobierz: () => Promise<unknown>): void;
  glowa(dane: unknown): void;
}

interface Wartosc {
  dane: DanePoczatkowe | null;
  zbieracz: Zbieracz | null;
}

const Kontekst = createContext<Wartosc>({ dane: null, zbieracz: null });

export const IDENTYFIKATOR_DANYCH = "dane-poczatkowe";

export function DostawcaDanych({
  dane,
  zbieracz = null,
  children,
}: {
  dane: DanePoczatkowe | null;
  zbieracz?: Zbieracz | null;
  children: ReactNode;
}) {
  return <Kontekst.Provider value={{ dane, zbieracz }}>{children}</Kontekst.Provider>;
}

/**
 * Dane początkowe zasobu o kluczu `klucz`. Serwer przy braku danych zapisuje w zbieraczu, czym je
 * pobrać (kolejny przebieg renderu dostaje już wynik). Wartość jest zwracana wyłącznie z danych
 * prerenderu; `zuzyj` usuwa ją po pierwszym użyciu, żeby późniejsze wejście na tę samą stronę
 * pobrało świeżą treść.
 */
export function useDanePoczatkowe<T>(
  klucz: string,
  pobierz: () => Promise<T>,
): { dane: T | undefined; zuzyj: () => void } {
  const { dane, zbieracz } = useContext(Kontekst);
  const zasoby = dane?.zasoby;
  // Klucz z wartością `null` to zasób, którego prerender nie dostał (treść zapasowa): serwer nie
  // prosi o niego ponownie, a oba rendery startują bez danych.
  const jest = zasoby !== undefined && klucz in zasoby;
  if (!jest) zbieracz?.zasob(klucz, pobierz);
  return {
    dane: jest && zasoby[klucz] !== null ? (zasoby[klucz] as T) : undefined,
    zuzyj: () => {
      if (zasoby) delete zasoby[klucz];
    },
  };
}

/** Zbieracz znaczników nagłówka strony (tylko na serwerze); w przeglądarce `null`. */
export function useZbieraczGlowy(): ((dane: unknown) => void) | null {
  const { zbieracz } = useContext(Kontekst);
  return zbieracz ? (dane) => zbieracz.glowa(dane) : null;
}

/** Adres strony znany z prerenderu (dla komponentów, które w przeglądarce czytają `window.location`). */
export function useAdresPrerenderu(): string | null {
  return useContext(Kontekst).dane?.sciezka ?? null;
}

const bezSubskrypcji = () => () => undefined;

/**
 * Czy bieżący render pochodzi z prerenderu: na serwerze i w pierwszym renderze hydratacji `true`,
 * w zwykłym renderze przeglądarki `false`. Po hydratacji React rysuje komponent jeszcze raz
 * z wartością przeglądarki, więc stan zależny od przeglądarki nie rozjeżdża się z HTML-em serwera.
 */
export function useRenderZPrerenderu(): boolean {
  return useSyncExternalStore(bezSubskrypcji, () => false, () => true);
}

/** Odczytuje dane początkowe z dokumentu; `null`, gdy strony nie wygenerował prerender. */
export function wczytajDanePoczatkowe(dokument: Document = document): DanePoczatkowe | null {
  const wezel = dokument.getElementById(IDENTYFIKATOR_DANYCH);
  if (!wezel?.textContent) return null;
  try {
    const dane = JSON.parse(wezel.textContent) as DanePoczatkowe;
    return dane && typeof dane.sciezka === "string" && dane.zasoby ? dane : null;
  } catch {
    return null;
  }
}

/** Zapis danych do znacznika `<script>`: `<` zamieniony, żeby treść nie zamknęła znacznika. */
export function zapiszDanePoczatkowe(dane: DanePoczatkowe): string {
  const json = JSON.stringify(dane)
    .split("<")
    .join("\\u003c")
    .split(String.fromCharCode(0x2028))
    .join("\\u2028")
    .split(String.fromCharCode(0x2029))
    .join("\\u2029");
  return `<script type="application/json" id="${IDENTYFIKATOR_DANYCH}">${json}</script>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
