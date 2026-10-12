# Nexus One — Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (rozdz. 3.2a rejestru decyzji właściciela, pozycja 71: rozstrzygnięcie według rekomendacji, właściciel odpowiedział „bez preferencji” 2026-10-12) |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera · zespół platformy (brama) |
| **Przeznaczenie** | Ustala, że repozytoria apt i dnf Nexus One (`api.danaco-nexus.pl/nexus-one2/update/repo/`) nie są publiczne do wydania Linuksa, a pakiety zostają na serwerze, oraz opisuje, co w tym celu robi serwer aktualizacji i czego wymaga brama. |
| **Zakres** | lista nazw publicznych katalogu wydań w serwerze aktualizacji, ustawienia etapów, skutek dla istniejących instalacji Linuksa, instrukcje użytkownika, zadanie dla bramy |
| **Poza zakresem** | budowa i publikacja pakietów Linuksa — `infrastruktura/deploy/publish-packages.sh`; konfiguracja bramy — repozytorium główne (`platforma/caddy`) |
| **Dokument nadrzędny** | [Rejestr decyzji](../../DECISIONS.md) |
| **Dokumenty powiązane** | [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) · [Brak formatu AppImage](0052-no-appimage.md) · [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](0077-android-apk-publication.md) · [Usługi na przedsionku i produkcji Danaco Nexus oraz jedno logowanie](0046-nexus-one2-staging-services.md) · [Stos etapu i wydania](../../infrastruktura/deploy/stos/README.md) |
| **Źródła normatywne** | `infrastruktura/update-server/src/server.ts` · `infrastruktura/update-server/src/config.ts` · `infrastruktura/deploy/stos/compose.yaml` · `infrastruktura/deploy/stos/przedsionek.env` · `infrastruktura/deploy/stos/produkcja.env` |
| **Zasada nadrzędna** | Do wydania Linuksa serwer aktualizacji nie podaje plików apt i dnf; pliki leżą dalej na dysku, a publiczne są tylko pliki wydań Windows i Androida. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Skutki i zadanie dla bramy](#3-skutki-i-zadanie-dla-bramy)
4. [Czego nie sprawdzono](#4-czego-nie-sprawdzono)

---

## 1. Kontekst

Repozytorium apt i dnf z pakietami 154.0.8037.57, 1002 i 1003 (`.deb`, `.rpm`) było opublikowane 2026-10-12 i odpowiadało kodem 200 na `nexus-one.repo`, `dists/stable/InRelease` i `nexus-one.asc`, na produkcji
(`api.danaco-nexus.pl`) i na przedsionku (`test.danaco-nexus.pl`). Pierwsze wydanie obejmuje Windows x64 i Android; Linux wchodzi później
([Platformy i formaty pierwszego wydania](0057-first-release-platforms.md)). Właściciel zdecydował, że repozytorium nie jest dostępne publicznie do wydania Linuksa, a pakiety zostają na serwerze.
Brama (Caddy) przekazuje całe `/nexus-one2/update/*` do serwera aktualizacji, a ten podaje cały katalog wydań `releases/nexus-one/repo` jako `/repo/`; w tym samym katalogu leżą też
pakiety CRX3 aktualizatora Windows (`windows/<etap>/`) i plik APK (`android/<etap>/`), które muszą zostać publiczne.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Serwer aktualizacji | zmienna `REPO_PUBLIC` (`config.ts`), lista nazw wpisów katalogu wydań, które `/repo/` podaje; domyślnie i w obu plikach etapów `windows,android`; wszystko inne (`dists`, `pool`, `rpm`, `linux`, `nexus-one.asc`, `nexus-one.repo`, `wydania.json`) odpowiada 404 |
| Sprawdzenie | nazwa pochodzi ze ścieżki po rozwiązaniu `..` i dekodowaniu, więc `windows/../dists/…` jest oceniany jako `dists`; sprawdzenie jest przed odczytem pliku, więc 404 nie zdradza, czy plik istnieje |
| Pakiety | zostają na dysku (`releases/nexus-one/repo`); `publish-packages.sh` działa jak dotąd i nie jest uruchamiany przy pierwszym wydaniu; żadnego pliku nie usunięto |
| Wydanie Linuksa | dopisanie `dists,pool,rpm,nexus-one.asc,nexus-one.repo,linux` do `REPO_PUBLIC` w `przedsionek.env` i `produkcja.env`, promocja wersji stosu |
| Wykaz pobrań | `wydania.json` nie jest publiczny: strona produktu w Nexus Home ma własną kopię (`strona/pobieranie/nexus-one.json`) |
| Brama | zmiana serwera działa dopiero po promocji nowej wersji stosu (wdrożony `nr-4` ma starszy kod); do tego czasu 404 dla tych ścieżek musi dać brama — zadanie opisane w rozdz. 3 |

---

## 3. Skutki i zadanie dla bramy

**Skutki.** Istniejące instalacje Linuksa z wydaniami 1002 i 1003 przestają widzieć repozytorium (`apt update` kończy się błędem 404 dla tego źródła); nowszych wydań Linuksa i tak nie ma,
a nowa instalacja Linuksa do czasu jego wydania nie jest możliwa. Instrukcje użytkownika i właściciela nie podają poleceń apt i dnf jako działających ([Instalacja i pierwsze uruchomienie](../instalacja-uzytkownik.md)).

**Brama (zadanie dla zespołu platformy).** Plik źródłowy: `platforma/caddy/00-nexus-wspolne.caddy` repozytorium głównego, fragment `(danaco-nexus-one2)`, blok `handle /nexus-one2/update/*`
(po `uri strip_prefix /nexus-one2/update`); zainstalowana kopia: `/etc/caddy/witryny/00-nexus-wspolne.caddy`; fragment jest wspólny dla hostów `api.danaco-nexus.pl` (produkcja, serwer aktualizacji `127.0.0.1:8992`)
i `test.danaco-nexus.pl` (przedsionek, `127.0.0.1:8982`). Brakuje reguły, która do czasu promocji nowego serwera odpowiada 404 na `/repo/dists/*`, `/repo/pool/*`, `/repo/rpm/*`, `/repo/linux/*`,
`/repo/nexus-one.asc`, `/repo/nexus-one.repo` i `/repo/wydania.json`, na przykład dopasowaniem `path_regexp (?i)^/+repo/+(dists|pool|rpm|linux)(/|$)|^/+repo/+(nexus-one\.(asc|repo)|wydania\.json)$`
z `respond … 404` przed `reverse_proxy`. Po promocji serwera reguła jest zbędna (zostaje jako druga warstwa); wydanie Linuksa wymaga jej zdjęcia.

---

## 4. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Działanie zmiany | testy `server.test.ts` i `config.test.ts` napisane, nieuruchomione; sprawdzone typy (`tsc`) |
| Stan na żywo | odczyt 2026-10-12: `nexus-one.repo`, `InRelease`, `nexus-one.asc` — 200 na obu hostach (brama nie ma jeszcze reguły, serwer nr-4 nie ma listy nazw) |

---

*Koniec dokumentu. Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
