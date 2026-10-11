'use strict';
// Hak podpisu Authenticode dla electron-builder (win.signtoolOptions.sign). electron-builder woła go dla
// każdego pliku PE, który powstaje przy budowie: aplikacji, resources/elevate.exe, deinstalatora i
// instalatora. Podpis wykonuje podpisz.sh (osslsigncode z Linuksa) i sam go weryfikuje.
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PODPISZ = path.join(__dirname, 'podpisz.sh');
const POMINIECIE = 'NEXUS_PODPIS_POMIN';
const BRAK_CERTYFIKATU =
  'Brak certyfikatu podpisu (NEXUS_PODPIS_PFX, decyzja D23). Instalator bez podpisu tylko jawnie: desktop/buduj.sh --bez-podpisu.';

/** Co zrobić z plikiem: 'podpisz' albo 'pomin' (jawne pominięcie przez buduj.sh --bez-podpisu); bez certyfikatu błąd. */
function decyzja(srodowisko) {
  if (srodowisko[POMINIECIE] === '1') return 'pomin';
  if (!srodowisko.NEXUS_PODPIS_PFX) throw new Error(BRAK_CERTYFIKATU);
  return 'podpisz';
}

async function sign(konfiguracja) {
  if (decyzja(process.env) === 'pomin') return;
  const wynik = spawnSync('bash', [PODPISZ, konfiguracja.path], { stdio: ['ignore', 2, 2] });
  if (wynik.error) throw new Error(`Nie uruchomiono podpisz.sh dla ${konfiguracja.path}: ${wynik.error.message}`);
  if (wynik.status !== 0) {
    throw new Error(`Podpis ${konfiguracja.path} nie powiódł się (podpisz.sh, kod ${wynik.status}).`);
  }
}

module.exports = { sign, decyzja, POMINIECIE };
