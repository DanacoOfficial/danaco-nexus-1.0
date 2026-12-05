// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/version.js
// Responsibility:   Implements version.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
