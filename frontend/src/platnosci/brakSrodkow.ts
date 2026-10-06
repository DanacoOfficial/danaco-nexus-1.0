// Odmowa 402 z braku środków (nagłówek `X-Nexus-Odmowa`) i przejście do dokupienia dostępu
// albo zmiany planu. Inne odmowy 402 (limity planu) nagłówka nie mają.

import { createContext, useContext } from "react";

export const NAGLOWEK_ODMOWY = "X-Nexus-Odmowa";
export const ODMOWA_BRAK_SRODKOW = "brak-srodkow";

const komunikaty = new Set<string>();

export function oznaczBrakSrodkow(komunikat: string): void {
  if (komunikat) komunikaty.add(komunikat);
}

export function czyBrakSrodkow(komunikat: string): boolean {
  return komunikaty.has(komunikat);
}

export function odpowiedzBrakuSrodkow(response: Response): boolean {
  return response.status === 402 && response.headers?.get(NAGLOWEK_ODMOWY) === ODMOWA_BRAK_SRODKOW;
}

/** Zakładka modułu „Twój plan”: „subskrypcja” ma przedłużenie dostępu, „plany” zmianę planu. */
export type WidokPlanu = "subskrypcja" | "plany";

const ZDARZENIE_WIDOKU = "nexus:widok-planu";
let zadanyWidok: WidokPlanu | null = null;

export function zadajWidokPlanu(widok: WidokPlanu): void {
  zadanyWidok = widok;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(ZDARZENIE_WIDOKU, { detail: widok }));
}

export function odbierzWidokPlanu(): WidokPlanu | null {
  const widok = zadanyWidok;
  zadanyWidok = null;
  return widok;
}

export function nasluchujWidokuPlanu(naZmiane: (widok: WidokPlanu) => void): () => void {
  const obsluga = (zdarzenie: Event) => {
    zadanyWidok = null;
    naZmiane((zdarzenie as CustomEvent<WidokPlanu>).detail);
  };
  window.addEventListener(ZDARZENIE_WIDOKU, obsluga);
  return () => window.removeEventListener(ZDARZENIE_WIDOKU, obsluga);
}

export function widokZAdresu(zapytanie: string): WidokPlanu | null {
  const widok = new URLSearchParams(zapytanie).get("widok");
  return widok === "plany" || widok === "subskrypcja" ? widok : null;
}

export function adresPlanu(widok: WidokPlanu): string {
  return `/m/platnosci?widok=${widok}`;
}

/** Poza oknem roboczym (panel rozszerzenia) moduł otwiera się w nowej karcie. */
export const OtwieraniePlanu = createContext<((widok: WidokPlanu) => void) | null>(null);

export function useOtwieraniePlanu(): (widok: WidokPlanu) => void {
  const otworz = useContext(OtwieraniePlanu);
  return otworz ?? ((widok) => window.open(adresPlanu(widok), "_blank", "noopener"));
}
