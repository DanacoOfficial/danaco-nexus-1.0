# Danaco Nexus — witryna rodziny produktów

| | |
|---|---|
| **Produkt** | Witryna `danaco-nexus.pl` — rodzina produktów Danaco Nexus |
| **Rodzaj** | Witryna statyczna (repozytorium osobne od aplikacji) |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Status** | Rozruch |
| **Data** | 2026-09-28 |

Witryna przedstawia całą rodzinę produktów Nexus: aplikację Nexus, Nexus Mail, przeglądarkę
i kolejne produkty. Każdy produkt ma własne repozytorium; to repozytorium zawiera wyłącznie
witrynę. Aplikacja Nexus żyje w `DanacoGroup/danaco-nexus` i działa pod `app.danaco-nexus.pl`
(po przełączeniu opisanym w planie).

Plan rozdziału i kolejność etapów: [docs/PLAN-ROZDZIALU.md](docs/PLAN-ROZDZIALU.md).

## Układ na serwerze (ns341156)

| Ścieżka | Zawartość |
|---|---|
| `/danaco/nexus/witryna/repozytorium` | to repozytorium (strefa robocza) |
| `/danaco/nexus/witryna/wersje/<znacznik>` | niezmienne wersje zbudowanej witryny |
| `/danaco/nexus/witryna/przedsionek` | wersja do sprawdzenia — `test.danaco-nexus.pl` |
| `/danaco/nexus/witryna/produkcja` | wersja publiczna — `danaco-nexus.pl`, `www`; `poprzednie/` do cofnięcia |

## Zasady

- Treści dynamiczne (blog, wiedza, dokumentacja) redaguje się w panelu aplikacji; witryna pobiera je
  eksportem przy budowie i publikuje jako pliki statyczne.
- Konta klientów, logowanie, płatności i formularze obsługuje aplikacja — witryna tylko do nich prowadzi.
- Poprzeczka jakości: wygląd i ruch co najmniej na poziomie obecnej marki Nexusa (logo, strona, ruch).
