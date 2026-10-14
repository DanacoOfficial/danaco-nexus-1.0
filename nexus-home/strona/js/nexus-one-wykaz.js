const ADRES_WYKAZU = "pobieranie/nexus-one.json";

/** Wersje Nexus One z wykazu pobrań; przy braku wykazu albo błędzie pusta lista. */
export async function wczytajWykaz() {
  try {
    const odpowiedz = await fetch(ADRES_WYKAZU, { headers: { Accept: "application/json" } });
    if (!odpowiedz.ok) return [];
    const dane = await odpowiedz.json();
    return Array.isArray(dane.wersje) ? dane.wersje : [];
  } catch {
    return [];
  }
}
