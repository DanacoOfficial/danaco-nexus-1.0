#!/usr/bin/env bash
# Zmiany serwera z rundy 4 (30.09–01.10.2026), których nie da się przenieść jako pliki pakietu: osobne instalacje
# komponentów agenta w /danaco/programy (bez dowiązań do /danaco/uslugi, których piaskownica run_program nie widzi)
# i wspólna pamięć pobranych wersji Bazela. Idempotentny: sudo bash zmiany-poza-plikami-r5.sh
#
#   kod/java/jdk-21          Eclipse Temurin 21.0.12.1+1 (linux x64), archiwum sprawdzone SHA-256; katalog root:root 0755
#                            w miejscu dowiązania do /danaco/uslugi/java/jdk-21 (JDK usług zostaje bez zmian)
#   serwery/languagetool     LanguageTool 6.6, archiwum sprawdzone SHA-256; katalog root:root 0755 w miejscu dowiązania
#                            do /danaco/uslugi/languagetool (usługa danaco-nexus-languagetool zostaje bez zmian)
#   /danaco/cache/bazelisk   BAZELISK_HOME nakładek bin/bazel i bin/bazelisk (admin:programy-zapis 2775, ACL domyślne
#                            grupy); wstępnie pobrany Bazel 9.2.0, odczyt dla wszystkich – piaskownica montuje
#                            /danaco/cache tylko do odczytu i bez sieci, więc używa wyłącznie pobranych wcześniej wersji
# Pliki WERSJA, nakładki bin/ i wpisy rejestru są plikami pakietu (wgraj.sh --przywroc). Po skrypcie:
# python3 /danaco/programy/katalog/zbuduj_indeks.py
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root: sudo bash $0" >&2; exit 1; }
KORZEN=${DANACO_KORZEN:-/danaco}
P=$KORZEN/programy
ROB=$(mktemp -d)
trap '/usr/bin/rm -rf "$ROB"' EXIT

JDK_URL=https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.12.1%2B1/OpenJDK21U-jdk_x64_linux_hotspot_21.0.12.1_1.tar.gz
JDK_SHA=ce79869e1307ed8ee1e2baa86a412b1eb5b75d10a01006d788a6f968bcfaee94
LT_URL=https://languagetool.org/download/LanguageTool-6.6.zip
LT_SHA=53600506b399bb5ffe1e4c8dec794fd378212f14aaf38ccef9b6f89314d11631
BAZEL_WERSJA=9.2.0

pobierz() { # $1 = adres, $2 = SHA-256, $3 = plik docelowy
  curl -fsSL -o "$3" "$1"
  echo "$2  $3" | sha256sum -c --quiet -
}

# Katalog w miejscu dowiązania: rozpakowanie obok, sprawdzenie, podmiana (unlink, mv) – bez zmiany celu dowiązania.
zainstaluj() { # $1 = cel, $2 = katalog rozpakowany
  [ -L "$1" ] && unlink "$1"
  [ -e "$1" ] && { echo "$1 istnieje i nie jest dowiązaniem – pomijam"; return; }
  mv "$2" "$1"
  chown -R root:root "$1"
  chmod -R go-w "$1"
  chmod 0755 "$1"
}

JDK=$P/kod/java/jdk-21
if [ -d "$JDK" ] && [ ! -L "$JDK" ]; then
  echo "JDK: $JDK jest już katalogiem ($("$JDK/bin/java" -version 2>&1 | head -1))"
else
  pobierz "$JDK_URL" "$JDK_SHA" "$ROB/jdk.tar.gz"
  mkdir "$ROB/jdk" && tar -xzf "$ROB/jdk.tar.gz" -C "$ROB/jdk" --strip-components=1
  "$ROB/jdk/bin/java" -version 2>&1 | grep -q 'Temurin-21.0.12.1+1'
  zainstaluj "$JDK" "$ROB/jdk"
  echo "JDK: zainstalowany w $JDK"
fi

LT=$P/serwery/languagetool
if [ -d "$LT" ] && [ ! -L "$LT" ]; then
  echo "LanguageTool: $LT jest już katalogiem"
else
  pobierz "$LT_URL" "$LT_SHA" "$ROB/lt.zip"
  unzip -q "$ROB/lt.zip" -d "$ROB/lt"
  [ -f "$ROB/lt/LanguageTool-6.6/languagetool-commandline.jar" ]
  zainstaluj "$LT" "$ROB/lt/LanguageTool-6.6"
  echo "LanguageTool: zainstalowany w $LT"
fi

BZ=$KORZEN/cache/bazelisk
install -d -o admin -g programy-zapis -m 2775 "$BZ"
setfacl -d -m u::rwx,g::rwx,g:programy-zapis:rwx,m::rwx,o::rx "$BZ"
( cd "$ROB" && HOME=$ROB BAZELISK_HOME=$BZ USE_BAZEL_VERSION=$BAZEL_WERSJA "$P/kod/bazelisk/program/bazelisk" --version )
# bazelisk zakłada pliki z prawami 0600 i 0755: konta grupy dopisują wersje, inni (piaskownica) czytają.
chown -R admin:programy-zapis "$BZ"
chmod -R g+rwX,o+rX "$BZ"
find "$BZ" -type d -exec chmod g+s {} +
echo "Bazel: $(ls "$BZ/downloads/metadata/bazelbuild" | tr '\n' ' ')w $BZ"
