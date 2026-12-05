// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/address-public.ts
// Responsibility:   Implements address-public.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Adres publiczny, z którego budujemy adresy kanoniczne i og:url.
//
// Strona produktu i portal mają adres kanoniczny nexus.danaco-nexus.pl, a ta sama aplikacja działa
// też pod app.danaco-nexus.pl (poza indeksem) i — w przedsionku — pod test-app.danaco-nexus.pl.
// Adres kanoniczny liczony z `window.location.origin` wskazywałby wtedy host aplikacji, więc
// wyszukiwarka dostałaby drugą kopię portalu. Na każdym hoście domeny adresy kanoniczne wskazują
// stronę produktu; poza nią (serwer deweloperski, testy) zostaje adres bieżący.

export const ADRES_PUBLICZNY = "https://nexus.danaco-nexus.pl";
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
