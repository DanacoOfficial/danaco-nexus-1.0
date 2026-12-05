// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/signature-hook.js
// Responsibility:   Implements signature-hook.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Hak podpisu Authenticode dla electron-builder (win.signtoolOptions.sign). electron-builder woła go dla
// każdego pliku PE, który powstaje przy budowie: aplikacji, resources/elevate.exe, deinstalatora i
// instalatora. Podpis wykonuje sign.sh (osslsigncode z Linuksa) i sam go weryfikuje.
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PODPISZ = path.join(__dirname, 'sign.sh');
const POMINIECIE = 'DANACO_NEXUS_1_SIGNATURE_SKIP';

/** Co zrobić z plikiem: 'podpisz' (jest certyfikat) albo 'pomin' (bez certyfikatu albo przy buduj.sh --bez-podpisu). */
function decyzja(srodowisko) {
  if (srodowisko[POMINIECIE] === '1' || !srodowisko.DANACO_NEXUS_1_SIGNATURE_PFX) return 'pomin';
  return 'podpisz';
}

async function sign(konfiguracja) {
  if (decyzja(process.env) === 'pomin') return;
  const wynik = spawnSync('bash', [PODPISZ, konfiguracja.path], { stdio: ['ignore', 2, 2] });
  if (wynik.error) throw new Error(`Nie uruchomiono sign.sh dla ${konfiguracja.path}: ${wynik.error.message}`);
  if (wynik.status !== 0) {
    throw new Error(`Podpis ${konfiguracja.path} nie powiódł się (sign.sh, kod ${wynik.status}).`);
  }
}

module.exports = { sign, decyzja, POMINIECIE };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
