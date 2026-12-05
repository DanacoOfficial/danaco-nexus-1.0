#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus/check/drift-node-modules.mjs
// Responsibility:   Implements drift-node-modules.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Czy zainstalowane node_modules odpowiadają blokadzie package-lock.json (dryf zależności).
//
//   node narzedzia/check/drift-node-modules.mjs <katalog projektu npm> [...]
//
// npm zapisuje w node_modules/.package-lock.json („ukrytą blokadę”) to, co naprawdę leży
// w node_modules. Porównujemy ją z package-lock.json projektu: każda paczka z blokady ma być
// zainstalowana w tej samej wersji i z tą samą sumą integralności, a w node_modules nie może
// leżeć nic spoza blokady. Paczki opcjonalne dla innych platform (os/cpu), których npm nie
// instaluje, nie są dryfem. Kod 1 i lista różnic — naprawa: `npm ci` w tym katalogu przy wolnej
// maszynie (drzewo wspólne: nie w trakcie cudzej budowy ani testów).

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function wczytaj(sciezka) {
  return JSON.parse(readFileSync(sciezka, "utf8"));
}

export function dryf(blokada, ukryta) {
  const oczekiwane = blokada.packages ?? {};
  const zainstalowane = ukryta.packages ?? {};
  const roznice = [];
  for (const [sciezka, paczka] of Object.entries(oczekiwane)) {
    if (!sciezka || paczka.link) continue;
    const jest = zainstalowane[sciezka];
    if (!jest) {
      if (!paczka.optional) roznice.push(`brak: ${sciezka}@${paczka.version}`);
      continue;
    }
    if (jest.version !== paczka.version) {
      roznice.push(`wersja: ${sciezka} — blokada ${paczka.version}, zainstalowana ${jest.version}`);
    } else if (paczka.integrity && jest.integrity && jest.integrity !== paczka.integrity) {
      roznice.push(`integralność: ${sciezka}@${paczka.version}`);
    }
  }
  for (const sciezka of Object.keys(zainstalowane)) {
    if (sciezka && !(sciezka in oczekiwane)) roznice.push(`spoza blokady: ${sciezka}@${zainstalowane[sciezka].version}`);
  }
  return roznice;
}

function sprawdz(katalog) {
  const blokada = join(katalog, "package-lock.json");
  const ukryta = join(katalog, "node_modules", ".package-lock.json");
  if (!existsSync(blokada)) return [`brak ${blokada}`];
  if (!existsSync(ukryta)) return [`brak ${ukryta} — node_modules nie zainstalowane przez npm`];
  return dryf(wczytaj(blokada), wczytaj(ukryta));
}

// Wywołanie jako program (nie import w teście). Porównanie ścieżek rzeczywistych, nie adresów:
// przy dowiązaniu albo znakach spoza ASCII w ścieżce `file://${argv[1]}` nie równa się
// import.meta.url i kontrola po cichu nic by nie sprawdziła, kończąc się kodem 0.
function wywolanyWprost() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (wywolanyWprost()) {
  const katalogi = process.argv.slice(2);
  if (!katalogi.length) {
    console.error("Podaj katalog projektu npm (z package-lock.json).");
    process.exit(2);
  }
  let blad = false;
  for (const katalog of katalogi) {
    const roznice = sprawdz(katalog);
    if (roznice.length) {
      blad = true;
      console.log(`${katalog}: node_modules rozjechane z package-lock.json (${roznice.length}):`);
      for (const pozycja of roznice.slice(0, 40)) console.log(`  ${pozycja}`);
      if (roznice.length > 40) console.log(`  … i ${roznice.length - 40} więcej`);
      console.log(`  naprawa: (cd ${katalog} && npm ci --no-audit --no-fund) przy wolnej maszynie`);
    } else {
      console.log(`${katalog}: node_modules zgodne z package-lock.json`);
    }
  }
  process.exit(blad ? 1 : 0);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
