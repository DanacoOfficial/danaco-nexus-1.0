# ADR-0040: Decyzje właściciela z 30.09.2026 — platformy, hosting, ochrona, klucze, Android

- Status: zaakceptowana
- Data: 2026-09-30

## Decyzje
1. **Platformy pierwszego wydania:** Linux, Windows, macOS i Android.
2. **Hosting usług produkcyjnych** (Account, Sync, Cloud, Assistant, serwer aktualizacji):
   serwer `danaco-nexus`, tak jak usługi Danaco Nexus — jednostki systemd, brama Caddy
   (`/etc/caddy/witryny/*.caddy`), wspólne PostgreSQL 18 i Valkey z `/danaco/uslugi`.
   Warstwa Helm/Terraform zostaje jako opcja, nie jest ścieżką wdrożenia.
3. **Ochrona przed złośliwymi stronami:** otwarte listy zagrożeń domyślnie, Google Safe
   Browsing jako wybór użytkownika (opt-in) — uzupełnienie ADR-0010.
4. **Klucze kryptograficzne:** klucz CUP serwera aktualizacji i klucz OpenPGP repozytoriów
   apt/yum generowane na `danaco-nexus` (zamyka B-04 po wygenerowaniu).
5. **Android:** zakres „rdzeń + usługi” (przeglądarka z brandingiem, `nexus://`, logowanie
   kontem, Sync, dostęp do Cloud i asystenta; bez sidebara i Workspaces w wersji desktopowej);
   dystrybucja przez Google Play i własny APK.
6. **Konta:** jedno konto dla usług powiązanych — Nexus One zakłada konto tak jak Danaco Nexus;
   użytkownik tylko Nexus One ma ograniczony zakres. Adresy usług w domenie `danaco-nexus.pl`
   (chmura osobista: `cloud.danaco-nexus.pl`). Projekt integracji — ADR-0041.

## Konsekwencje
- macOS: Chromium nie ma oficjalnej budowy macOS z Linuksa; sposób budowy i podpisu do ustalenia
  (maszyna macOS lub runner CI; B-05).
- Android wymaga zależności Androida w checkoutcie Chromium (~40 GB) i celu `chrome_public_apk`.
- Serwer aktualizacji i repozytoria pakietów pod `danaco-nexus.pl` zamiast `nexus-one.app`
  (łatka 080 i `docs/research/update-server-notes.md` do zmiany).
