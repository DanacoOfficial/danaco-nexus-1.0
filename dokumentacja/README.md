# Danaco Nexus 1.0 — dokumentacja platformy

Opis całości: z jakich aplikacji składa się Nexus 1.0, gdzie działają, jak się ze sobą łączą i jak się je wydaje.
Szczegóły każdej aplikacji są w jej repozytorium (`<aplikacja>/README.md`, `<aplikacja>/docs/`).

Opis przedstawia układ docelowy po przełączeniu domen (konfiguracja bramy na gałęzi `domeny/przelaczenie`,
przełączenie wstrzymane decyzją właściciela 07.10.2026). Do przełączenia `danaco-nexus.pl` podaje aplikację Nexus,
`test.` — jej przedsionek, a Nexus Home działa tylko lokalnie (127.0.0.1:8920 i 8921).

## Aplikacje

| Aplikacja | Co robi | Adres publiczny | Zaplecze na serwerze |
|---|---|---|---|
| Nexus Home | strona marki, prezentacja produktów, zakładanie konta, logowanie (dostawca OIDC) dla wszystkich aplikacji, plany, płatności, grupy, kredyty | `danaco-nexus.pl` (`www.` → 301) | `danaco-nexus-home.service`, 127.0.0.1:8920 |
| Nexus | aplikacja z agentem AI: czat, moduły, pliki, poczta, Kod, chmura | `app.danaco-nexus.pl`, API `api.danaco-nexus.pl` | `danaco-nexus-api.service` 127.0.0.1:8930, `danaco-nexus-worker.service` |
| Witryna Nexusa | strona produktu Nexus | `nexus.danaco-nexus.pl` | pliki statyczne z wydań witryny |
| Nexus One | przeglądarka (Chromium) z kontem, Sync i aktualizacjami | `one.danaco-nexus.pl` (302 na prezentację w Nexus Home); usługi pod `api.danaco-nexus.pl/nexus-one2/…` | stos Docker etapu (konto/Gaia, Sync, serwer aktualizacji) |
| Nexus Mail | poczta: webmail, Account Center, administracja, asystent | `poczta.danaco-nexus.pl` (302 na prezentację w Nexus Home) | kod gotowy, bez wdrożenia produkcyjnego |
| Chmura | Nextcloud dla kont Nexusa | `cloud.danaco-nexus.pl` | `danaco-nexus-chmura.service`, 127.0.0.1:8940 |
| Serwer poczty | Stalwart dla `danaco-nexus.pl` i `nexus.mail.pl` (IMAP, SMTP) | `mail.danaco-nexus.pl` (MX), `nexus.mail.pl` | `danaco-poczta.service` |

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

Umowy między aplikacjami (OpenAPI i testy zgodności) są w `umowy/`. Bramka wydania aplikacji sprawdza, że zmiana nie
łamie umowy, a aplikacje korzystające — że działają z wersją z produkcji.

## Repozytoria

- Każda aplikacja ma repozytorium wewnętrzne na serwerze: `/danaco-projects/danaco-nexus-1.0/<aplikacja>/kod`.
  Tam toczy się praca: gałęzie, bramka, wydania.
- Repozytorium główne (`repozytorium/`, GitHub `DanacoGroup/danaco-nexus-1.0`) zbiera aplikacje po wydaniu
  (`git subtree pull --prefix=<aplikacja>`) i trzyma części wspólne: `platforma/`, `umowy/`, `testy-e2e/`,
  `dokumentacja/`, `wydania/`. Katalogów aplikacji w repozytorium głównym się nie edytuje.
- GitHub służy wyłącznie jako zdalne repozytorium, bez GitHub Actions.

## Układ katalogów

```text
/danaco-projects/danaco-nexus-1.0/
├── <aplikacja>/          nexus, nexus-home, nexus-one, nexus-mail
│   ├── kod/              repozytorium wewnętrzne
│   ├── wersje/           wydania (tylko do odczytu; pliki wspólne jako twarde dowiązania)
│   ├── przedsionek/      wydanie w teście, konfiguracja, dane
│   ├── produkcja/        wydanie na produkcji, konfiguracja z sekretami, dane
│   └── przywracanie/     punkty cofnięcia 1…20 i bazowy (dowiązania do wersje/)
├── repozytorium/         repozytorium główne
└── materialy/            materiały projektowe (nie kod)
```

Dzienniki: `/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/{budowa,przedsionek,produkcja}` (dzienniki bramy w
podkatalogach `caddy/`). Źródła Chromium są programem serwera (`/danaco/programy/kod/chromium`), drzewo budowy
przeglądarki — w `nexus-one/budowa/`.

## Wydania

Wspólne skrypty `wydania/` (opis: `wydania/README.md`), konfiguracja aplikacji w `wydania/<aplikacja>.conf`:

1. `zbuduj.sh <aplikacja>` — kopia budowy z `main`, pełna bramka (testy aplikacji, umowy), wydanie w `wersje/`.
2. `wypchnij.sh <aplikacja> przedsionek` — test dymny z logowaniem; `wypchnij.sh <aplikacja> produkcja` — od razu
   po teście; potem `git subtree pull` do repozytorium głównego i push.
3. `cofnij.sh <aplikacja> N` — powrót do punktu przywracania N w kilka sekund.

## Platforma

`platforma/` w repozytorium głównym: rekordy DNS (`domeny/`, OVH), bramy Caddy wszystkich domen (`caddy/`),
szablony jednostek systemd (`jednostki/`), kontrole serwera i powiadomienia (`kontrole/`).
