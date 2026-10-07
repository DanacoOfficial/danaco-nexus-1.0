# Danaco Nexus — witryna rodziny produktów

| | |
|---|---|
| **Produkt** | Witryna `danaco-nexus.pl` — rodzina produktów Danaco Nexus |
| **Rodzaj** | Witryna statyczna (repozytorium osobne od aplikacji) |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Status** | Etap 1 — szkielet, strony, treści, SEO, skrypty wydań |
| **Data** | 2026-09-28 |

Witryna przedstawia całą rodzinę produktów Nexus: aplikację Nexus, a po akceptacji nazw i znaków —
kolejne produkty. Każdy produkt ma własne repozytorium; to repozytorium zawiera wyłącznie witrynę.
Aplikacja Nexus żyje w `DanacoGroup/danaco-nexus` i docelowo działa pod `app.danaco-nexus.pl`.
Plan rozdziału i kolejność etapów: [docs/PLAN-ROZDZIALU.md](docs/PLAN-ROZDZIALU.md).

## Spis treści

1. [Zasady](#1-zasady)
2. [Generator: Astro](#2-generator-astro)
3. [Strony i adresy](#3-strony-i-adresy)
4. [Dane: jeden plik na jedną sprawę](#4-dane-jeden-plik-na-jedną-sprawę)
5. [Treści portalu z aplikacji](#5-treści-portalu-z-aplikacji)
6. [Zasoby marki i Git LFS](#6-zasoby-marki-i-git-lfs)
7. [Praca lokalna](#7-praca-lokalna)
8. [Wydania na ns341156](#8-wydania-na-ns341156)
9. [Kontrola jakości — wyniki wersji](#9-kontrola-jakości--wyniki-wersji)
10. [Rozbieżności i decyzje do podjęcia](#10-rozbieżności-i-decyzje-do-podjęcia)
11. [Etapy 2–6](#11-etapy-26)

## 1. Zasady

- Wynik budowy to same pliki statyczne. Witryna nie czyta bazy ani API aplikacji w czasie działania;
  jedyny ruch do aplikacji to formularz kontaktowy (POST `/api/portal/kontakt`) i odsyłacze do niej.
- Treści dynamiczne (blog, wiedza, dokumentacja) redaguje się w panelu aplikacji; witryna pobiera je
  eksportem przy budowie. Treści prawne zmienia się w aplikacji i przenosi poleceniem.
- Konta klientów, logowanie, płatności i instalacja okna aplikacji należą do aplikacji — witryna do nich prowadzi.
- Strona nie wymienia nazwy modelu, wersji ani dostawcy silnika (decyzja aplikacji „Silnik przestał
  wychodzić na wierzch”); dostawców wskazują wyłącznie polityka prywatności i regulamin.
- Nazw i znaków kolejnych produktów rodziny nie publikujemy przed akceptacją właściciela
  (`src/dane/produkty.json` trzyma dla nich miejsca bez nazw).

## 2. Generator: Astro

Wybór: **Astro 7.3.5** (`astro build`, wyjście `static`). Pakiety pochodzą ze wspólnego magazynu pnpm
półki `web-biblioteki` na serwerze, więc instalacja działa bez sieci (`pnpm install --offline`).

| Kryterium | Astro | Uwagi do alternatyw |
|---|---|---|
| Prototyp `landing/strona` bez przepisywania | HTML trafia do komponentów `.astro` prawie wprost; arkusz `strona.css` bez zmian (poza ścieżkami krojów); skrypt prototypu rozdzielony na część wspólną i stronę produktu — zmienione ścieżki zasobów, bez instalacji PWA, klucz motywu jak w aplikacji | Hugo/Zola: szablony Go/Tera — ten sam HTML, ale przepisany na inną składnię i bez przetwarzania skryptów |
| Tła WebGL i ekran ładowania | moduły z `landing/tla` i `landing/ladowanie` jako pliki `public/`, montowane tym samym API (`window.DanacoTla`) | bez różnicy |
| Dane z JSON (cennik, eksport treści, treści prawne) | import JSON i `getStaticPaths` w czasie budowy; wartości pochodne liczone w JavaScript | Hugo `data/` wystarcza na proste listy; logika cennika i Markdown z eksportu wymagałyby shortcode'ów |
| Mapa witryny, Atom, robots | punkty końcowe `.js` budowane do plików; format jak w aplikacji (`kanaly.py`) | Vite: ręczny generator stron i kanałów — więcej własnego kodu |
| Bez sieci | tak (magazyn pnpm półki) | Hugo i Zola: pojedyncze binarki, też bez sieci |

Adresy stron są bez końcówki `.html` i bez ukośnika — jak w portalu aplikacji — więc Astro zapisuje
stronę jako `<ścieżka>.html` (`build.format: "file"`), a Caddy podaje ją regułą `try_files {path} {path}.html`.

## 3. Strony i adresy

| Adres | Strona | Źródło |
|---|---|---|
| `/` | strona główna rodziny: Nexus i miejsca na kolejne produkty, zasady, najnowsze wpisy | `src/pages/index.astro` |
| `/nexus` | strona produktu Nexus: układ, sekcje i ruch prototypu, treść aktualnej strony aplikacji | `src/pages/nexus.astro`, `src/dane/nexus.js` |
| `/cennik` | plany, kalkulator Grupy, doładowania, pytania o płatności | `src/pages/cennik.astro`, `src/dane/cennik.json` |
| `/kontakt` | formularz → API aplikacji, adres poczty | `src/pages/kontakt.astro`, `src/skrypty/kontakt.js` |
| `/prywatnosc`, `/regulamin`, `/cookies` | dokumenty prawne 1.2 przeniesione z aplikacji; kotwice rozdziałów jak w aplikacji | `src/components/DokumentPrawny.astro` |
| `/portal/blog`, `/portal/blog/<adres>` | blog (adresy jak w aplikacji) | eksport treści |
| `/portal/wiedza`, `/portal/wiedza/<adres>` | centrum wiedzy | eksport treści |
| `/portal/dokumentacja`, `/portal/dokumentacja/<adres>` | dokumentacja ze spisem rozdziałów | eksport treści |
| `/portal/s/<adres>` | strony portalu rodzaju „strona” (dziś 0 pozycji) | eksport treści |
| `/portal/atom.xml`, `/portal/rss.xml` | kanał Atom bloga (ten sam `id` wpisów co w aplikacji) | `src/lib/kanaly.js` |
| `/sitemap.xml`, `/robots.txt`, 404 | mapa witryny, reguły robotów (ścieżki aplikacji zamknięte), strona błędu | `src/lib/kanaly.js`, `src/pages/404.astro` |

**Przekierowania 301** (`src/dane/przekierowania.json` → `caddy/witryna.caddy` wersji): `/portal` → `/`,
`/portal/oferta` → `/nexus`, `/portal/funkcje` → `/nexus#funkcje`, `/portal/zastosowania` → `/nexus#zastosowania`,
`/portal/cennik` → `/cennik`, `/portal/kontakt` → `/kontakt`, `/portal/prywatnosc|regulamin|cookies` →
`/prywatnosc|regulamin|cookies`, `/start` → `/nexus`. Do tego adres kanoniczny: `…/` i `….html` → bez nich.

**Otwarte ścieżki** (nie przekierowujemy treści, której witryna nie ma): `/portal/narzedzia` (katalog
narzędzi z rejestru aplikacji), `/portal/szukaj` (wyszukiwarka), `/s/*` (strony klientów — decyzja
w planie rozdziału). Ścieżki aplikacji (`/api`, `/zaloguj`, `/wyprobuj`, `/portal/konto`…) rozstrzyga etap 4.

## 4. Dane: jeden plik na jedną sprawę

| Plik | Co zawiera | Kto zmienia |
|---|---|---|
| `src/dane/cennik.json` | **jedyne źródło cen**: plany, kwoty, kredyty, przestrzeń, okres próbny, doładowania | zmiana ceny = zmiana tego pliku; teksty, pytania i dane strukturalne liczą resztę (`src/lib/cennik.js`) |
| `src/dane/witryna.json` | adres witryny, adres aplikacji i jej ścieżek, ścieżka API kontaktu, poczta, obraz OG | etap 3: `aplikacja.adres` → `https://app.danaco-nexus.pl` |
| `src/dane/produkty.json` | produkty rodziny na stronie głównej; kolejne bez nazw | po akceptacji nazw i znaków |
| `src/dane/nexus.js` | treść strony Nexusa (fakty, zastosowania, pytania) | redakcja |
| `src/dane/przekierowania.json` | mapa 301 i lista ścieżek otwartych | przy zmianie adresów |
| `src/dane/tresc-prawna.json` | dokumenty prawne — **generowany** | `node narzedzia/przenies-tresc-prawna.mjs` (z gałęzi `main` aplikacji) |
| `tresci/tresci-portalu.json` | migawka eksportu treści portalu | `narzedzia/eksport-tresci.sh`; wydanie bierze świeży eksport |

## 5. Treści portalu z aplikacji

```bash
narzedzia/eksport-tresci.sh                 # migawka do tresci/tresci-portalu.json
narzedzia/eksport-tresci.sh /tmp/t.json     # eksport do wskazanego pliku
```

Skrypt woła `deploy/nexus-cli.sh eksport-tresci-portalu` z repozytorium aplikacji na koncie usługi
`danaco-nexus` i wersji produkcji (tylko odczyt bazy), sprawdza format (`wersja: 1`, cztery rodzaje)
i dopiero wtedy podmienia plik. Budowa czyta plik ze zmiennej `TRESCI_PORTALU`, a bez niej — migawkę.
Markdown renderuje `marked` (GFM), wynik przechodzi przez `sanitize-html`.

## 6. Zasoby marki i Git LFS

`narzedzia/zasoby.sh` kopiuje z pakietów marki (poza gitem, `/danaco-projects/danaco-nexus-1.0/nexus/kod/{logo,landing,
design-tokens,branding}`) tylko pliki przygotowane pod WWW i zapisuje ich sumy w `narzedzia/zasoby.sha256`:
SVG znaku i logotypu, favikony, kroje WOFF2 (Figtree, Inter, Cascadia — łacina i Latin Extended-A),
zdjęcia WebP prototypu, moduły teł (JS, CSS i klatki zastępcze AVIF/WebP), ekran ładowania, tokeny,
obraz OG (po `oxipng`). Razem ok. 1,5 MB. Ikony składa `node narzedzia/ikony.mjs` z `ui-kit/ikony/sprite.svg`.

**Git LFS: nie w etapie 1.** W repozytorium nie ma plików, którym LFS by pomógł (największy ma 180 KB).
Ciężkie oryginały — PNG 4K teł (do 8,8 MB), pętle teł MP4 (do 50 MB), filmy promocyjne (18–35 MB
każdy, ok. 110 MB za dwa filmy w dwóch formatach) — zostają w pakietach marki. Gdy filmy wrócą na
stronę, proponowany kierunek to katalog mediów poza wersjami (`/danaco-projects/danaco-nexus-1.0/nexus/witryna/media`, pliki
z manifestem sum w repozytorium, podawane przez Caddy), a nie LFS: darmowy limit LFS (1 GB miejsca
i transferu miesięcznie) wyczerpałoby kilka klonowań, a filmy zmieniają się rzadko.

## 7. Praca lokalna

```bash
export PNPM_CONFIG_CACHE_DIR=/danaco/programy/zasoby/pnpm/cache   # metadane półki (bez sieci)
pnpm install --offline --frozen-lockfile
pnpm dev                       # http://127.0.0.1:4321, migawka treści
pnpm build                     # dist/
node narzedzia/kontrola/odnosniki.mjs dist
```

Parametry adresu (z prototypu): `?jasny` — motyw jasny, `?kadry` — stany końcowe wejść (do zrzutów),
`?nagranie` — zegar sceny sterowany z zewnątrz. Motyw zapisuje się w `localStorage` pod kluczem
`nexus-theme` (`dark`, `light`, `system`) — tym samym co w aplikacji i opisanym w polityce cookies.

## 8. Wydania na ns341156

Wydania witryny prowadzą wspólne skrypty Nexus 1.0 (`repozytorium/wydania`, aplikacja `nexus-witryna`,
konfiguracja `wydania/nexus-witryna.conf`); część właściwa witrynie to haki `wydania/aplikacja.sh`.

| Ścieżka | Zawartość |
|---|---|
| `/danaco-projects/danaco-nexus-1.0/nexus/kod/witryna` | to drzewo (repozytorium Nexusa) |
| `/danaco-projects/danaco-nexus-1.0/nexus/witryna/wersje/<znacznik>` | niezmienne wersje: `strona/` (katalog WWW), `caddy/witryna.caddy`, `zrodla/` (eksport treści), `kontrola/` (raporty bramki), `WYDANIE-*`, haki |
| `/danaco-projects/danaco-nexus-1.0/nexus/witryna/przedsionek/wersja` | → wersja do sprawdzenia (`test-nexus.danaco-nexus.pl`) |
| `/danaco-projects/danaco-nexus-1.0/nexus/witryna/produkcja/biezaca` | → wersja publiczna (`nexus.danaco-nexus.pl`) |
| `/danaco-projects/danaco-nexus-1.0/nexus/witryna/przywracanie/1…20` | → poprzednie wersje produkcji (cofnięcie) |

```bash
W=/danaco-projects/danaco-nexus-1.0/repozytorium/wydania
$W/zbuduj.sh nexus-witryna                    # wersja z main: eksport treści z produkcji, budowa, bramka
WITRYNA_TRESCI=migawka $W/zbuduj.sh nexus-witryna   # treści z tresci/tresci-portalu.json
sudo $W/wypchnij.sh nexus-witryna przedsionek  # przeładowanie bramy i test dymny
sudo $W/wypchnij.sh nexus-witryna produkcja
sudo $W/cofnij.sh nexus-witryna 1
$W/wersje.sh nexus-witryna
wydania/kontrola.sh [znacznik]     # podglądy 1440/390, pa11y, Lighthouse, kontrast → $TMPDIR/witryna-kontrola/<znacznik>
wydania/podglad.sh [znacznik] [port]   # osobny Caddy na 127.0.0.1 (admin off), z przekierowaniami wersji
```

Bramka budowy (pełna — warunek produkcji): cennik zgodny z aplikacją (`narzedzia/kontrola/cennik.mjs`),
cele adresów aplikacji (`migracja.mjs`), odnośniki i mapa witryny (`odnosniki.mjs`), HTML (vnu), język
(`narzedzia/kontrola/jezyk.mjs` i bramka LanguageTool portalu aplikacji `deploy/seo/languagetool_witryny.py`
z jej wyjątkami), adresy na podglądzie Caddy (strona główna, przekierowania 301, 404) i dostępność (axe).
Cennik z pliku (`CENNIK_PLIK`) albo niedostępny LanguageTool dają bramkę częściową. Parametry: nagłówek
`wydania/aplikacja.sh`.

Wersja niesie fragment Caddy, który importuje brama (`/etc/caddy/witryny/danaco-nexus-witryna.caddy`):

```caddy
nexus.danaco-nexus.pl {
	import /danaco-projects/danaco-nexus-1.0/nexus/witryna/produkcja/biezaca/caddy/witryna.caddy /danaco-projects/danaco-nexus-1.0/nexus/witryna/produkcja/biezaca/strona
}
```

Plik zawiera przekierowania 301, adres kanoniczny (bez `.html` i ukośnika), `try_files`, kompresję,
nagłówki bezpieczeństwa i pamięci podręcznej (`/_astro/*` na rok, zasoby na tydzień, strony `no-cache`)
oraz stronę 404. Caddy czyta go przy wczytaniu konfiguracji, dlatego po każdej zmianie etapu (także
po cofnięciu) hak przeładowuje bramę (`danaco-caddy`), a test dymny sprawdza przez nią stronę główną,
przekierowania 301 wersji i 404.

## 9. Kontrola jakości — wyniki wersji

Wersja `20260928-145806-03200a8` (commit `03200a8`), kontrola 28.09.2026 poleceniem `wydania/kontrola.sh`.
Raporty i podglądy PNG: `/danaco-projects/danaco-nexus-1.0/nexus/witryna/kontrola/20260928-145806-03200a8/`.

Warunki: podgląd na 127.0.0.1 (osobny Caddy z konfiguracją wersji, kompresja jak w produkcji), Chrome bez
okna i bez karty graficznej (WebGL programowy), Lighthouse 13.4.1 — „telefon”: symulacja 4G i procesora 4×
wolniejszego, „komputer”: `--preset=desktop`; dla `/` i `/nexus` mediana z trzech przebiegów telefonu.
Pomiar ostateczny należy powtórzyć na wdrożeniu (etap 2) i na urządzeniu z GPU.

| Strona | Telefon: wydajność · dostępność · praktyki · SEO | LCP telefon | Komputer: wyd. · dost. · prakt. · SEO | LCP komputer |
|---|---|---|---|---|
| `/` | 100 · 100 · 100 · 100 | 1,59 s | 100 · 100 · 100 · 100 | 0,36 s |
| `/nexus` | 99 · 100 · 100 · 100 | 1,89 s | 100 · 100 · 100 · 100 | 0,43 s |
| `/cennik` | 100 · 100 · 100 · 100 | 1,50 s | 100 · 100 · 100 · 100 | 0,36 s |
| `/kontakt` | 100 · 100 · 100 · 100 | 1,50 s | 100 · 100 · 100 · 100 | 0,36 s |
| `/portal/blog/plany-nexusa` | 100 · 100 · 100 · 100 | 1,50 s | 100 · 100 · 100 · 100 | 0,34 s |
| `/portal/dokumentacja/pierwsze-uruchomienie` | 100 · 100 · 100 · 100 | 1,73 s | 100 · 100 · 100 · 100 | 0,38 s |
| `/regulamin` | 100 · 100 · 100 · 100 | 1,73 s | 100 · 100 · 100 · 100 | 0,38 s |
| dla porównania: obecna strona produktu w aplikacji (`/`, jeden przebieg) | 73 · 97 · 100 · 100 | 5,34 s | 97 · 97 · 100 · 100 | 1,09 s |

CLS 0 i TBT 0 ms na wszystkich stronach witryny.

| Kontrola | Zakres | Wynik |
|---|---|---|
| Nu Html Checker (vnu) | 35 stron | 0 błędów |
| axe-core 4.13 (WCAG 2.0/2.1/2.2 A i AA, dobre praktyki) | 14 stron × motyw ciemny i jasny × 1440 i 390 px | 0 naruszeń w 56 przebiegach |
| pa11y 10 (HTML CodeSniffer + axe, WCAG2AA) | 11 stron × dwa motywy | 0 błędów; 843 ostrzeżenia — pozycje do przeglądu (kontrast nad gradientem i obrazem, sugestie list w nawigacji i podpisów tabel) |
| Kontrast nad zorzą i poświatą — pomiar na pikselach (`narzedzia/kontrola/kontrast.mjs`) | 780 elementów, których kontrastu axe nie umie policzyć (7 stron × 2 motywy × 2 szerokości) | 0 poniżej progu AA; najmniejszy zapas 5,05:1 przy progu 4,5:1 |
| Formularz kontaktowy z podstawionym API (`narzedzia/kontrola/formularz.mjs`) | walidacja, kształt żądania, odpowiedzi 201/422/429, błąd sieci | 16 z 16 warunków |
| Kontrakt API aplikacji (przedsionek, bez zapisu) | poprawne pola bez nagłówka; pola błędne z nagłówkiem | 403 „Brak nagłówka żądania aplikacji”; 422 z komunikatem tekstowym |
| Bramka wersji (`narzedzia/kontrola/odnosniki.mjs`) | 35 stron, 2179 odnośników i kotwic, 34 adresy mapy, 10 przekierowań | 0 błędów |

Poprawione w trakcie kontroli: tekst hero nad jasnymi fragmentami zorzy WebGL schodził do 4,0:1 — pod
kolumną tekstu jest poświata, a fakty i dopisek mają barwę `--muted`; na telefonie przy ograniczonym ruchu
kroki sekcji „Jak to działa” nakładały się (błąd prototypu); w tym samym trybie znikały ikony paska zdań
(błąd prototypu); na tabletach 768–1099 px prototyp nie miał menu; godzina `7:40` bez atrybutu `datetime`.

**Porównanie z obecną stroną aplikacji.** Strona Nexusa ma treść obecnej strony (hero, fakty, różnice,
17 zastosowań, jeden dzień, prywatność, instalacja, liczby, cennik, brama) oraz 19 pytań: z pytań obecnej
strony pominięte są trzy (rozmowa po polsku, budowa strony, praca na komputerze), dodane — „Czym są kredyty?” w układzie i ruchu
prototypu, z tymi samymi tłami i ekranem ładowania. Etap 1 nie przenosi: dwóch filmów promocyjnych, sekcji
nagrań interfejsu („W ruchu”), sekcji katalogu programów ani stron `/portal/narzedzia` i `/portal/szukaj`;
przycisk instalacji okna aplikacji celowo zastąpiły kroki instalacji z przeglądarki (instalacja należy do aplikacji).

## 10. Rozbieżności i decyzje do podjęcia

| Sprawa | Stan w etapie 1 | Kto decyduje |
|---|---|---|
| Ceny brutto czy netto | cennik podaje „89 zł / mies.” bez słowa o VAT; dla klienta indywidualnego cena musi być brutto | właściciel — dopisek w `cennik.json` |
| Okres próbny „7 dni lub 300 kredytów” | strona pisze „7 dni próbnych z przydziałem 300 kredytów”, tak jak działa aplikacja (`okres_probny_dni=7`, `probny_kredyty=300`) | właściciel — potwierdzić brzmienie |
| Okres rozliczeniowy | cennik tylko miesięczny; regulamin 1.2 (§ 5 ust. 6) mówi o okresie miesięcznym albo rocznym | właściciel i aplikacja (regulamin) |
| Słowo „kredyt” na stronie | cennik i pytania podają kredyty, jak decyzja z 28.09; wcześniej portal aplikacji celowo ich unikał | właściciel — potwierdzić |
| Skrzynki `@nexus.mail.pl` w dokumentach prawnych | polityka (rozdz. 12) i regulamin (rozdz. 9) przeniesione bez zmian — aplikacja już je publikuje; cennik witryny ich nie wymienia | właściciel — czy zostają przed akceptacją nazwy produktu pocztowego |
| Wpis bloga „Trzy plany Nexusa i co je różni” | w bazie aplikacji wersja sprzed cennika 28.09 (10 GB w Grupie, „dziesięciokrotnie”); plik źródłowy w aplikacji poprawiony w PR #8, do bazy trafi po `nexus-cli materialy-portalu` | redakcja aplikacji; witryna pokaże poprawkę po kolejnym eksporcie |
| Dane rejestrowe (KRS, NIP, adres) | puste w dokumentach prawnych aplikacji (`ADMINISTRATOR.daneRejestrowe`) | właściciel — w aplikacji, potem przeniesienie |
| Obraz OG rodziny | wszystkie strony używają obrazu OG Nexusa z pakietu marki | projekt po akceptacji nazw produktów |
| Liczba programów (1050) | wpisana w `src/dane/nexus.js` według rejestru aplikacji z 28.09 | etap 2: eksport z aplikacji razem z treściami |

## 11. Etapy 2–6

| Etap | Po stronie witryny |
|---|---|
| 2 — wydania i przedsionek | Caddy dla `test.danaco-nexus.pl`: `import …/caddy/witryna.caddy …/strona`, `reverse_proxy /api/portal/kontakt` do przedsionka aplikacji, HSTS, polityka CSP (skrypty są już plikami; wyjątek — skrót skryptu motywu w `<head>`); bramka w `zbuduj.sh`: walidacja HTML (vnu), odnośniki zewnętrzne (lychee), progi pa11y i Lighthouse; przebudowa po zmianie treści w panelu (zegar albo wywołanie z aplikacji); decyzja o katalogu mediów dla filmów; katalog narzędzi (`/portal/narzedzia`) i wyszukiwarka (`/portal/szukaj`) |
| 3 — aplikacja na `app.` | `src/dane/witryna.json`: `aplikacja.adres` → `https://app.danaco-nexus.pl`, nowa wersja witryny |
| 4 — przełączenie domeny | Caddy `danaco-nexus.pl` i `www` podaje `produkcja/biezaca/strona`; ścieżki aplikacji przekazane albo przekierowane 308; sprawdzenie przekierowań 301 z mapy; zgłoszenie mapy witryny w Search Console |
| 5 — klienci | bez zmian w witrynie (poza instrukcją instalacji, jeśli zmieni się adres) |
| 6 — sprzątanie aplikacji | usunięcie `frontend/src/landing/` i publicznych stron portalu z aplikacji; kanał Atom i mapa witryny zostają tylko w witrynie |

---
*Danaco Nexus — witryna rodziny produktów · etap 1*
*© 2026 Danaco Holding Group Sp. z o.o. Kontakt: support@danaco-nexus.pl*
