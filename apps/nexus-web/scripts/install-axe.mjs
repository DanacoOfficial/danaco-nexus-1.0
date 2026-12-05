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
