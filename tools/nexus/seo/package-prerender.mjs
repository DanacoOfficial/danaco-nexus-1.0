// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus/seo/package-prerender.mjs
// Responsibility:   Implements package-prerender.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Kopiuje do wydania pakiety, których potrzebuje prerender po publikacji materiału
// (frontend/scripts/prerender.ts i pakiet dist-ssr): jsdom, react, react-dom, dompurify, marked
// wraz z zależnościami. Wydanie nie ma pełnego node_modules (waży ok. 450 MB), a te pakiety to ok. 30 MB.
//
//   node tools/nexus/seo/package-prerender.mjs <katalog frontendu> <katalog docelowy node_modules>

import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const KORZENIE = ["jsdom", "react", "react-dom", "dompurify", "marked"];

const [frontend, cel] = process.argv.slice(2).map((sciezka) => resolve(sciezka));
if (!frontend || !cel) {
  console.error("użycie: package-prerender.mjs <katalog frontendu> <katalog docelowy node_modules>");
  process.exit(2);
}
const zrodlo = join(frontend, "node_modules");

/** Katalog pakietu `nazwa` widziany z katalogu `od` (jak rozwiązuje go Node: w górę po node_modules). */
function znajdz(nazwa, od) {
  for (let katalog = od; ; katalog = dirname(katalog)) {
    const kandydat = join(katalog, "node_modules", nazwa);
    if (existsSync(join(kandydat, "package.json"))) return kandydat;
    if (dirname(katalog) === katalog) return null;
  }
}

const zebrane = new Set();
function zbierz(nazwa, od, wymagany) {
  const katalog = znajdz(nazwa, od);
  if (!katalog) {
    if (wymagany) throw new Error(`brak pakietu ${nazwa} w ${zrodlo} (npm ci)`);
    return;
  }
  if (zebrane.has(katalog)) return;
  zebrane.add(katalog);
  const opis = JSON.parse(readFileSync(join(katalog, "package.json"), "utf-8"));
  for (const zaleznosc of Object.keys({ ...opis.dependencies, ...opis.optionalDependencies, ...opis.peerDependencies })) {
    zbierz(zaleznosc, katalog, false);
  }
}

for (const nazwa of KORZENIE) zbierz(nazwa, frontend, true);

for (const katalog of zebrane) {
  const miejsce = join(cel, relative(zrodlo, katalog));
  mkdirSync(dirname(miejsce), { recursive: true });
  cpSync(katalog, miejsce, { recursive: true, dereference: true });
}
console.log(`pakiet prerenderu: ${zebrane.size} pakietów -> ${cel}`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
