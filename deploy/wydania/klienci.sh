#!/usr/bin/env bash
# Klienci natywni w wydaniu (Z53): rozszerzenie, Nexus Desktop i aplikacja Android z wersją z wydania.
#
#   deploy/wydania/klienci.sh <katalog wyjściowy>
#
# zbuduj.sh woła go po budowie interfejsu z katalogiem .tmp/klienci-<znacznik> kopii do budowy,
# a wynik przenosi do <wersja>/pobieranie (objęty MANIFEST.sha256 wersji, Z52).
#
# Wersja: 1.0.<liczba commitów HEAD> (versionCode Androida to ta liczba), opis „1.0.N+<skrót
# commita>” — rośnie z każdym commitem na main i jest ta sama dla wszystkich klientów. Wpisuje się
# wyłącznie do kopii wyjściowych (manifest rozszerzenia w katalogu wyjściowym, metadane
# electron-builder, właściwości Gradle) — pliki źródłowe zostają bez zmian.
#
# Rozszerzenie budowane zawsze (extension/buduj.sh: tsc, esbuild, ZIP, kontrola zakresu uprawnień).
# Pulpit tylko z certyfikatem Authenticode (NEXUS_PODPIS_PFX, decyzja D23), Android tylko z kluczem
# podpisu (KLUCZE, decyzja D24). Bez nich krok jest pomijany z powodem — na ekranie i w
# MANIFEST.json („pominiete”) — a bramka idzie dalej: niepodpisany instalator ani APK z innym
# kluczem do wydania nie trafia. Certyfikat albo klucz wskazany wprost, ale nieczytelny, to błąd:
# konfiguracja podpisu jest wtedy zepsuta, a nie nieobecna.
#
# Standardowe wyjście: tylko podsumowanie (zbuduj.sh pokazuje je na ekranie); szczegóły budowy —
# standardowe wyjście błędów. Na koniec MANIFEST.json: commit, wersja, opis, pliki (nazwa, rozmiar,
# sha256) i pominięci klienci z powodem. Kod ≠ 0, gdy budowa klienta, który miał się zbudować, nie wyszła.

set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Konfiguracja etapu produkcji (klucze podpisu Androida); hak wydań podaje ją z układu wydań.
KONFIGURACJA_PRODUKCJI="${NEXUS_KONFIGURACJA_PRODUKCJI:-}"
# Drzewo główne repozytorium: kopia do budowy (git worktree) dzieli z nim katalog .git.
KORZEN_WSPOLNY="$KORZEN"
if WSPOLNY_GIT="$(git -C "$KORZEN" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" \
    && [ "$(git -C "$KORZEN" rev-parse --show-toplevel 2>/dev/null)" = "$(cd "$KORZEN" && pwd -P)" ]; then
  case "$WSPOLNY_GIT" in */.git) KORZEN_WSPOLNY="$(dirname "$WSPOLNY_GIT")" ;; esac
fi

WYJSCIE="${1:?Podaj katalog wyjściowy}"
mkdir -p "$WYJSCIE"
WYJSCIE="$(cd "$WYJSCIE" && pwd)"
# Pamięć podręczna npm i Gradle w drzewie głównym, nie w kopii do budowy: kopia znika po wydaniu,
# a Gradle pobierałby wtedy przy każdym wydaniu wszystkie zależności od nowa.
export NEXUS_PROJEKT="${NEXUS_PROJEKT:-$KORZEN_WSPOLNY}"

# Commit i liczba commitów tylko z repozytorium, którego korzeniem jest $KORZEN — atrapa
# w katalogu tymczasowym wewnątrz innego repozytorium nie może dostać jego historii.
COMMIT=brak
LICZBA=0
if [ "$(git -C "$KORZEN" rev-parse --show-toplevel 2>/dev/null)" = "$(cd "$KORZEN" && pwd -P)" ]; then
  COMMIT="$(git -C "$KORZEN" rev-parse HEAD)"
  LICZBA="$(git -C "$KORZEN" rev-list --count HEAD)"
fi
export NEXUS_WERSJA="1.0.$LICZBA"
export NEXUS_WERSJA_KOD="$LICZBA"
export NEXUS_WERSJA_OPIS="$NEXUS_WERSJA+${COMMIT:0:12}"
POMINIETE=()
echo "klienci: wersja $NEXUS_WERSJA_OPIS" >&2

echo "--- rozszerzenie ---" >&2
bash "$KORZEN/extension/buduj.sh" "$WYJSCIE/.rozszerzenie" >&2
cp "$WYJSCIE/.rozszerzenie/nexus-rozszerzenie.zip" "$WYJSCIE/nexus-rozszerzenie.zip"
rm -rf "$WYJSCIE/.rozszerzenie"

echo "--- Nexus Desktop ---" >&2
if [ -z "${NEXUS_PODPIS_PFX:-}" ]; then
  POMINIETE+=("pulpit|brak certyfikatu Authenticode (NEXUS_PODPIS_PFX, decyzja D23) — instalator bez podpisu nie trafia do wydania")
elif [ ! -r "$NEXUS_PODPIS_PFX" ]; then
  echo "NEXUS_PODPIS_PFX=$NEXUS_PODPIS_PFX: pliku certyfikatu nie da się odczytać — popraw konfigurację podpisu albo usuń zmienną" >&2
  exit 1
else
  INSTALATOR="$(bash "$KORZEN/desktop/buduj.sh" | tail -n 1)"
  cp "$INSTALATOR" "$WYJSCIE/nexus-desktop-setup.exe"
fi

echo "--- Android ---" >&2
# Klucz: wskazany (KLUCZE), a bez tego miejsce z buduj-apk.sh w układzie serwera (konfiguracja
# produkcji). Bez katalogu aplikacji (próby poza serwerem) i bez KLUCZE — pominięty.
KLUCZE_JAWNIE=0
if [ -n "${KLUCZE:-}" ]; then
  KLUCZE_ANDROID="$KLUCZE"
  KLUCZE_JAWNIE=1
elif [ -n "$KONFIGURACJA_PRODUKCJI" ]; then
  KLUCZE_ANDROID="$KONFIGURACJA_PRODUKCJI/android-keystore"
else
  KLUCZE_ANDROID=""
fi
if [ -n "$KLUCZE_ANDROID" ] && [ -r "$KLUCZE_ANDROID/keystore.properties" ] \
    && [ -r "$KLUCZE_ANDROID/nexus-release.jks" ]; then
  # Z testami (test-mostek, testReleaseUnitTest, lint) — bez --bez-testow. Odcisk certyfikatu
  # APK porównuje buduj-apk.sh z opublikowanym (Z49): inny klucz przerywa budowę.
  KLUCZE="$KLUCZE_ANDROID" WYJSCIE="$WYJSCIE/.android" bash "$KORZEN/deploy/android/buduj-apk.sh" >&2
  cp "$WYJSCIE/.android/nexus-android.apk" "$WYJSCIE/nexus-android.apk"
  rm -rf "$WYJSCIE/.android"
elif [ "$KLUCZE_JAWNIE" -eq 1 ]; then
  echo "KLUCZE=$KLUCZE_ANDROID: brak nexus-release.jks i keystore.properties do odczytu — popraw konfigurację klucza albo usuń zmienną" >&2
  exit 1
else
  POMINIETE+=("Android|brak klucza podpisu APK do odczytu (${KLUCZE_ANDROID:-KLUCZE nieustawione}, decyzja D24) — APK nie trafia do wydania")
fi

# MANIFEST.json: to, co /pobierz podaje klientom (wersja, commit, sumy), i czego zabrakło.
python3 - "$WYJSCIE" "$COMMIT" "$NEXUS_WERSJA" "$NEXUS_WERSJA_OPIS" "${POMINIETE[@]}" <<'PY'
import hashlib
import json
import sys
from pathlib import Path

katalog, commit, wersja, opis = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
pominiete = [dict(zip(("klient", "powod"), wpis.split("|", 1), strict=True)) for wpis in sys.argv[5:]]
pliki = []
for plik in sorted(katalog.iterdir()):
    if plik.is_file() and not plik.name.startswith(".") and plik.name != "MANIFEST.json":
        with plik.open("rb") as strumien:
            suma = hashlib.file_digest(strumien, "sha256").hexdigest()
        pliki.append({"nazwa": plik.name, "rozmiar": plik.stat().st_size, "sha256": suma})
dane = {"commit": commit, "wersja": wersja, "opis": opis, "pliki": pliki, "pominiete": pominiete}
(katalog / "MANIFEST.json").write_text(json.dumps(dane, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"klienci {opis}: " + (", ".join(f"{p['nazwa']} ({p['rozmiar']} B)" for p in pliki) or "brak plików"))
for wpis in pominiete:
    print(f"pominięty — {wpis['klient']}: {wpis['powod']}")
PY
