// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/engine-code.ts
// Responsibility:   Implements engine-code.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wybór silnika edytora kodu: na komputerze Monaco, na telefonie CodeMirror 6;
// przełączniki w edytorze i w Ustawieniach zapamiętują wybór w localStorage (bez niego widok działa tak samo).

import { useSyncExternalStore } from "react";

export type SilnikKodu = "monaco" | "codemirror";

const KLUCZ = "nexus-silnik-kodu";

/** Komputer: szeroki ekran i wskaźnik precyzyjny (mysz). Telefon i tablet dostają lekki edytor. */
export function domyslnySilnik(): SilnikKodu {
  try {
    return globalThis.matchMedia?.("(min-width: 768px) and (pointer: fine)").matches ? "monaco" : "codemirror";
  } catch {
    return "codemirror";
  }
}

export function odczytajSilnik(): SilnikKodu {
  try {
    const zapisany = localStorage.getItem(KLUCZ);
    if (zapisany === "monaco" || zapisany === "codemirror") return zapisany;
  } catch {
    /* pamięć przeglądarki niedostępna – zostaje wybór domyślny */
  }
  return domyslnySilnik();
}

/** Wspólny magazyn: zmiana z jednego miejsca (edytor, Ustawienia, druga karta) widoczna jest we wszystkich. */
const sluchacze = new Set<() => void>();
/** Ostatni wybór z tej karty i to, czy trafił do pamięci przeglądarki. */
let biezacy: SilnikKodu | null = null;
let niezapisany = false;

export function zapamietajSilnik(silnik: SilnikKodu): void {
  biezacy = silnik;
  try {
    localStorage.setItem(KLUCZ, silnik);
    niezapisany = false;
  } catch {
    /* zapis odrzucony (tryb prywatny, brak miejsca): wybór obowiązuje w tej karcie do przeładowania */
    niezapisany = true;
  }
  sluchacze.forEach((sluchacz) => sluchacz());
}

/** Aktualny wybór; gdy zapis się nie powiódł albo pamięć jest zablokowana, obowiązuje wybór z tej karty. */
function zdjecieSilnika(): SilnikKodu {
  if (niezapisany && biezacy) return biezacy;
  try {
    const zapisany = localStorage.getItem(KLUCZ);
    return zapisany === "monaco" || zapisany === "codemirror" ? zapisany : domyslnySilnik();
  } catch {
    return biezacy ?? domyslnySilnik();
  }
}

function subskrybuj(sluchacz: () => void): () => void {
  sluchacze.add(sluchacz);
  const naStorage = (zdarzenie: StorageEvent) => {
    if (zdarzenie.key === KLUCZ || zdarzenie.key === null) {
      niezapisany = false;
      sluchacz();
    }
  };
  window.addEventListener("storage", naStorage);
  return () => {
    sluchacze.delete(sluchacz);
    window.removeEventListener("storage", naStorage);
  };
}

export function useSilnikKodu(): [SilnikKodu, (silnik: SilnikKodu) => void] {
  const silnik = useSyncExternalStore(subskrybuj, zdjecieSilnika, domyslnySilnik);
  return [silnik, zapamietajSilnik];
}

/** Opcje listy wyboru silnika (edytor i Ustawienia). */
export const OPCJE_SILNIKA: Array<{ value: SilnikKodu; label: string; description: string }> = [
  { value: "monaco", label: "Rozbudowany", description: "Jak w edytorach na komputerze. Wymaga myszy i szerokiego ekranu." },
  { value: "codemirror", label: "Lekki", description: "Szybki i oszczędny, dobry na telefonie." },
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
