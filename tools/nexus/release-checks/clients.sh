#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/release-checks/clients.sh
# Responsibility:   Implements clients.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Klienci natywni w wydaniu: rozszerzenie, Nexus Desktop i aplikacja Android z wersją z wydania.
#
#   tools/nexus/release-checks/clients.sh <katalog wyjściowy>
#
# build.sh woła go po budowie interfejsu z katalogiem .tmp/klienci-<znacznik> kopii do budowy,
# a wynik przenosi do <wersja>/pobieranie (objęty MANIFEST.sha256 wersji).
#
# Wersja: 1.0.<liczba commitów HEAD> (versionCode Androida to ta liczba), opis „1.0.N+<skrót
# commita>” — rośnie z każdym commitem na main i jest ta sama dla wszystkich klientów. Wpisuje się
# wyłącznie do kopii wyjściowych (manifest rozszerzenia w katalogu wyjściowym, metadane
# electron-builder, właściwości Gradle) — pliki źródłowe zostają bez zmian.
#
# Rozszerzenie budowane zawsze (extension/buduj.sh: tsc, esbuild, ZIP, kontrola zakresu uprawnień).
# Pulpit z certyfikatem Authenticode (DANACO_NEXUS_1_SIGNATURE_PFX) jest podpisany; bez certyfikatu instalator
# Windows jest budowany bez podpisu i trafia do wydania bez znacznika „podpisany”. Android tylko z kluczem
# podpisu (KLUCZE): bez niego krok jest pomijany z powodem — na ekranie i w MANIFEST.json („pominiete”) —
# a kontrola idzie dalej; APK z innym kluczem do wydania nie trafia. Certyfikat albo klucz wskazany wprost,
# ale nieczytelny, to błąd: konfiguracja podpisu jest wtedy zepsuta, a nie nieobecna.
#
# Miejsce sekretów podpisu to katalog sekretów produkcji (DANACO_NEXUS_1_SECRETS_PRODUCTION, domyślnie
# $DANACO_NEXUS_1_SECRETS_DIR/nexus/production): podpis-authenticode.pfx i
# podpis-authenticode.haslo (hasło, prawa 600) oraz android-keystore/ (nexus-release.jks i
# keystore.properties). DANACO_NEXUS_1_SIGNATURE_PFX, DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE i KLUCZE wskazane wprost mają
# pierwszeństwo. Plik, którego tam nie ma, znaczy „brak podpisu”; plik, który jest, a nie da się
# go odczytać, to błąd. Pliki w manifeście, które przeszły podpis (instalator z certyfikatem, APK), mają
# „podpisany”: true; /pobierz nie serwuje APK bez tego znacznika.
#
# Standardowe wyjście: tylko podsumowanie (build.sh pokazuje je na ekranie); szczegóły budowy —
# standardowe wyjście błędów. Na koniec MANIFEST.json: commit, wersja, opis, pliki (nazwa, rozmiar,
# sha256) i pominięci klienci z powodem. Kod ≠ 0, gdy budowa klienta, który miał się zbudować, nie wyszła.

set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Sekrety podpisu produkcji (certyfikat Authenticode, klucz Androida); hak wydań podaje je z układu wydań.
SEKRETY_PRODUKCJI="${DANACO_NEXUS_1_SECRETS_PRODUCTION:-${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus/production}"
# Aplikacja to katalog pierwszego poziomu repozytorium projektu (monorepo, np. nexus/). Tylko wtedy
# git daje commit i historię — atrapa w katalogu tymczasowym wewnątrz innego repozytorium leży głębiej.
W_REPOZYTORIUM=0
if [ "$(git -C "$KORZEN" rev-parse --show-prefix 2>/dev/null || true)" = "$(basename "$KORZEN")/" ]; then
  W_REPOZYTORIUM=1
fi
# Katalog aplikacji drzewa głównego repozytorium: kopia do budowy (git worktree) dzieli z nim katalog .git.
KORZEN_WSPOLNY="$KORZEN"
if [ "$W_REPOZYTORIUM" = 1 ] &&
  WSPOLNY_GIT="$(git -C "$KORZEN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)"; then
  case "$WSPOLNY_GIT" in */.git) KORZEN_WSPOLNY="$(dirname "$WSPOLNY_GIT")/$(basename "$KORZEN")" ;; esac
fi

WYJSCIE="${1:?Podaj katalog wyjściowy}"
mkdir -p "$WYJSCIE"
WYJSCIE="$(cd "$WYJSCIE" && pwd)"
# Pamięć podręczna npm i Gradle w drzewie głównym, nie w kopii do budowy: kopia znika po wydaniu,
# a Gradle pobierałby wtedy przy każdym wydaniu wszystkie zależności od nowa.
export DANACO_NEXUS_1_PROJECT="${DANACO_NEXUS_1_PROJECT:-$KORZEN_WSPOLNY}"

# Commit i liczba commitów repozytorium projektu (cała historia, z historią dawnych repozytoriów
# aplikacji scalonych do monorepo, więc numer wersji klientów tylko rośnie) — tylko gdy $KORZEN jest
# katalogiem aplikacji tego repozytorium.
COMMIT=brak
LICZBA=0
if [ "$W_REPOZYTORIUM" = 1 ]; then
  COMMIT="$(git -C "$KORZEN" rev-parse HEAD)"
  LICZBA="$(git -C "$KORZEN" rev-list --count HEAD)"
fi
export DANACO_NEXUS_1_VERSION="1.0.$LICZBA"
export DANACO_NEXUS_1_VERSION_CODE="$LICZBA"
export DANACO_NEXUS_1_VERSION_DESCRIPTION="$DANACO_NEXUS_1_VERSION+${COMMIT:0:12}"
POMINIETE=()
echo "klienci: wersja $DANACO_NEXUS_1_VERSION_DESCRIPTION" >&2

echo "--- rozszerzenie ---" >&2
bash "$KORZEN/extension/buduj.sh" "$WYJSCIE/.rozszerzenie" >&2
cp "$WYJSCIE/.rozszerzenie/nexus-rozszerzenie.zip" "$WYJSCIE/nexus-rozszerzenie.zip"
rm -rf "$WYJSCIE/.rozszerzenie"

PODPISANE=()

echo "--- Nexus Desktop ---" >&2
# Certyfikat: wskazany (DANACO_NEXUS_1_SIGNATURE_PFX) albo plik z katalogu sekretów produkcji, o ile tam leży.
PFX_JAWNIE=0
if [ -n "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ]; then
  PFX_JAWNIE=1
elif [ -e "$SEKRETY_PRODUKCJI/podpis-authenticode.pfx" ]; then
  export DANACO_NEXUS_1_SIGNATURE_PFX="$SEKRETY_PRODUKCJI/podpis-authenticode.pfx"
  export DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE="${DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE:-$SEKRETY_PRODUKCJI/podpis-authenticode.haslo}"
fi
if [ -n "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ] && [ ! -r "$DANACO_NEXUS_1_SIGNATURE_PFX" ]; then
  if [ "$PFX_JAWNIE" -eq 1 ]; then
    echo "DANACO_NEXUS_1_SIGNATURE_PFX=$DANACO_NEXUS_1_SIGNATURE_PFX: pliku certyfikatu nie da się odczytać — popraw konfigurację podpisu albo usuń zmienną" >&2
  else
    echo "$DANACO_NEXUS_1_SIGNATURE_PFX istnieje, ale nie da się go odczytać — popraw prawa pliku albo uruchom wydanie kontem z dostępem do sekretów" >&2
  fi
  exit 1
else
  if [ -z "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ]; then
    echo "Brak certyfikatu Authenticode (DANACO_NEXUS_1_SIGNATURE_PFX) — instalator Windows bez podpisu." >&2
  fi
  INSTALATOR="$(bash "$KORZEN/desktop/buduj.sh" | tail -n 1)"
  cp "$INSTALATOR" "$WYJSCIE/nexus-desktop-setup.exe"
  if [ -n "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ]; then PODPISANE+=(nexus-desktop-setup.exe); fi
fi

echo "--- Android ---" >&2
# Klucz: wskazany (KLUCZE), a bez tego android-keystore w katalogu sekretów produkcji — to jedyne
# miejsce klucza (apps/nexus-android/scripts/build-apk.sh ma ten sam domyślny katalog).
KLUCZE_JAWNIE=0
if [ -n "${KLUCZE:-}" ]; then
  KLUCZE_ANDROID="$KLUCZE"
  KLUCZE_JAWNIE=1
else
  KLUCZE_ANDROID="$SEKRETY_PRODUKCJI/android-keystore"
fi
if [ -r "$KLUCZE_ANDROID/keystore.properties" ] && [ -r "$KLUCZE_ANDROID/nexus-release.jks" ]; then
  # Z testami (test-native-api, testReleaseUnitTest, lint) — bez --bez-testow. Odcisk certyfikatu
  # APK porównuje build-apk.sh z opublikowanym: inny klucz przerywa budowę.
  KLUCZE="$KLUCZE_ANDROID" WYJSCIE="$WYJSCIE/.android" bash "$KORZEN/apps/nexus-android/scripts/build-apk.sh" >&2
  cp "$WYJSCIE/.android/nexus-android.apk" "$WYJSCIE/nexus-android.apk"
  rm -rf "$WYJSCIE/.android"
  PODPISANE+=(nexus-android.apk)
elif [ "$KLUCZE_JAWNIE" -eq 1 ]; then
  echo "KLUCZE=$KLUCZE_ANDROID: brak nexus-release.jks i keystore.properties do odczytu — popraw konfigurację klucza albo usuń zmienną" >&2
  exit 1
elif [ -e "$KLUCZE_ANDROID/keystore.properties" ] || [ -e "$KLUCZE_ANDROID/nexus-release.jks" ]; then
  echo "$KLUCZE_ANDROID istnieje, ale nie da się odczytać nexus-release.jks i keystore.properties — popraw prawa albo uruchom wydanie kontem z dostępem do sekretów" >&2
  exit 1
else
  POMINIETE+=("Android|brak klucza podpisu APK do odczytu ($KLUCZE_ANDROID) — APK nie trafia do wydania")
fi

# MANIFEST.json: to, co /pobierz podaje klientom (wersja, commit, sumy), i czego zabrakło.
python3 - "$WYJSCIE" "$COMMIT" "$DANACO_NEXUS_1_VERSION" "$DANACO_NEXUS_1_VERSION_DESCRIPTION" "${PODPISANE[*]:-}" "${POMINIETE[@]}" <<'PY'
import hashlib
import json
import sys
from pathlib import Path

katalog, commit, wersja, opis = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
podpisane = set(sys.argv[5].split())
pominiete = [dict(zip(("klient", "powod"), wpis.split("|", 1), strict=True)) for wpis in sys.argv[6:]]
pliki = []
for plik in sorted(katalog.iterdir()):
    if plik.is_file() and not plik.name.startswith(".") and plik.name != "MANIFEST.json":
        with plik.open("rb") as strumien:
            suma = hashlib.file_digest(strumien, "sha256").hexdigest()
        wpis = {"nazwa": plik.name, "rozmiar": plik.stat().st_size, "sha256": suma}
        if plik.name in podpisane:
            wpis["podpisany"] = True
        pliki.append(wpis)
dane = {"commit": commit, "wersja": wersja, "opis": opis, "pliki": pliki, "pominiete": pominiete}
(katalog / "MANIFEST.json").write_text(json.dumps(dane, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"klienci {opis}: " + (", ".join(f"{p['nazwa']} ({p['rozmiar']} B)" for p in pliki) or "brak plików"))
for wpis in pominiete:
    print(f"pominięty — {wpis['klient']}: {wpis['powod']}")
PY

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
