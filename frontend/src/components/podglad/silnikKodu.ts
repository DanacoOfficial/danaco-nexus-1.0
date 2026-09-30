// Wybór silnika edytora kodu (decyzja 2.6): na komputerze Monaco, na telefonie CodeMirror 6;
// przełącznik w oknie zapamiętuje wybór w localStorage (bez niego widok działa tak samo).

import { useCallback, useState } from "react";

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

export function zapamietajSilnik(silnik: SilnikKodu): void {
  try {
    localStorage.setItem(KLUCZ, silnik);
  } catch {
    /* jw. */
  }
}

export function useSilnikKodu(): [SilnikKodu, (silnik: SilnikKodu) => void] {
  const [silnik, ustaw] = useState<SilnikKodu>(odczytajSilnik);
  const zmien = useCallback((nowy: SilnikKodu) => {
    zapamietajSilnik(nowy);
    ustaw(nowy);
  }, []);
  return [silnik, zmien];
}
