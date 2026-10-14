'use strict';

const TIMEOUT_MS = 10_000;

/** Odpowiedź serwera o wersji minimalnej albo `null` (serwer milczy lub nie zna punktu). */
async function sprawdzWersje({ serverUrl, version, fetchImpl = fetch }) {
  const adres = new URL('/api/klienci/wersja-minimalna', serverUrl);
  adres.searchParams.set('klient', 'desktop');
  adres.searchParams.set('wersja', version);
  try {
    const odpowiedz = await fetchImpl(adres, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'application/json' } });
    if (!odpowiedz.ok) return null;
    const dane = await odpowiedz.json();
    return typeof dane.wymagana_aktualizacja === 'boolean' ? dane : null;
  } catch {
    return null;
  }
}

module.exports = { sprawdzWersje };
