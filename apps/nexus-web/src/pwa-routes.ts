// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/pwa-routes.ts
// Responsibility:   Implements pwa-routes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Adresy, które service worker oddaje sieci zamiast powłoki aplikacji (`navigateFallbackDenylist`).
//
// Worker dopasowuje `pathname + search` nawigacji. Serwer podaje prerender dla adresów z mapy witryny
// (`/`, `/portal`, `/portal/**`) wszędzie, gdzie adres nie niesie parametru z `PARAMETRY_POWLOKI`
// (`backend/nexus/api/markers.py`); worker z powłoką w tych miejscach pokazywałby powracającemu
// gościowi pustą stronę do czasu uruchomienia skryptu. Trasy aplikacji (`/czat`, `/c/<uuid>`, `/m/<id>`,
// `/start`, `/zaloguj`, `/?source=…`) zostają w powłoce i działają bez sieci.
// Opis wykazu: `tools/nexus/seo/README.md`, sekcja o service workerze.

/** Parametry, z którymi serwer podaje powłokę zamiast prerenderu (lustro `PARAMETRY_POWLOKI` z serwera). */
export const PARAMETRY_POWLOKI = ["widok", "source", "share", "tekst", "next"] as const;

const KORZEN_BEZ_PARAMETROW_POWLOKI = new RegExp(
  `^\\/(?:\\?(?!(?:.*&)?(?:${PARAMETRY_POWLOKI.join("|")})=).*)?$`,
);

export const NAWIGACJA_POZA_POWLOKA: RegExp[] = [
  // Instalatory i panel osadzany (inne nagłówki ramki) zawsze z sieci, nie z pamięci podręcznej.
  /^\/api\//,
  /^\/share-target/,
  /^\/download(\/|$)/,
  /[?&]widok=panel/,
  /^\/s\//,
  // Kanały dla wyszukiwarek: bez tego przejście pod /sitemap.xml zwracałoby powłokę aplikacji.
  /^\/robots\.txt$/,
  /^\/sitemap\.xml$/,
  // Portal w całości (strony z prerenderu, kanały /portal/atom.xml i /portal/rss.xml, dawne adresy kont).
  /^\/portal(?:[/?]|$)/,
  // Strona produktu pod „/”; „/?source=pwa” i inne wejścia do aplikacji zostają w powłoce.
  KORZEN_BEZ_PARAMETROW_POWLOKI,
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
