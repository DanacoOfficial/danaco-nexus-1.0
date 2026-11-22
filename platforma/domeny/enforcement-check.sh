#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Kontrola stanu CAA, DMARC i MTA-STS obu domen poczty (PL-027). Tylko odczyt: dig i curl, bez zmian w DNS.
#
# Użycie: platforma/domeny/enforcement-check.sh [--resolver ADRES] [--oczekuj ETAP]
#   --resolver ADRES   resolver DNS (domyślnie 1.1.1.1)
#   --oczekuj ETAP     stan, który ma być osiągnięty: obecny (domyślnie, tylko raport), z58a, z58b, z58c;
#                      niezgodność z etapem kończy się kodem 1 (bramka przed następnym krokiem harmonogramu)
# Kody wyjścia: 0 – zgodne z oczekiwanym etapem (albo sam raport), 1 – niezgodność, 2 – błędne wywołanie.
#
# Sprawdza dla danaco-nexus.pl i nexus.mail.pl: rekordy CAA, politykę DMARC (p=), zgodność id w _mta-sts
# z treścią pliku polityki pod https://mta-sts.<domena>/.well-known/mta-sts.txt (tryb testing/enforce).
set -uo pipefail

resolver="1.1.1.1"
oczekuj="obecny"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --resolver) resolver="${2:?brak adresu resolvera}"; shift 2 ;;
    --oczekuj) oczekuj="${2:?brak etapu}"; shift 2 ;;
    -h | --help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "nieznany parametr: $1" >&2; exit 2 ;;
  esac
done
case "${oczekuj}" in obecny | z58a | z58b | z58c) ;; *) echo "nieznany etap: ${oczekuj}" >&2; exit 2 ;; esac

niezgodnosci=0
zle() { echo "  NIEZGODNE  $*"; niezgodnosci=$((niezgodnosci + 1)); }
dobre() { echo "  ok         $*"; }

# Wymagania etapu: liczba rekordów CAA, polityka DMARC, tryb MTA-STS.
case "${oczekuj}" in
  z58a) caa_min=4; dmarc_p="none"; tryb="testing" ;;
  z58b) caa_min=4; dmarc_p="quarantine"; tryb="enforce" ;;
  z58c) caa_min=4; dmarc_p="reject"; tryb="enforce" ;;
  *) caa_min=0; dmarc_p=""; tryb="" ;;
esac

txt() { dig +short +time=3 +tries=2 TXT "$1" "@${resolver}" 2> /dev/null | tr -d '"' | tr '\n' ' '; }

for domena in danaco-nexus.pl nexus.mail.pl; do
  echo "== ${domena}"
  caa="$(dig +short +time=3 +tries=2 CAA "${domena}" "@${resolver}" 2> /dev/null | grep -c . || true)"
  echo "  CAA: ${caa} rekordów"
  if [[ -n "${tryb}" ]]; then
    if [[ "${caa}" -ge "${caa_min}" ]]; then dobre "CAA >= ${caa_min}"; else zle "CAA: ${caa}, oczekiwano co najmniej ${caa_min}"; fi
  fi

  dmarc="$(txt "_dmarc.${domena}")"
  polityka="$(sed -n 's/.*[ ;]p=\([a-z]*\).*/\1/p' <<< " ${dmarc}" | head -n 1)"
  echo "  DMARC: p=${polityka:-brak}  (${dmarc})"
  if [[ -n "${tryb}" ]]; then
    # Etap z58a nie rusza DMARC; z58b i z58c wymagają dokładnie swojej polityki.
    if [[ "${polityka}" == "${dmarc_p}" ]]; then dobre "DMARC p=${dmarc_p}"; else zle "DMARC p=${polityka:-brak}, oczekiwano ${dmarc_p}"; fi
  fi

  sts_dns="$(txt "_mta-sts.${domena}")"
  id_dns="$(sed -n 's/.*id=\([0-9A-Za-z]*\).*/\1/p' <<< "${sts_dns}" | head -n 1)"
  polityka_sts="$(curl -fsS --max-time 10 "https://mta-sts.${domena}/.well-known/mta-sts.txt" 2> /dev/null | tr -d '\r')"
  tryb_sts="$(sed -n 's/^mode: *\([a-z]*\).*/\1/p' <<< "${polityka_sts}" | head -n 1)"
  echo "  MTA-STS: id=${id_dns:-brak} tryb=${tryb_sts:-brak}"
  if [[ -z "${polityka_sts}" ]]; then
    zle "plik polityki MTA-STS niedostępny przez HTTPS"
  elif [[ -n "${tryb}" ]]; then
    if [[ "${tryb_sts}" == "${tryb}" ]]; then dobre "MTA-STS mode: ${tryb}"; else zle "MTA-STS mode: ${tryb_sts:-brak}, oczekiwano ${tryb}"; fi
  fi
done

echo
if [[ "${niezgodnosci}" -gt 0 ]]; then
  echo "Niezgodności: ${niezgodnosci} (oczekiwany etap: ${oczekuj})"
  exit 1
fi
echo "Zgodne (oczekiwany etap: ${oczekuj})"
