<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0079-route-updates-desktop.md -->
<!-- Responsibility:   Documents 0079-route-updates-desktop.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0079: Trasa aktualizacji aplikacji desktop

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/desktop-releases/`, `GET /desktop-releases/{platforma}/{wersja}`, `aplikacja/apps/desktop/src-tauri/tauri.conf.json`

## Kontekst

Aplikacja desktop pyta o aktualizację adres `https://mail.danaco-nexus.pl/desktop-releases/{{target}}-{{arch}}/{{current_version}}`; serwer Caddy
odpowiadała 404 i aplikacja wyłączała sprawdzanie (`docs/architecture/nexus/blokady.md`). Aktualizacje podpisuje klucz właściciela (`updater-klucz`).

## Rozważone warianty

| Kryterium | Statyczne pliki w konfiguracji serwera Caddy | Trasa płaszczyzny sterowania z manifestem |
|---|---|---|
| Odpowiedź zależna od wersji aplikacji (204, gdy aktualna) | wymaga pliku na każdą wersję | tak |
| Nowa usługa | nie | nie |
| Walidacja manifestu | brak | schemat, adresy https, porównanie wersji |

## Decyzja

Płaszczyzna sterowania czyta plik `latest.json` z katalogu `DESKTOP_RELEASES_DIR` (wolumen tylko do odczytu; etap: `data/desktop-releases`) i
odpowiada formatem aktualizatora Tauri: 200 z `version`, `url`, `signature` (oraz `notes`, `pub_date`), gdy wersja z manifestu jest nowsza od
`{{current_version}}` i platforma ma pakiet; 204, gdy aplikacja jest aktualna albo platforma nie ma pakietu; 404, gdy manifestu nie ma
lub jest niepoprawny (aplikacja przełącza się wtedy na „nie obsługiwane” i nie powtarza sprawdzania). Pakiety i podpisy przygotowuje krok wydania
desktopu; trasa ich nie przechowuje ani nie podpisuje.

## Konsekwencje

- Do włączenia aktualizacji brakuje wyłącznie klucza podpisu (właściciel) i wgrania `latest.json` oraz pakietów pod adresy z manifestu.
- Produkcyjny serwer Caddy musi przekazać `/desktop-releases/*` pod hostem z `tauri.conf.json` do płaszczyzny sterowania (`platforma/caddy`).
- Host `mail.danaco-nexus.pl` z `tauri.conf.json` jest hostem serwera poczty; adres serwera Caddy aplikacji webowej to `poczta.danaco-nexus.pl` (ADR-0032) — host w
  konfiguracji aktualizatora do potwierdzenia przez zakres klientów.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
