<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/danaco-group-nexus-subpage/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — podstrona serwisu danaco-group.pl (WERSJA PRÓBNA)

Stan: 28.09.2026. Projekt do akceptacji właściciela. **Nic nie zostało wdrożone** na
www.danaco-group.pl, repozytorium serwisu grupy nie było zmieniane, produkcja Nexusa, usługi
i Caddy — nietknięte. Jedyna zmiana poza tym katalogiem: `sudo install -d -o admin`
katalogu `/danaco/nexus/projekty` (rodzic `/danaco/nexus` należy do roota).

- Podgląd: otwórz `index.html` (wszystkie zasoby względne) albo
  `python3 -m http.server 8766 --bind 127.0.0.1` w tym katalogu prowadzi do http://127.0.0.1:8766/

## Pliki

| Ścieżka | Co to |
|---|---|
| `index.html` | gotowa strona (wygenerowana — nie edytować ręcznie) |
| `_zrodla/main.html` | treść `<main>` — tu edytuje się teksty |
| `_zrodla/nx.css` | style podstrony (tylko klasy `nx-*` na tokenach serwisu grupy), wklejane do `<style>` |
| `_zrodla/zloz.py` | składa `index.html`: nagłówek i stopka z wzorca + treść + style + JSON-LD |
| `_zrodla/wzorzec-danaco-console.txt` | żywa podstrona `danaco-console.html` pobrana 28.09.2026 (źródło nagłówka i stopki) |
| `_zrodla/zrzuty/` | surowe zrzuty publicznych stron produkcji (PNG) |
| `assets/` | kopia CSS, JS, logo i kroju z żywego serwisu grupy (tylko na potrzeby podglądu) |
| `images/` | obrazy podstrony (WebP, 1 AVIF, 2 SVG, 1 JPG do OG) |

Przebudowa po zmianie treści: `python3 _zrodla/zloz.py`.

## Skąd jest serwis grupy

- www.danaco-group.pl obsługuje nginx na **danaco-web** (`/etc/nginx/sites-available/danaco-group`),
  który tylko przekazuje ruch tunelem do `http://10.66.0.1:8093` — statyka leży na hoście
  **danaco-system** (10.66.0.1). Do tego hosta nie ma dostępu z serwera, na którym działa Nexus,
  więc kodu źródłowego serwisu nie oglądałem.
- Wygląd odtworzony z żywej strony: pobrane `index.html`, `obszary.html`, `contact.html`,
  `danaco-console.html`, `assets/css/styles.css?v=20260602f` (Web Design Kit 4.3), `assets/js/main.js`,
  logo i krój Brinnan. Układ podstrony jest wzorowany 1:1 na `danaco-console.html`
  (page-head z metryką, sekcje `section--paper` z `secno`, karty `area`, `flow`, akcent Fraunces).
- Kroje: jak w serwisie — General Sans (Fontshare), Plus Jakarta Sans, Manrope, DM Sans, Fraunces (Google Fonts).

## Obrazy (37 plików w `images/`, ~2 MB)

Wszystkie makiety i zrzuty sprawdzone OCR-em: brak nazwy dostawcy modelu językowego i „open source”.
**Makieta** = gotowa plansza z pakietu marki, nie zrzut działającej aplikacji. **Zrzut produkcji** =
Playwright, publiczne strony danaco-nexus.pl, tylko GET/HEAD (inne metody i każdy adres z `/wyprobuj`
blokowane — zablokowano 0 żądań), bez logowania.

| Plik | Źródło | Rodzaj |
|---|---|---|
| `nexus-window-computer.webp` / `.avif` | `marka/promocja/grafiki/sklep/komputer/sklep-komputer-01-2880x1800.png` | grafika sklepowa |
| `plan-window-computer.webp` | `…/sklep/komputer/sklep-komputer-02-2880x1800.png` | grafika sklepowa |
| `invoice-window-computer.webp` | `…/sklep/komputer/sklep-komputer-03-2880x1800.png` | grafika sklepowa |
| `nexus-phone-welcome.webp` | `…/sklep/telefon/sklep-telefon-01-1290x2796.png` | grafika sklepowa |
| `card-phone.webp` | `…/sklep/telefon/sklep-telefon-02-1290x2796.png` | grafika sklepowa |
| `conversation-voice-phone.webp` | `…/sklep/telefon/sklep-telefon-03-1290x2796.png` | grafika sklepowa |
| `invoice-phone.webp` | `…/sklep/telefon/sklep-telefon-05-1290x2796.png` | grafika sklepowa |
| `every-step-phone.webp` | `…/sklep/telefon/sklep-telefon-06-1290x2796.png` | grafika sklepowa |
| `scan-before.webp`, `scan-after.webp` | `marka/landing/page/zasoby/skan-{przed,po}.webp` | przykład przed/po |
| `zdjecie-przed.webp`, `zdjecie-po.webp` | `marka/landing/page/zasoby/babcia-{stara,kolor}.webp` | przykład przed/po |
| `conversation-in-progress.webp` | `marka/product/makiety/d02-rozmowa-w-toku.png` | makieta |
| `drop-files.webp` | `marka/product/makiety/d03-upuszczanie-plikow.png` | makieta |
| `palette-commands.webp` | `marka/product/makiety/d04-paleta-polecen.png` | makieta |
| `module-files.webp` | `marka/product/makiety/d05-pliki.png` | makieta |
| `module-knowledge.webp` | `marka/product/makiety/d06-wiedza.png` | makieta |
| `module-automations.webp` | `marka/product/makiety/d07-automatyzacje.png` | makieta |
| `settings-autonomy.webp` | `marka/product/makiety/d08-ustawienia.png` | makieta |
| `theme-light.webp` | `marka/product/makiety/d09-rozmowa-motyw-jasny.png` | makieta |
| `conversation-tablet.webp` | `marka/product/makiety/t01-rozmowa-tablet.png` | makieta |
| `phone-list-conversations.webp` | `marka/product/makiety/m01-lista-rozmow.png` | makieta |
| `phone-menu.webp` | `marka/product/makiety/m04-szuflada.png` | makieta |
| `phone-attachments.webp` | `marka/product/makiety/m05-arkusz-zalacznikow.png` | makieta |
| `website-home-computer.webp` | zrzut https://danaco-nexus.pl/ (ciemny, 1440) | zrzut produkcji |
| `website-home-phone.webp` | zrzut https://danaco-nexus.pl/ (jasny, 390) | zrzut produkcji |
| `portal-tools.webp` | zrzut /portal/narzedzia (ciemny, 1440) | zrzut produkcji |
| `portal-knowledge.webp` | zrzut /portal/wiedza (jasny, 1440) | zrzut produkcji |
| `portal-documentation.webp` | zrzut /portal/dokumentacja (ciemny, 1440) | zrzut produkcji |
| `portal-pricing-phone.webp` | zrzut /portal/cennik (jasny, 390) | zrzut produkcji |
| `film-one-day.webp` | `frontend/public/film/okladka.png` | okładka filmu |
| `film-nexus-in-work.webp` | `frontend/public/film/okladka-praca.png` | okładka filmu (przygotowana, na stronie nieużyta) |
| `nexus-brand.webp` | `frontend/public/kampania/okladki/nexus-marka-16x9.png` | okładka kampanii (przygotowana, nieużyta) |
| `og-danaco-nexus.jpg` | z `nexus-marka-16x9.png`, 1200×630 | obraz Open Graph |
| `nexus-logo.svg`, `nexus-logo-dark-background.svg` | `marka/logo/svg/logo-horizontal-on-{light,dark}.svg` | logo |

Na stronie: 31 różnych obrazów treści i 2 logo SVG (plus wariant AVIF głównego zrzutu i obraz OG); 2 pliki przygotowane, na razie nieużyte. Pełne zestawy surowych zrzutów produkcji
(6 stron × jasny/ciemny × 1440/390) leżą w `_zrodla/zrzuty/`. Zrzuty produkcji zawierają bieżące
teksty produkcji (na przykład liczby programów i przestrzeni) — zestarzeją się przy zmianach witryny Nexusa.

Świadomie **nie** użyte: `marka/design-system/wdrozenie/zrzuty/*` (stare: nazwa dostawcy modelu, „0 zł”);
strona główna produkcji w motywie jasnym na 1440 (hero nie przełącza motywu — zrzut wychodził pusty).

## Kontrole (28.09.2026)

- **vnu**: 1 błąd — nagłówek `h5` w stopce po `h2`. Stopka jest skopiowana 1:1 z serwisu i ten sam
  błąd ma żywa `danaco-console.html`. Błąd żywego serwisu z nawiasami `[]` w adresie Fontshare
  poprawiony tu przez zakodowanie (`f%5B%5D=`).
- **Przewijanie w poziomie na 390 px**: brak (`scrollWidth = clientWidth = 390`; także 1440).
- **axe** (`$DANACO_NEXUS_1_PROGRAMS_DIR/bin/axe`, WCAG 2.0–2.2 A/AA, lokalny podgląd): 0 naruszeń.
  Dodatkowo axe-core wstrzyknięty po przewinięciu całej strony (odsłonięte sekcje `.reveal`, tagi
  WCAG + best-practice): na 1440 tylko `heading-order` (stopka), na 390 dodatkowo `color-contrast`
  przełącznika „EN” w nagłówku — oba występują identycznie na żywej `danaco-console.html`.
  Kontrast bloku tytułowego axe pomija (tło gradientowe); policzony ręcznie: kolor `--gold` (kicker,
  „Metryka”) na kremowym tle 4,40:1, `--ink-muted` (etykiety metryki) 4,25:1 na kremie / 4,71:1 na bieli —
  na granicy AA dla drobnego tekstu, ten sam wzorzec co w serwisie.
- Nagłówek na 390 px (zwężone logo grupy przy lewej krawędzi) wygląda identycznie jak na żywej
  `danaco-console.html` — to zachowanie serwisu, nie tej podstrony.
- JSON-LD: poprawny JSON (sprawdzony parserem).
- Typografia: twarde spacje (U+00A0) po jednoliterowych wyrazach, między liczbą a jednostką i przed
  myślnikiem — wstawione skryptem tylko w węzłach tekstowych `<main>`. `typograf` nie został użyty
  na gotowym pliku, bo zamieniał znaki na encje i zmieniał wspólny nagłówek i stopkę serwisu.

## Do podmiany przy wdrożeniu w prawdziwym serwisie grupy

1. Plik docelowy: `danaco-nexus.html` w katalogu głównym serwisu (tak zakładają canonical, og:url, `@id`
   i odnośniki w menu). Obrazy przenieść na przykład do `assets/img/nexus/` i zmienić ścieżki `images/…`.
2. **Nie kopiować** `assets/` z tego katalogu — to kopia plików żywego serwisu tylko do podglądu.
3. `<meta name="robots" content="noindex,nofollow">` prowadzi do `index,follow,max-image-preview:large`.
4. Usunąć pasek „Wersja próbna…” (`p.demo-banner.nx-proba`).
5. `og:image` zmienić na adres bezwzględny (`https://www.danaco-group.pl/…/og-danaco-nexus.jpg`),
   tak samo `image` w JSON-LD (teraz wskazuje `https://www.danaco-group.pl/images/nexus-window-computer.webp`).
6. Menu i stopka są wspólne dla wszystkich stron serwisu: dopisany odnośnik „Danaco Nexus”
   (Portfolio i Danaco Share w menu, kolumna „Działalność” w stopce) trzeba dodać na **każdej** stronie
   albo w szablonie/wstawce, z której serwis je generuje. Tu `aria-current="page"` stoi przy wpisie
   w Portfolio.
7. Węzeł `Organization` `@id https://www.danaco-group.pl/#organization` — jeśli serwis grupy już
   publikuje ten węzeł na stronie głównej, można tu zostawić samo odwołanie `{"@id": …}`.
8. Dodać podstronę do mapy witryny serwisu grupy.

## Założenia

- Fakty wyłącznie ze zlecenia: wydawca, adres, NIP, twórca, ceny i plany, „dane i serwer w UE”,
  wypróbowanie bez rejestracji. Opisy funkcji — z tekstów witryny produktu
  (`/danaco/nexus/witryna/repozytorium`, strona `nexus`) i dokumentacji modułów aplikacji
  (`docs/modules/desktop.md`, `android.md`, `extension.md`), bez liczb, których nie ma w zleceniu
  (na przykład liczby programów serwera czy GB przestrzeni).
- Pominięte z witryny produktu: „Serwer stoi w Polsce” (zastąpione „w Unii Europejskiej”), nazwa
  dostawcy modelu, „open source”.
- Wejścia (przeglądarka, Windows, Android, rozszerzenie) opisane bez informacji o sposobie pobrania —
  nie ustalałem, które instalatory są dziś publicznie dostępne.
- NIP w danych wydawcy zapisany jak w zleceniu (`5482734802`); stopka serwisu używa formy `548 273 48 02`.

## Do decyzji właściciela

1. **Liczba zadań w tle w planie Pro — źródła się różnią:**

   | Źródło | Osobisty | Pro | Grupa |
   |---|---|---|---|
   | zlecenie | 4 | 4 | 8 |
   | żywy cennik danaco-nexus.pl/portal/cennik | 4 („Cztery zadania naraz”) | 8 („Osiem zadań naraz zamiast czterech”) | 8 |
   | kod aplikacji `backend/nexus/payments/plans.py` | 4 | 8 | 8 |
   | witryna produktu `src/data/cennik.json` | 1 | 4 | 8 |

   Na podstronie Osobisty = 4 i Grupa = 8 (zgodne ze zleceniem i z produkcją); przy Pro liczby
   **nie podałem**. Proszę rozstrzygnąć (prawdopodobnie 8). Osobno: `cennik.json` witryny produktu
   rozjeżdża się z produkcją (1/4/8).
2. **`@id` marki**: zlecenie każe `https://danaco-nexus.pl/#marka`, a witryna produktu publikuje
   `https://danaco-nexus.pl/#organizacja` (i `#witryna`); węzła `#marka` nigdzie nie ma. Albo dodać `#marka`
   w witrynie produktu, albo tu przejść na `#organizacja`.
3. „Zadania w tle” (zlecenie) a „zadania naraz” (produkcja) — jedno określenie dla obu stron.
4. Nazwa pliku i miejsca odnośników (`danaco-nexus.html`; menu Portfolio i Danaco Share, stopka „Działalność”).
5. Czy zostawić makiety z imieniem „Dariusz N.” i nazwą „Kowalczyk — biuro rachunkowe” (dane przykładowe z plansz marki).
6. Czy wymieniać Argon2 i HTTPS w sekcji bezpieczeństwa (tekst z witryny produktu).
7. Dostępność wejść: czy aplikacja Windows, Android i rozszerzenie są już publicznie do pobrania
   i czy dodać do nich odnośniki.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
