# Danaco Nexus 1.0 — dokumentacja platformy

Opis całości: z jakich aplikacji składa się Nexus 1.0, gdzie działają, jak się ze sobą łączą i jak się je wydaje.
Szczegóły każdej aplikacji są w jej repozytorium (`README.md` i `dokumentacja/`, w Nexus One `docs/`); spis wszystkich
dokumentów z odnośnikami: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/docs/README.md`.

## Aplikacje

| Aplikacja | Co robi | Adres publiczny | Zaplecze na serwerze |
|---|---|---|---|
| Nexus Home | strona marki (stronę `danaco-nexus.pl` obsługuje Home, nie osobna witryna; decyzja o obsłudze witryny przez Home), prezentacja produktów, zakładanie konta (konto z adresem `@nexus.mail.pl` i wyborem planu, decyzja o zakładaniu konta w Nexus Home), logowanie (dostawca OIDC) dla wszystkich aplikacji, plany, płatności, kredyty (grup, czyli planu „Grupa”, nie ma) | `danaco-nexus.pl` (`www.` → 301) | `danaco-nexus-home.service`, 127.0.0.1:8920 |
| Nexus | aplikacja z agentem AI: czat, moduły, pliki, poczta, Kod, chmura | `app.danaco-nexus.pl`, API `api.danaco-nexus.pl` | `danaco-nexus-api.service` 127.0.0.1:8930, `danaco-nexus-worker.service` |
| Witryna Nexusa | strona produktu Nexus (część aplikacji Nexus, osobny produkt wobec aplikacji — witryna z 28.09.2026 jest wycofana) | `nexus.danaco-nexus.pl` | `danaco-nexus-api.service` 127.0.0.1:8930, wydawana razem z Nexusem |
| Nexus One | przeglądarka (Chromium) z kontem, Sync i aktualizacjami | `one.danaco-nexus.pl` (302 na prezentację w Nexus Home); usługi pod `api.danaco-nexus.pl/nexus-one2/…` | stos Docker etapu (konto/Gaia, Sync, serwer aktualizacji) |
| Nexus Mail | poczta: webmail, Account Center, administracja, asystent | `poczta.danaco-nexus.pl` (serwer Caddy przekazuje do webmaila `127.0.0.1:8910`, `/ustawienia` i `/admin` do ich usług oraz JMAP i DAV do serwera poczty `127.0.0.1:8080`) | kod gotowy, bez wdrożenia produkcyjnego |
| Chmura | Nextcloud dla kont Nexusa; logowanie jednokrotne przez sesję aplikacji Nexus (serwer Caddy pyta `forward_auth` aplikację `/api/auth/sso` i przekazuje tożsamość nagłówkiem z sekretem), a nie przez token Nexus Home; konta i limit miejsca z planu zakłada Nexus | `cloud.danaco-nexus.pl` | `danaco-nexus-cloud.service`, 127.0.0.1:8940 |
| Serwer poczty | Stalwart dla `danaco-nexus.pl` i `nexus.mail.pl` (IMAP, SMTP) | `mail.danaco-nexus.pl` (MX), `nexus.mail.pl` | `danaco-mail-server.service` |

Przedsionki (test end-to-end przed produkcją, zabezpieczone hasłem): `test.` (Nexus Home), `test-app.` (Nexus),
`test-nexus.` (witryna), `test-one.`, `test-poczta.`. Przedsionek służy wyłącznie do testu; po teście wydanie
idzie od razu na produkcję.

Adresy usług Nexus One `…/nexus-one2/…` są wkompilowane w wydaną przeglądarkę i zostają bez zmian, choć po stronie
serwera Nexus One nie nosi już nazwy „nexus-one2”.

## Konta

Konta są wyłącznie w Nexus Home. Pozostałe aplikacje nie czytają bazy kont — pytają Nexus Home przez API:

- logowanie: OIDC z PKCE (klienci `nexus-web`, `nexus-one-desktop`, `nexus-one-android`, klienci Nexus Mail);
- dostęp i rozliczenie: `/api/dostep/*` z kluczem aplikacji (`nexus-home-cli klucz-aplikacji <aplikacja>`);
- każde konto ma dostęp do Nexusa, Nexus One i Nexus Mail (decyzja właściciela 07.10.2026);
- usunięcie konta w Nexus Home usuwa dane konta w pozostałych aplikacjach (Sync: kolejka usunięć Nexus Home,
  umowa `umowy/sync`; Nexus i Nexus Mail: sprawdzanie konta w Nexus Home).

Umowy między aplikacjami (OpenAPI i testy zgodności) są w `umowy/`. Kontrola wydania aplikacji sprawdza, że zmiana nie
łamie umowy, a aplikacje korzystające — że działają z wersją z produkcji.

## Repozytoria

- Nexus Home, Nexus Mail i Nexus One mają repozytoria wewnętrzne w drzewie głównym repozytorium głównego:
  `repositories/danaco-nexus-1.0/internal-repositories/<aplikacja>` (katalog ignorowany, własna historia, gałęzie i worktree
  w `repositories/worktrees/<aplikacja>/`). Tam toczy się praca nad kodem aplikacji.
- Repozytorium główne (`repositories/danaco-nexus-1.0`, GitHub `DanacoGroup/danaco-nexus-1.0`) dostaje drzewo `main`
  repozytoriów wewnętrznych do katalogów `<aplikacja>/` przez `tools/sync-wewnetrzne eksportuj` (jednokierunkowo, kontrola
  rozjazdu przy commicie i przy budowie wydania) i trzyma części wspólne: `platforma/`, `umowy/`, `testy-e2e/`,
  `dokumentacja/`, `wydania/`, `tools/`. Katalogów tych aplikacji w repozytorium głównym się nie edytuje. Nexus ma jeszcze
  osobne repozytorium `repositories/nexus` (do włączenia do mechanizmu).
- GitHub służy wyłącznie jako zdalne repozytorium, bez GitHub Actions.

## Układ katalogów

```text
/danaco-nexus/danaco-projects/danaco-nexus-1.0/
├── repositories/
│   ├── nexus/                    repozytorium Nexusa (do włączenia do internal-repositories/)
│   ├── danaco-nexus-1.0/         repozytorium główne; internal-repositories/{nexus-home,nexus-mail,nexus-one}/
│   │                             — repozytoria wewnętrzne (ignorowane, eksport: tools/sync-wewnetrzne)
│   └── worktrees/                drzewa robocze gałęzi w toku
├── releases/<aplikacja>/         wydania (tylko do odczytu; pliki wspólne jako twarde dowiązania)
│   └── rollback/                 punkty cofnięcia 1…20 i bazowy (dowiązania do wydań)
├── environments/
│   ├── staging/<aplikacja>/      przedsionek: app (dowiązanie na wydanie), config/, data/
│   └── production/<aplikacja>/   produkcja: app, config/, data/
├── build/                        drzewa budowy (Chromium Nexus One)
├── materials/                    materiały projektowe (nie kod)
└── docs/                         spis dokumentacji wszystkich repozytoriów (docs/README.md), spis marki
                                  i systemów projektowych (docs/projekt/), audyty
```

Sekrety etapów: `/etc/danaco/secrets/danaco-nexus-1.0/<aplikacja>/{staging,production}`.
Dzienniki: `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/{build,staging,production}` (dzienniki serwera Caddy w
podkatalogach `caddy/`). Źródła Chromium są programem serwera (`/danaco-nexus/danaco-programs/code/chromium`), drzewo budowy
przeglądarki — w `build/`.

## Wydania

Wspólne skrypty `wydania/` (opis: `wydania/README.md`), konfiguracja aplikacji w `wydania/<aplikacja>.conf`:

1. `zbuduj.sh <aplikacja>` — kopia budowy z `main`, pełna kontrola (testy aplikacji, umowy), wydanie w `releases/<aplikacja>/`.
2. `wypchnij.sh <aplikacja> przedsionek` — test dymny z logowaniem; `wypchnij.sh <aplikacja> produkcja` — od razu
   po teście. Wersja powstaje z `origin/main` repozytorium głównego, więc przed budową: `tools/sync-wewnetrzne/sync-wewnetrzne
   eksportuj <aplikacja>` i push (kopia-budowy.sh wstrzymuje wersję przy rozjeździe z repozytorium wewnętrznym).
3. `cofnij.sh <aplikacja> N` — powrót do punktu przywracania N w kilka sekund.

## Platforma

`platforma/` w repozytorium głównym: rekordy DNS (`domeny/`, OVH), konfiguracje Caddy wszystkich domen (`caddy/`),
szablony jednostek systemd (`jednostki/`), kontrole serwera i powiadomienia (`kontrole/`).
