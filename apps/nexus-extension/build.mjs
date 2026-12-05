// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-extension/build.mjs
// Responsibility:   Implements build.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Budowa rozszerzenia: katalog rozpakowany + paczka ZIP.
//
//   node build.mjs [katalog-wyjściowy]
//
// Domyślnie: <repozytorium>/.tmp/rozszerzenie/out/ (nexus-rozszerzenie/ i nexus-rozszerzenie.zip).
// Wersja pochodzi z manifest.json, a w kontroli wydań z DANACO_NEXUS_1_VERSION i DANACO_NEXUS_1_VERSION_DESCRIPTION
// (tools/nexus/release-checks/clients.sh); ikony z pakietu marki (logo/pwa).

import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const KATALOG = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(KATALOG, "..");
const WYJSCIE = resolve(process.argv[2] ?? process.env.DANACO_NEXUS_1_EXTENSION_OUT ?? join(REPO, ".tmp", "rozszerzenie", "out"));
const NAZWA = "nexus-rozszerzenie";
const CEL = join(WYJSCIE, NAZWA);

const manifest = JSON.parse(readFileSync(join(KATALOG, "manifest.json"), "utf8"));
// Wersja z wydania (tools/nexus/release-checks/clients.sh) trafia wyłącznie do kopii w katalogu wyjściowym —
// źródłowy manifest.json zostaje bez zmian, więc budowa nie brudzi drzewa roboczego.
if (process.env.DANACO_NEXUS_1_VERSION) manifest.version = process.env.DANACO_NEXUS_1_VERSION;
if (process.env.DANACO_NEXUS_1_VERSION_DESCRIPTION) manifest.version_name = process.env.DANACO_NEXUS_1_VERSION_DESCRIPTION;
if (!/^\d+(\.\d+){0,3}$/.test(manifest.version)) throw new Error(`Nieprawidłowa wersja rozszerzenia: ${manifest.version}`);
// Zakres uprawnień: dostęp do stron tylko na żądanie (optional_host_permissions) i bez skryptów
// wstrzykiwanych na stałe — wszystkie strony od instalacji to ostrzeżenie sklepu i ryzyko.
const stale = manifest.host_permissions ?? [];
if (stale.some((wzorzec) => ["<all_urls>", "*://*/*", "http://*/*", "https://*/*"].includes(wzorzec))) {
  throw new Error(`host_permissions obejmuje wszystkie strony: ${stale.join(", ")} — tylko optional_host_permissions`);
}
if (manifest.content_scripts?.length) {
  throw new Error("manifest ma content_scripts — skrypty stron wstrzykuje się na żądanie (scripting)");
}

rmSync(CEL, { recursive: true, force: true });
mkdirSync(join(CEL, "ikony"), { recursive: true });

await build({
  entryPoints: {
    tlo: join(KATALOG, "src/background.ts"),
    tresc: join(KATALOG, "src/content/index.ts"),
    panel: join(KATALOG, "src/panel/panel.ts"),
    opcje: join(KATALOG, "src/options/options.ts"),
  },
  outdir: CEL,
  bundle: true,
  format: "iife",
  target: ["chrome116"],
  charset: "utf8",
  legalComments: "none",
  minify: false,
  logLevel: "warning",
});

writeFileSync(join(CEL, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
copyFileSync(join(KATALOG, "src/panel/panel.html"), join(CEL, "panel.html"));
copyFileSync(join(KATALOG, "src/options/options.html"), join(CEL, "options.html"));
copyFileSync(join(KATALOG, "src/style.css"), join(CEL, "style.css"));
// Ikony prosto z pakietu marki: katalog publiczny aplikacji jest wynikiem skryptu zasoby.py
// i w świeżym klonie repozytorium jeszcze nie istnieje.
const IKONY = join(REPO, "marka/logo/pwa");
copyFileSync(join(IKONY, "favicon-32.png"), join(CEL, "ikony/nexus-32.png"));
copyFileSync(join(IKONY, "icon-192.png"), join(CEL, "ikony/nexus-192.png"));

// ---------- ZIP (deflate, bez zewnętrznych zależności) ----------

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bufor) {
  if (typeof zlib.crc32 === "function") return zlib.crc32(bufor) >>> 0;
  let c = 0xffffffff;
  for (const bajt of bufor) c = TABELA_CRC[(c ^ bajt) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pliki(katalog) {
  return readdirSync(katalog)
    .sort()
    .flatMap((nazwa) => {
      const sciezka = join(katalog, nazwa);
      return statSync(sciezka).isDirectory() ? pliki(sciezka) : [sciezka];
    });
}

function zip(katalog, plikZip) {
  const lokalne = [];
  const centralne = [];
  let przesuniecie = 0;
  // Stała data (1.01.2026) – powtarzalna paczka dla tej samej treści.
  const czasDos = 0;
  const dataDos = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const sciezka of pliki(katalog)) {
    const nazwa = Buffer.from(relative(katalog, sciezka).split(sep).join("/"), "utf8");
    const dane = readFileSync(sciezka);
    const skompresowane = zlib.deflateRawSync(dane, { level: 9 });
    const suma = crc32(dane);
    const naglowek = Buffer.alloc(30);
    naglowek.writeUInt32LE(0x04034b50, 0);
    naglowek.writeUInt16LE(20, 4);
    naglowek.writeUInt16LE(0x0800, 6); // nazwy w UTF-8
    naglowek.writeUInt16LE(8, 8);
    naglowek.writeUInt16LE(czasDos, 10);
    naglowek.writeUInt16LE(dataDos, 12);
    naglowek.writeUInt32LE(suma, 14);
    naglowek.writeUInt32LE(skompresowane.length, 18);
    naglowek.writeUInt32LE(dane.length, 22);
    naglowek.writeUInt16LE(nazwa.length, 26);
    naglowek.writeUInt16LE(0, 28);
    lokalne.push(naglowek, nazwa, skompresowane);
    const wpis = Buffer.alloc(46);
    wpis.writeUInt32LE(0x02014b50, 0);
    wpis.writeUInt16LE(20, 4);
    wpis.writeUInt16LE(20, 6);
    wpis.writeUInt16LE(0x0800, 8);
    wpis.writeUInt16LE(8, 10);
    wpis.writeUInt16LE(czasDos, 12);
    wpis.writeUInt16LE(dataDos, 14);
    wpis.writeUInt32LE(suma, 16);
    wpis.writeUInt32LE(skompresowane.length, 20);
    wpis.writeUInt32LE(dane.length, 24);
    wpis.writeUInt16LE(nazwa.length, 28);
    wpis.writeUInt32LE(przesuniecie, 42);
    centralne.push(wpis, nazwa);
    przesuniecie += naglowek.length + nazwa.length + skompresowane.length;
  }
  const katalogCentralny = Buffer.concat(centralne);
  const koniec = Buffer.alloc(22);
  const liczba = centralne.length / 2;
  koniec.writeUInt32LE(0x06054b50, 0);
  koniec.writeUInt16LE(liczba, 8);
  koniec.writeUInt16LE(liczba, 10);
  koniec.writeUInt32LE(katalogCentralny.length, 12);
  koniec.writeUInt32LE(przesuniecie, 16);
  writeFileSync(plikZip, Buffer.concat([...lokalne, katalogCentralny, koniec]));
  return liczba;
}

const plikZip = join(WYJSCIE, `${NAZWA}.zip`);
const liczba = zip(CEL, plikZip);
console.log(`Rozszerzenie ${manifest.version}: ${CEL}`);
console.log(`Paczka: ${plikZip} (${liczba} plików, ${statSync(plikZip).size} B)`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
