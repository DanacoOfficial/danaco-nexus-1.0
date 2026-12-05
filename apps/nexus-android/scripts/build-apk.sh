#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-android/scripts/build-apk.sh
# Responsibility:   Implements build-apk.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Odtwarzalna budowa podpisanej aplikacji Android Nexusa (APK wydania).
#
# Użycie:  apps/nexus-android/scripts/build-apk.sh [--tylko-narzedzia] [--bez-testow] [--nowy-klucz]
#          apps/nexus-android/scripts/build-apk.sh --tylko-klucz            — czy klucz podpisu jest na miejscu
#          apps/nexus-android/scripts/build-apk.sh --sprawdz-apk <plik.apk> — czy APK podpisano opublikowanym kluczem
#
# Skrypt jest idempotentny. Przy pierwszym uruchomieniu instaluje we wspólnym katalogu programów
# serwera $DANACO_NEXUS_1_PROGRAMS_DIR:
#   programy/code/java/jdk-21   – Temurin 21 (wymagany przez Capacitor 8 i AGP 8.13),
#   programy/code/android/sdk   – Android SDK: cmdline-tools, platform-tools, platforma i build-tools,
# a w repozytorium .cache/gradle, .cache/npm – pamięć podręczną Gradle i npm.
# Klucz podpisu wydania (keystore + keystore.properties z hasłem, prawa 600) leży w katalogu
# $KLUCZE (domyślnie android-keystore w katalogu sekretów produkcji, DANACO_NEXUS_1_SECRETS_PRODUCTION; decyzja właściciela).
# Brak klucza kończy budowę błędem: nowy klucz powstaje wyłącznie z jawnym --nowy-klucz,
# bo APK podpisane innym kluczem nie zainstaluje się jako aktualizacja — użytkownicy musieliby
# odinstalować aplikację. Każde zbudowane APK przechodzi porównanie odcisku SHA-256 certyfikatu
# z apps/nexus-android/scripts/fingerprint-certificate.txt (odcisk opublikowanej aplikacji, wartość publiczna).
# Hasło nie jest nigdzie wypisywane.
#
# Zmienne (opcjonalne): DANACO_NEXUS_1_PROJECT, JDK21_HOME, ANDROID_HOME, WYJSCIE, KLUCZE, NODE_BIN,
# DANACO_NEXUS_1_FINGERPRINT_FILE.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Katalog roboczy (.tmp, .cache): domyślnie repozytorium.
PROJEKT="${DANACO_NEXUS_1_PROJECT:-$REPO}"
PROGRAMY=${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR}
# Katalogi programów jak w backend/nexus/paths_programs.py.
JDK="${JDK21_HOME:-$PROGRAMY/code/java/jdk-21}"
SDK="${ANDROID_HOME:-$PROGRAMY/code/android/sdk}"
WYJSCIE="${WYJSCIE:-$PROJEKT/.tmp/android/out}"
# Klucz podpisu musi przetrwać sprzątanie katalogu roboczego — jego utrata oznacza,
# że kolejnej wersji nie da się zainstalować jako aktualizacji. Stąd katalog sekretów produkcji,
# a nie .tmp.
KLUCZE="${KLUCZE:-${DANACO_NEXUS_1_SECRETS_PRODUCTION:-${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}/nexus/production}/android-keystore}"
NODE_BIN="${NODE_BIN:-$PROGRAMY/code/node/bin}"

CMDLINE_TOOLS_ZIP="commandlinetools-linux-16111833_latest.zip"
PLATFORMA="platforms;android-36"
BUILD_TOOLS="build-tools;36.0.0"
ALIAS="nexus"

ODCISK_PLIK="${DANACO_NEXUS_1_FINGERPRINT_FILE:-$REPO/scripts/fingerprint-certificate.txt}"

TYLKO_NARZEDZIA=0
TESTY=1
NOWY_KLUCZ=0
TYLKO_KLUCZ=0
SPRAWDZ_APK=""
while [ $# -gt 0 ]; do
    case "$1" in
        --tylko-narzedzia) TYLKO_NARZEDZIA=1 ;;
        --bez-testow) TESTY=0 ;;
        --nowy-klucz) NOWY_KLUCZ=1 ;;
        --tylko-klucz) TYLKO_KLUCZ=1 ;;
        --sprawdz-apk) SPRAWDZ_APK="${2:?--sprawdz-apk wymaga pliku APK}"; shift ;;
        *) echo "Nieznana opcja: $1" >&2; exit 2 ;;
    esac
    shift
done

# Odcisk SHA-256 certyfikatu opublikowanej aplikacji (plik: komentarze # i jedna wartość hex).
odcisk_oczekiwany() { grep -v '^#' "$ODCISK_PLIK" | tr -d ' :\n' | tr 'A-F' 'a-f'; }

# Czy APK podpisano kluczem opublikowanej aplikacji; kod 1, gdy nie.
sprawdz_odcisk_apk() {
    local apk="$1" apksigner odcisk oczekiwany
    apksigner="$(find "$SDK/build-tools" -mindepth 2 -maxdepth 2 -name apksigner -type f 2>/dev/null | sort -V | tail -n 1)"
    [ -x "$apksigner" ] || { echo "Nie ma apksigner w $SDK/build-tools." >&2; return 1; }
    odcisk="$("$apksigner" verify --print-certs "$apk" \
        | sed -n 's/^Signer #1 certificate SHA-256 digest: *//p' | head -n 1 | tr 'A-F' 'a-f')"
    oczekiwany="$(odcisk_oczekiwany)"
    if [ -z "$odcisk" ]; then
        echo "apksigner nie potwierdził podpisu $apk." >&2
        return 1
    fi
    if [ "$odcisk" != "$oczekiwany" ]; then
        echo "APK podpisane INNYM kluczem niż opublikowana aplikacja:" >&2
        echo "  odcisk APK:          $odcisk" >&2
        echo "  odcisk opublikowany: $oczekiwany ($ODCISK_PLIK)" >&2
        return 1
    fi
    echo "odcisk certyfikatu zgodny z opublikowaną aplikacją: $odcisk"
}

if [ -n "$SPRAWDZ_APK" ]; then
    sprawdz_odcisk_apk "$SPRAWDZ_APK"
    exit $?
fi

# Klucz sprawdzany na samym początku — zanim skrypt cokolwiek zainstaluje albo zbuduje.
# Sama instalacja narzędzi (--tylko-narzedzia) klucza nie potrzebuje.
if [ "$TYLKO_NARZEDZIA" = 1 ]; then
    :
elif [ ! -f "$KLUCZE/keystore.properties" ] || [ ! -f "$KLUCZE/nexus-release.jks" ]; then
    if [ "$NOWY_KLUCZ" != 1 ]; then
        echo "Brak klucza podpisu w $KLUCZE (nexus-release.jks i keystore.properties)." >&2
        echo "Wskaż katalog z kluczem opublikowanej aplikacji: KLUCZE=… $0 (miejsce klucza — decyzja właściciela)." >&2
        echo "Nowy klucz tylko jawnie (--nowy-klucz): zainstalowane aplikacje nie przyjmą z nim aktualizacji." >&2
        exit 1
    fi
elif [ "$NOWY_KLUCZ" = 1 ]; then
    echo "W $KLUCZE jest już klucz — --nowy-klucz go nie nadpisze. Usuń go świadomie albo wskaż inny KLUCZE." >&2
    exit 1
fi
if [ "$TYLKO_KLUCZ" = 1 ]; then
    echo "Klucz podpisu na miejscu: $KLUCZE (odcisk opublikowanej aplikacji: $(odcisk_oczekiwany))."
    echo "Porównanie klucza z opublikowaną aplikacją (właściciel klucza): apps/nexus-android/scripts/compare-fingerprint.sh $KLUCZE"
    exit 0
fi

export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$PROJEKT/.cache/gradle}"
export npm_config_cache="${npm_config_cache:-$PROJEKT/.cache/npm}"
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
# Dane użytkownika narzędzi Android (AGP, Android CLI) w katalogu projektu, nie w $HOME.
export ANDROID_USER_HOME="${ANDROID_USER_HOME:-$PROJEKT/.cache/android-user}"
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$NODE_BIN:$PATH"
# Pliki tymczasowe poza małą partycją systemową.
export TMPDIR="$PROJEKT/.tmp/android/tmp"
mkdir -p "$TMPDIR" "$GRADLE_USER_HOME" "$npm_config_cache" "$PROGRAMY" "$ANDROID_USER_HOME"

krok() { printf '\n==> %s\n' "$*"; }

zainstaluj_jdk() {
    if [ -x "$JDK/bin/java" ] && "$JDK/bin/java" -version 2>&1 | grep -q '"21\.'; then
        return
    fi
    krok "Instalacja Temurin 21 w $JDK"
    local api="https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse"
    local info link sum archiwum="$TMPDIR/jdk21.tar.gz"
    info="$(curl -fsSL "$api")"
    link="$(printf '%s' "$info" | grep -o '"link": *"[^"]*\.tar\.gz"' | head -1 | sed 's/.*"\(http[^"]*\)"/\1/')"
    sum="$(printf '%s' "$info" | grep -o '"checksum": *"[0-9a-f]\{64\}"' | head -1 | grep -o '[0-9a-f]\{64\}')"
    if [ -z "$link" ] || [ -z "$sum" ]; then echo "Nie udało się ustalić adresu JDK 21." >&2; exit 1; fi
    curl -fsSL -o "$archiwum" "$link"
    echo "$sum  $archiwum" | sha256sum -c --quiet
    rm -rf "$JDK.nowy" && mkdir -p "$JDK.nowy"
    tar -xzf "$archiwum" -C "$JDK.nowy" --strip-components=1
    rm -rf "$JDK" && mv "$JDK.nowy" "$JDK" && rm -f "$archiwum"
}

zainstaluj_sdk() {
    if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
        krok "Instalacja Android SDK cmdline-tools w $SDK"
        local repo sum archiwum="$TMPDIR/$CMDLINE_TOOLS_ZIP"
        repo="$(curl -fsSL https://dl.google.com/android/repository/repository2-3.xml)"
        sum="$(printf '%s' "$repo" | grep -B3 "<url>$CMDLINE_TOOLS_ZIP</url>" | grep -o '[0-9a-f]\{40\}' | head -1)"
        [ -n "$sum" ] || { echo "Brak sumy kontrolnej $CMDLINE_TOOLS_ZIP w repozytorium Google." >&2; exit 1; }
        curl -fsSL -o "$archiwum" "https://dl.google.com/android/repository/$CMDLINE_TOOLS_ZIP"
        echo "$sum  $archiwum" | sha1sum -c --quiet
        rm -rf "$SDK/cmdline-tools" && mkdir -p "$SDK/cmdline-tools"
        (cd "$SDK/cmdline-tools" && unzip -q "$archiwum" && mv cmdline-tools latest)
        rm -f "$archiwum"
    fi
    if [ ! -d "$SDK/platforms/android-36" ] || [ ! -d "$SDK/build-tools/36.0.0" ] || [ ! -d "$SDK/platform-tools" ]; then
        krok "Instalacja pakietów SDK ($PLATFORMA, $BUILD_TOOLS, platform-tools)"
        # Licencja Android SDK (akceptacja wymagana przez sdkmanager i AGP do budowy).
        # Nowy sdkmanager deleguje do „Android CLI”, które rozpakowuje się w $HOME – stąd HOME w projekcie.
        yes | HOME="$ANDROID_USER_HOME" sdkmanager --sdk_root="$SDK" --licenses > /dev/null || true
        HOME="$ANDROID_USER_HOME" sdkmanager --sdk_root="$SDK" "$PLATFORMA" "$BUILD_TOOLS" "platform-tools" > /dev/null
    fi
}

klucz_podpisu() {
    local plik="$KLUCZE/keystore.properties"
    if [ -f "$plik" ] && [ -f "$KLUCZE/nexus-release.jks" ]; then
        return
    fi
    # Tu dochodzi się wyłącznie z --nowy-klucz (sprawdzenie na początku skryptu).
    krok "Generowanie NOWEGO klucza podpisu wydania w $KLUCZE (--nowy-klucz)"
    echo "UWAGA: aplikacje zainstalowane z opublikowanego APK nie przyjmą aktualizacji podpisanej tym kluczem." >&2
    (
        umask 077
        mkdir -p "$KLUCZE"
        local haslo="$KLUCZE/.haslo"
        head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' > "$haslo"
        keytool -genkeypair -keystore "$KLUCZE/nexus-release.jks" -storetype PKCS12 \
            -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
            -dname "CN=Danaco Nexus, O=Danaco Group, C=PL" \
            -storepass:file "$haslo" -keypass:file "$haslo" > /dev/null
        {
            echo "storeFile=$KLUCZE/nexus-release.jks"
            printf 'storePassword=%s\n' "$(cat "$haslo")"
            echo "keyAlias=$ALIAS"
            printf 'keyPassword=%s\n' "$(cat "$haslo")"
        } > "$plik"
        rm -f "$haslo"
        chmod 600 "$plik" "$KLUCZE/nexus-release.jks"
    )
}

zainstaluj_jdk
zainstaluj_sdk
if [ "$TYLKO_NARZEDZIA" = 1 ]; then
    echo "Narzędzia gotowe: JDK $JDK, SDK $SDK."
    exit 0
fi
klucz_podpisu

krok "Zależności Capacitor (npm ci) i synchronizacja projektu"
cd "$REPO/android"
npm ci --no-audit --no-fund
npx cap sync android
if [ "$TESTY" = 1 ]; then
    krok "Testy skryptów mostka WebView (Node)"
    node scripts/test-native-api.mjs
fi

krok "Budowa Gradle"
cd "$REPO/android/android"
printf 'sdk.dir=%s\n' "$SDK" > local.properties
zadania=(lintRelease assembleRelease)
if [ "$TESTY" = 1 ]; then
    zadania=(testReleaseUnitTest "${zadania[@]}")
fi
# Liczba równoległych procesów roboczych Gradle. Domyślnie Gradle bierze tyle, ile rdzeni
# (tu 24) i uruchamia tyle samo demonów AAPT2. Na maszynie zajętej innymi budowami kończy
# się to „AAPT2 … Daemon startup failed” — proces nie ma się gdzie rozwidlić. Ograniczenie
# kosztuje kilkanaście sekund, a zdejmuje całą klasę nieodtwarzalnych awarii.
ROBOTNICY="${DANACO_NEXUS_1_GRADLE_WORKERS:-4}"
# Wersja z wydania (tools/nexus/release-checks/clients.sh): DANACO_NEXUS_1_VERSION → versionName, DANACO_NEXUS_1_VERSION_CODE →
# versionCode (rośnie z każdym wydaniem); bez nich wartości domyślne z build.gradle.
WERSJA_ANDROID=()
if [ -n "${DANACO_NEXUS_1_VERSION:-}" ]; then WERSJA_ANDROID+=("-PnexusVersionName=$DANACO_NEXUS_1_VERSION"); fi
if [ -n "${DANACO_NEXUS_1_VERSION_CODE:-}" ]; then WERSJA_ANDROID+=("-PnexusVersionCode=$DANACO_NEXUS_1_VERSION_CODE"); fi
# Plik klucza idzie osobnym parametrem: storeFile w keystore.properties to ścieżka bezwzględna
# z chwili generowania i po przeniesieniu katalogu $KLUCZE przestaje się zgadzać.
./gradlew --no-daemon --console=plain --max-workers="$ROBOTNICY" \
  -Pnexus.keystore="$KLUCZE/keystore.properties" \
  -Pnexus.keystoreFile="$KLUCZE/nexus-release.jks" "${WERSJA_ANDROID[@]}" "${zadania[@]}"

krok "Weryfikacja podpisu i kopiowanie wyniku"
apk="app/build/outputs/apk/release/app-release.apk"
"$SDK/build-tools/36.0.0/apksigner" verify --print-certs "$apk" | grep -E 'Signer #1 certificate (DN|SHA-256)'
if ! sprawdz_odcisk_apk "$apk"; then
    if [ "$NOWY_KLUCZ" != 1 ]; then
        echo "Budowa przerwana: APK nie trafia do $WYJSCIE (sprawdź KLUCZE i apps/nexus-android/scripts/compare-fingerprint.sh)." >&2
        exit 1
    fi
    echo "Nowy klucz (--nowy-klucz): po decyzji o wydaniu wpisz jego odcisk do $ODCISK_PLIK" >&2
    echo "i poinformuj użytkowników, że muszą odinstalować aplikację i zainstalować ją ponownie." >&2
fi
mkdir -p "$WYJSCIE"
cp -f "$apk" "$WYJSCIE/nexus-android.apk"
cp -f app/build/reports/lint-results-release.html "$WYJSCIE/lint-results.html" 2>/dev/null || true
sha256sum "$WYJSCIE/nexus-android.apk"
echo "Gotowe: $WYJSCIE/nexus-android.apk"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
