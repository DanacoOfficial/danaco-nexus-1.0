# ADR-0052: Brak formatu AppImage

- Status: proponowana (do potwierdzenia przez właściciela; do tego czasu AppImage nie jest wytwarzany)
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
- Wymaganie AppImage z PRD §4 uznaje się za nieobowiązujące w pierwszym wydaniu; PRD nie jest przepisywane, decyzja
  jest tu.
- Powrót do tematu wymaga decyzji właściciela (pytanie P-02 audytu: zakres platform i formatów).
