// Adres publiczny, z którego budujemy adresy kanoniczne i og:url.
//
// Po rozdziale witryny i aplikacji (docs/PLAN-ROZDZIALU.md w repozytorium witryny) ta sama
// aplikacja działa pod app.danaco-nexus.pl i — w przedsionku — pod test-app.danaco-nexus.pl.
// Adres kanoniczny liczony z `window.location.origin` wskazywałby wtedy host aplikacji,
// więc wyszukiwarka dostałaby drugą, samodzielną kopię portalu. Na każdym hoście domeny
// produktu adresy kanoniczne wskazują domenę główną; poza nią (serwer deweloperski, testy)
// zostaje adres bieżący.

export const ADRES_PUBLICZNY = "https://danaco-nexus.pl";
const DOMENA = "danaco-nexus.pl";

/** Podstawa adresów kanonicznych dla bieżącego hosta. */
export function podstawaAdresow(): string {
  if (typeof window === "undefined") return ADRES_PUBLICZNY;
  const host = window.location.hostname;
  return host === DOMENA || host.endsWith(`.${DOMENA}`) ? ADRES_PUBLICZNY : window.location.origin;
}

/** Pełny adres ścieżki na domenie publicznej produktu. */
export function adresBezwzgledny(sciezka: string): string {
  return new URL(sciezka, podstawaAdresow()).toString();
}
