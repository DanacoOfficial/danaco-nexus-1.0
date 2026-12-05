// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/layout-project.ts
// Responsibility:   Implements layout-project.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Układ projektu Kodu zapamiętany w przeglądarce: otwarty plik, zakładka, podział okna i sesje.
// Pamięć jest wygodą jednego widza – bez niej (tryb prywatny, zablokowane dane) ekran działa tak samo.

export interface UkladProjektu {
  /** Ścieżka otwartego pliku; null – plik zamknięty świadomie (nie wraca opis projektu). */
  plik?: string | null;
  zakladka?: string;
  podzial?: boolean;
  sesjaA?: string;
  sesjaB?: string;
  /** Ostatnia sesja otwarta w panelu okna roboczego; „Otwórz sesję” wraca do niej. */
  sesjaPanelu?: string;
  /** Rozwinięte katalogi drzewa (ścieżki względne). */
  katalogi?: string[];
}

const przedrostek = "nexus.kod.uklad.";

const tekstowe = (wartosc: unknown): string | undefined => (typeof wartosc === "string" && wartosc ? wartosc : undefined);

export function wczytajUklad(projekt: string): UkladProjektu {
  try {
    const surowy = window.localStorage.getItem(przedrostek + projekt);
    if (!surowy) return {};
    const dane = JSON.parse(surowy) as Record<string, unknown>;
    if (!dane || typeof dane !== "object") return {};
    return {
      plik: dane.plik === null ? null : tekstowe(dane.plik),
      zakladka: tekstowe(dane.zakladka),
      podzial: typeof dane.podzial === "boolean" ? dane.podzial : undefined,
      sesjaA: tekstowe(dane.sesjaA),
      sesjaB: tekstowe(dane.sesjaB),
      sesjaPanelu: tekstowe(dane.sesjaPanelu),
      katalogi: Array.isArray(dane.katalogi) ? dane.katalogi.filter((wpis): wpis is string => typeof wpis === "string") : undefined,
    };
  } catch {
    return {};
  }
}

/** Dopisuje wskazane pola do układu projektu (pozostałe zostają). */
export function zapiszUklad(projekt: string, zmiany: UkladProjektu): void {
  try {
    const nowy = { ...wczytajUklad(projekt), ...zmiany };
    window.localStorage.setItem(przedrostek + projekt, JSON.stringify(nowy));
  } catch {
    // Brak dostępu do pamięci przeglądarki – układ nie jest zapamiętywany.
  }
}

export function usunUklad(projekt: string): void {
  try {
    window.localStorage.removeItem(przedrostek + projekt);
  } catch {
    // patrz wyżej
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
