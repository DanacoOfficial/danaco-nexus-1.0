// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/scripts/install-axe.mjs
// Responsibility:   Implements install-axe.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Kopiuje axe-core do katalogu publicznego jako zasób statyczny podawany ramce podglądu WWW.
// Plik ładuje na żądanie skrypt narzedzia.js; nie wchodzi do głównego pakietu ani do pamięci powłoki.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const korzen = join(dirname(fileURLToPath(import.meta.url)), "..");
const zrodlo = createRequire(join(korzen, "package.json")).resolve("axe-core/axe.min.js");
const cel = join(korzen, "public", "preview", "axe.min.js");
mkdirSync(dirname(cel), { recursive: true });
copyFileSync(zrodlo, cel);
console.log(`axe-core -> ${cel}`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
