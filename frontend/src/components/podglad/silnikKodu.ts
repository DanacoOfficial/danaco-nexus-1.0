// Wybór silnika edytora kodu (decyzja 2.6): na komputerze Monaco, na telefonie CodeMirror 6;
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
let biezacy: SilnikKodu | null = null;

export function zapamietajSilnik(silnik: SilnikKodu): void {
  try {
    localStorage.setItem(KLUCZ, silnik);
  } catch {
    /* pamięć przeglądarki niedostępna – wybór obowiązuje do przeładowania */
  }
  biezacy = silnik;
  sluchacze.forEach((sluchacz) => sluchacz());
}

/** Aktualny wybór; przy zablokowanej pamięci przeglądarki obowiązuje ostatni wybór z tej karty. */
function zdjecieSilnika(): SilnikKodu {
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
    if (zdarzenie.key === KLUCZ || zdarzenie.key === null) sluchacz();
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
