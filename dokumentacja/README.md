<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Danaco Nexus 1.0 — dokumentacja platformy

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Klasa dokumentu** | Opis platformy |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |
| **Odbiorcy** | Danaco Official · konto `danaco-official` · sesje Danaco Agent pracujące w projekcie |
| **Zakres** | aplikacje Nexus 1.0, adresy, konta, repozytoria, układ katalogów projektu, wydania, platforma serwera |
| **Poza zakresem** | szczegóły aplikacji (dokumenty w repozytoriach aplikacji); spis wszystkich dokumentów: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/docs/README.md` |

Opis całości: z jakich aplikacji składa się Nexus 1.0, gdzie działają, jak się ze sobą łączą i jak się je wydaje.
Szczegóły każdej aplikacji są w jej katalogu (`README.md` i `dokumentacja/`, w Nexus One `docs/`). Ścieżki w tekście są
bezwzględne; skróty: `$PROJ` = `/danaco-nexus/danaco-projects/danaco-nexus-1.0`, `$MONO` =
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0`.

## Spis treści

1. [Aplikacje](#1-aplikacje)
2. [Konta i dostęp](#2-konta-i-dostęp)
3. [Repozytoria](#3-repozytoria)
4. [Układ katalogów projektu](#4-układ-katalogów-projektu)
5. [Wydania](#5-wydania)
6. [Platforma serwera](#6-platforma-serwera)
7. [Kryteria odbioru](#7-kryteria-odbioru)

## 1. Aplikacje

| Aplikacja (element wydania) | Co robi | Adres publiczny | Zaplecze na serwerze |
|---|---|---|---|
| Nexus Home (`nexus-home`) | strona marki `danaco-nexus.pl` (decyzja 41), prezentacja produktów, zakładanie konta (adres `@nexus.mail.pl` i wybór planu, decyzja 33), dostawca OIDC dla wszystkich aplikacji, plany, płatności (Stripe), kredyty | `danaco-nexus.pl` (`www.` → 301) | `danaco-nexus-home.service` 127.0.0.1:8920, staging `danaco-nexus-home-staging.service` 127.0.0.1:8921 |
| Program kont (`nexus-accounts`) | baza i zarządzanie kontami klientów Nexus Home, logowanie, sesje, drugi składnik, OIDC, SSO i SAML jako osobny program (decyzje D4, D5 planu wykonawczego); w przygotowaniu (pakiet P1) | trasy kont pod `danaco-nexus.pl` (blok tras w `$MONO/platforma/caddy/danaco-nexus-home.caddy`) | konto systemowe `danaco-nexus-auth` (UID 1070); planowane `danaco-nexus-accounts.service` 127.0.0.1:8922 i `danaco-nexus-accounts-staging.service` 127.0.0.1:8923, sekrety `/etc/danaco/secrets/danaco-nexus-1.0/nexus-accounts/<etap>/`; katalogi `releases/nexus-accounts` i `environments/<etap>/nexus-accounts` powstają przy pierwszym wydaniu |
| Nexus (`nexus`) | aplikacja z agentem AI: czat, moduły, pliki, poczta, Kod, chmura | `app.danaco-nexus.pl`, API `api.danaco-nexus.pl` | `danaco-nexus-api.service` 127.0.0.1:8930, `danaco-nexus-worker.service`; staging `danaco-nexus-staging.service` 127.0.0.1:8950 |
| Witryna Nexusa | strona produktu Nexus, część aplikacji Nexus (`nexus/frontend/src/landing`, portal), wydawana razem z Nexusem | `nexus.danaco-nexus.pl` | `danaco-nexus-api.service` 127.0.0.1:8930 |
| Nexus One (`nexus-one`) | przeglądarka (Chromium) z kontem, Sync i aktualizacjami; Windows x64 i Android w 1.0, macOS po 1.0 (D9) | `one.danaco-nexus.pl` (302 na prezentację w Nexus Home); usługi pod `api.danaco-nexus.pl/nexus-one2/…` | stos Docker etapu (konto/Gaia, Sync, serwer aktualizacji), `danaco-nexus-one@<etap>.service` |
| Nexus Mail (`nexus-mail`) | poczta: webmail, Account Center, administracja, asystent; aplikacje na komputery i telefony w 1.0, macOS i iOS w 1.1 (D9) | `poczta.danaco-nexus.pl` (webmail `127.0.0.1:8910`, `/ustawienia` i `/admin` do ich usług, JMAP i DAV do serwera poczty `127.0.0.1:8080`); staging `test-poczta.danaco-nexus.pl` | staging wdrożony (`danaco-nexus-mail@staging.service`, wydanie `nr-10`); produkcja niewdrożona |
| Chmura | Nextcloud dla kont Nexusa; logowanie jednokrotne przez sesję aplikacji Nexus (`forward_auth` do `/api/auth/sso`, tożsamość w nagłówku z sekretem), konta i limit miejsca z planu zakłada Nexus | `cloud.danaco-nexus.pl` | `danaco-nexus-cloud.service` 127.0.0.1:8940 |
| Serwer poczty | Stalwart dla `danaco-nexus.pl` i `nexus.mail.pl` (IMAP, SMTP); poza wydaniami Nexus 1.0 | `mail.danaco-nexus.pl` (MX), `nexus.mail.pl` | `danaco-mail-server.service` |

Staging (test przed produkcją, za hasłem): `test.` (Nexus Home), `test-app.` (Nexus), `test-nexus.` (witryna),
`test-one.` (Nexus One), `test-poczta.` (Nexus Mail). Testy end-to-end stagingu: `wydania/e2e.sh staging`
(opis: `$MONO/testy-e2e/README.md`).

Adresy usług Nexus One `…/nexus-one2/…` są wkompilowane w wydaną przeglądarkę i zostają bez zmian, choć po stronie
serwera Nexus One nie nosi już nazwy „nexus-one2”. Cały ruch wychodzący Nexus przechodzi przez bramę
`danaco-api-gateway`, osobne środowisko spoza projektu (D7).

## 2. Konta i dostęp

Konto klienta jest kontem Nexus Home; bazą i zarządzaniem kont zajmuje się program kont (`nexus-accounts`, konto
systemowe `danaco-nexus-auth`), a Nexus Home zostaje programem planów, płatności i strony. Pozostałe aplikacje nie
czytają bazy kont — pytają przez API:

- logowanie: OIDC z PKCE (klienci `nexus-web`, `nexus-one-desktop`, `nexus-one-android`, klienci Nexus Mail);
- token logowania (`id_token`, `userinfo`) służy wyłącznie uwierzytelnieniu: `sub`, adres, nazwa (D3);
- plan, rozliczenie, limity i dostęp do aplikacji są przy identyfikatorze konta (`sub`); aplikacje czytają je
  z `/api/dostep/*` kluczem aplikacji (`nexus-home-cli klucz-aplikacji <aplikacja>`);
- każde konto ma dostęp do Nexusa, Nexus One i Nexus Mail (decyzja Danaco Official);
- usunięcie konta usuwa dane konta w pozostałych aplikacjach (Sync: kolejka usunięć, umowa `umowy/sync`; Nexus
  i Nexus Mail: sprawdzanie konta przez API).

Umowy między aplikacjami (OpenAPI i testy zgodności) są w `$MONO/umowy/` (opis: `$MONO/umowy/README.md`). Kontrola
wydania aplikacji sprawdza, że zmiana nie łamie umowy, a aplikacje korzystające — że działają z wersją z produkcji.

## 3. Repozytoria

| Repozytorium | Ścieżka | Co zawiera |
|---|---|---|
| główne | `$MONO` (GitHub `DanacoGroup/danaco-nexus-1.0`, zdalne `origin`) | aplikacja Nexus (`nexus/`), części wspólne (`platforma/`, `umowy/`, `testy-e2e/`, `dokumentacja/`, `wydania/`, `tools/`) i eksport repozytoriów wewnętrznych do `nexus-home/`, `nexus-mail/`, `nexus-one/` |
| wewnętrzne | `$MONO/internal-repositories/{nexus-home,nexus-mail,nexus-one}` | kod Nexus Home (z programem kont), Nexus Mail i Nexus One; katalog ignorowany przez repozytorium główne, własna historia i gałęzie, bez zdalnych |

Zasady:

- Nexus zostaje w repozytorium głównym, w katalogu `nexus/`, bez repozytorium wewnętrznego (decyzja planu
  wykonawczego, rozdz. 12 krok 3): wydania Nexusa budują się z `origin/main` repozytorium głównego, a osobne
  repozytorium `repositories/nexus` zostało włączone do katalogu `nexus/` i nie istnieje.
- Katalogi `nexus-home/`, `nexus-mail/`, `nexus-one/` repozytorium głównego zmienia wyłącznie
  `$MONO/tools/sync-wewnetrzne/sync-wewnetrzne eksportuj <komponent>` (jednokierunkowo; hak `pre-commit` odrzuca
  edycję z pominięciem eksportu; zgodność: `sync-wewnetrzne sprawdz`).
- Drzewa robocze gałęzi w toku: `$PROJ/worktrees/<repozytorium>/<gałąź>` (`git worktree add`), usuwane po scaleniu.
- Wysyłka repozytorium głównego: `sudo danaco-git-push $MONO origin main`. GitHub służy wyłącznie jako zdalne
  repozytorium, bez GitHub Actions.
- Projekt nie ma repozytorium serwerowego: dawne gołe repozytorium `$PROJ/repository.git` (stan z 21.10.2026) jest
  wycofane i usuwane przez kosz razem z odwołaniami w konfiguracji serwera (decyzja Danaco Official D27, 15.11.2026).
- Decyzje architektoniczne warstwy wspólnej (brama, umowy, wydania): `$MONO/dokumentacja/adr/` (seria od 0052).

## 4. Układ katalogów projektu

```text
/danaco-nexus/danaco-projects/danaco-nexus-1.0/
├── repositories/
│   └── danaco-nexus-1.0/          repozytorium główne; nexus/ (Nexus), internal-repositories/{nexus-home,nexus-mail,nexus-one}/
├── worktrees/<repozytorium>/<gałąź>/   drzewa robocze gałęzi w toku
├── releases/<element>/            wersje (tylko do odczytu) i rollback/ (punkty przywracania 1…20 i bazowy)
├── environments/
│   ├── staging/<element>/         current (dowiązanie na wersję; Nexus Mail także app), config/, data/
│   └── production/<element>/      jak staging (Nexus Mail bez produkcji)
├── build/                         drzewa budowy (Chromium Nexus One)
├── materials/                     materiały projektowe (nie kod)
└── docs/                          spis dokumentacji (docs/README.md) i spis marki oraz systemów projektowych (docs/project/)
```

Elementy wydań: `nexus`, `nexus-home`, `nexus-mail`, `nexus-one`; `nexus-accounts` dochodzi przy pierwszym
wydaniu programu kont. Sekrety etapów: `/etc/danaco/secrets/danaco-nexus-1.0/<element>/{staging,production}`.
Dzienniki: `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<element>/{build,staging,production}` (dzienniki
serwera Caddy w podkatalogach `caddy/`). Źródła Chromium są programem serwera
(`/danaco-nexus/danaco-programs/code/chromium`), drzewo budowy przeglądarki — w `$PROJ/build/`.

## 5. Wydania

Wspólne skrypty w `$MONO/wydania/` (opis: `$MONO/wydania/README.md`), konfiguracja elementu w
`$MONO/wydania/<element>.conf`:

1. `wydania/zbuduj.sh <element>` — czysta kopia `origin/main`, pełna kontrola (testy aplikacji, umowy), wersja
   w `releases/<element>/`. Przed budową elementu z repozytorium wewnętrznego: `sync-wewnetrzne eksportuj
   <komponent>` i wysyłka (`kopia-budowy.sh` wstrzymuje wersję przy rozjeździe).
2. `wydania/wypchnij.sh <element> staging` — wersja na staging i test dymny z logowaniem; `wydania/e2e.sh staging`
   — testy end-to-end; `wydania/wypchnij.sh <element> production` — to, co stoi na stagingu.
3. `wydania/cofnij.sh <element> N` — powrót produkcji do punktu przywracania N bez budowania.

## 6. Platforma serwera

`$MONO/platforma/` jest źródłem wszystkiego, co dotyczy usług Nexus (D7): rekordy DNS (`domeny/`), konfiguracje
Caddy domen Nexus (`caddy/`), szablony jednostek systemd (`jednostki/`), kontrole serwera i powiadomienia
(`kontrole/`). Pliki na serwerze wdraża `danaco-config-deploy` z repozytorium konfiguracji
`/danaco-nexus/danaco-config`; stan włączenia jednostek prowadzi
`/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`.

## 7. Kryteria odbioru

| Warunek | Sprawdzenie |
|---|---|
| Ścieżki z rozdz. 4 istnieją | `ls -d /danaco-nexus/danaco-projects/danaco-nexus-1.0/{repositories/danaco-nexus-1.0/internal-repositories,worktrees,releases,environments/staging,environments/production,build,materials,docs/project}` — kod 0 |
| Nexus nie ma repozytorium wewnętrznego | `test ! -e /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus && test -d /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus` — kod 0 |
| Repozytoria wewnętrzne zgodne z eksportem | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/tools/sync-wewnetrzne/sync-wewnetrzne sprawdz` — kod 0 |
| Odnośniki względne dokumentu wskazują istniejące pliki | dla każdego wyniku `rg -o '\]\(([^)#]+)' --replace '$1' dokumentacja/README.md` — `test -e dokumentacja/<odnośnik>` kod 0 |
