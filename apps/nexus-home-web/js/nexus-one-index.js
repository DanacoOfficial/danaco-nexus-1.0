// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/nexus-one-index.js
// Responsibility:   Implements nexus-one-index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const ADRES_WYKAZU = "download/nexus-one.json";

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
