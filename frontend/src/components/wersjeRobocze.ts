// Wersje robocze pola wiadomości według rozmowy: tekst nie ginie przy „Zamień panele” ani przy podmianie
// rozmowy w panelu i powrocie. Pamięć modułu żyje do przeładowania strony; wpis znika po wysłaniu.

const wersje = new Map<string, string>();

const PREFIKS_NOWEJ = "nowa:";

/** Klucz wersji roboczej: identyfikator rozmowy, a dla nowej rozmowy – numer panelu. */
export function kluczWersji(rozmowa: string | null, panel: number): string {
  return rozmowa ? `rozmowa:${rozmowa}` : `${PREFIKS_NOWEJ}${panel}`;
}

/** Zapamiętuje tekst pod kluczem; pusty tekst usuwa wpis. */
export function zapamietajWersje(klucz: string, tekst: string): void {
  if (tekst.trim()) wersje.set(klucz, tekst);
  else wersje.delete(klucz);
}

export function zapomnijWersje(klucz: string): void {
  wersje.delete(klucz);
}

/**
 * Oddaje zapamiętaną wersję i ją usuwa (przejmuje ją odbierający panel). Nowa rozmowa nie ma
 * własnego identyfikatora, więc gdy panel o tym numerze nic nie ma, przejmuje wersję nowej rozmowy
 * z innego numeru – tak wersja idzie za panelem przy zamianie paneli.
 */
export function przejmijWersje(klucz: string): string {
  let znaleziony = wersje.has(klucz) ? klucz : null;
  if (znaleziony === null && klucz.startsWith(PREFIKS_NOWEJ)) {
    znaleziony = [...wersje.keys()].find((k) => k.startsWith(PREFIKS_NOWEJ)) ?? null;
  }
  if (znaleziony === null) return "";
  const tekst = wersje.get(znaleziony) ?? "";
  wersje.delete(znaleziony);
  return tekst;
}

/** Tylko dla testów. */
export function wyczyscWersje(): void {
  wersje.clear();
}
