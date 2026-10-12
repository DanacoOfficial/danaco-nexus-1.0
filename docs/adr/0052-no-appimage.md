# ADR-0052: Brak formatu AppImage

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 45 rejestru: Linux dostaje `.deb` i `.rpm` z repozytoriów z aktualizacjami, bez AppImage)
- Data: 2026-10-11

## Kontekst
PRD §4 (Platformy) wymienia AppImage wśród formatów Linuksa. ADR-0040 (decyzje właściciela z 30.09) mówi tylko o
Linuksie, Windows, macOS i Androidzie, bez formatów. Linux dostaje dziś pakiety `.deb` i `.rpm` w repozytoriach apt i
dnf podpisanych kluczem OpenPGP (ADR-0047) oraz archiwum `.tar.xz`. Automatyczne aktualizacje Linuksa realizują
`apt upgrade` i `dnf upgrade`.

## Decyzja
Nexus One nie wytwarza AppImage w pierwszym wydaniu. Powody:
- AppImage nie ma własnego mechanizmu aktualizacji w obecnym stosie; wymagałby osobnego kanału (AppImageUpdate) obok
  repozytoriów pakietów, bez korzyści dla użytkowników dystrybucji z apt i dnf;
- przeglądarka Chromium używa `chrome-sandbox` z bitem setuid albo przestrzeni nazw użytkownika, co w AppImage
  (system plików FUSE bez setuid) wymusza tryb bez piaskownicy lub zależność od przestrzeni nazw;
- utrzymanie trzeciego formatu dla `linux-x64` bez zgłoszonej potrzeby użytkowników.

Użytkownik innej dystrybucji niż Debian, Ubuntu, Fedora, RHEL lub openSUSE korzysta z archiwum `.tar.xz`
(rozpakowanie do `/opt`).

## Konsekwencje
- Wymaganie AppImage z PRD §4 jest wykreślone decyzją właściciela z 12.10.2026 (pozycja 45): format Linuksa to `.deb` i `.rpm`
  z podpisanych repozytoriów apt i dnf z aktualizacjami; `.tar.xz` zostaje dla innych dystrybucji.
- PRD §4, `gates.md` (F8) i `DECISIONS.md` nie wymieniają AppImage jako wymagania; strona pobierania Nexus Home (zakres W6)
  nie oferuje AppImage.
- Powrót do tematu wymaga nowej decyzji właściciela.
