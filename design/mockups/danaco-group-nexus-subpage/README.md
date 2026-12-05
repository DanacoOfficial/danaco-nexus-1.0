# Danaco Nexus — podstrona serwisu danaco-group.pl (WERSJA PRÓBNA)

Stan: 28.09.2026. Projekt do akceptacji właściciela. **Nic nie zostało wdrożone** na
www.danaco-group.pl, repozytorium serwisu grupy nie było zmieniane, produkcja Nexusa, usługi
i Caddy — nietknięte. Jedyna zmiana poza tym katalogiem: `sudo install -d -o admin`
katalogu `/danaco/nexus/projekty` (rodzic `/danaco/nexus` należy do roota).

- Podgląd: otwórz `index.html` (wszystkie zasoby względne) albo
  `python3 -m http.server 8766 --bind 127.0.0.1` w tym katalogu → http://127.0.0.1:8766/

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
| `obrazy/` | obrazy podstrony (WebP, 1 AVIF, 2 SVG, 1 JPG do OG) |

Przebudowa po zmianie treści: `python3 _zrodla/zloz.py`.

## Skąd jest serwis grupy

- www.danaco-group.pl obsługuje nginx na **danaco-web** (`/etc/nginx/sites-available/danaco-group`),
  który tylko przekazuje ruch tunelem do `http://10.66.0.1:8093` — statyka leży na hoście
  **danaco-system** (10.66.0.1). Do tego hosta nie ma dostępu z tego serwera ani z danaco-server,
  więc kodu źródłowego serwisu nie oglądałem.
- Wygląd odtworzony z żywej strony: pobrane `index.html`, `obszary.html`, `kontakt.html`,
  `danaco-console.html`, `assets/css/styles.css?v=20260602f` (Web Design Kit 4.3), `assets/js/main.js`,
  logo i krój Brinnan. Układ podstrony jest wzorowany 1:1 na `danaco-console.html`
  (page-head z metryką, sekcje `section--paper` z `secno`, karty `area`, `flow`, akcent Fraunces).
- Kroje: jak w serwisie — General Sans (Fontshare), Plus Jakarta Sans, Manrope, DM Sans, Fraunces (Google Fonts).

## Obrazy (37 plików w `obrazy/`, ~2 MB)

Wszystkie makiety i zrzuty sprawdzone OCR-em: brak nazwy dostawcy modelu językowego i „open source”.
**Makieta** = gotowa plansza z pakietu marki, nie zrzut działającej aplikacji. **Zrzut produkcji** =
Playwright, publiczne strony danaco-nexus.pl, tylko GET/HEAD (inne metody i każdy adres z `/wyprobuj`
blokowane — zablokowano 0 żądań), bez logowania.

| Plik | Źródło | Rodzaj |
|---|---|---|
| `nexus-okno-komputer.webp` / `.avif` | `marka/promocja/grafiki/sklep/komputer/sklep-komputer-01-2880x1800.png` | grafika sklepowa |
| `plan-okno-komputer.webp` | `…/sklep/komputer/sklep-komputer-02-2880x1800.png` | grafika sklepowa |
| `faktura-okno-komputer.webp` | `…/sklep/komputer/sklep-komputer-03-2880x1800.png` | grafika sklepowa |
| `nexus-telefon-powitanie.webp` | `…/sklep/telefon/sklep-telefon-01-1290x2796.png` | grafika sklepowa |
| `kartka-telefon.webp` | `…/sklep/telefon/sklep-telefon-02-1290x2796.png` | grafika sklepowa |
| `rozmowa-glosowa-telefon.webp` | `…/sklep/telefon/sklep-telefon-03-1290x2796.png` | grafika sklepowa |
| `faktura-telefon.webp` | `…/sklep/telefon/sklep-telefon-05-1290x2796.png` | grafika sklepowa |
| `kazdy-krok-telefon.webp` | `…/sklep/telefon/sklep-telefon-06-1290x2796.png` | grafika sklepowa |
| `skan-przed.webp`, `skan-po.webp` | `marka/landing/strona/zasoby/skan-{przed,po}.webp` | przykład przed/po |
| `zdjecie-przed.webp`, `zdjecie-po.webp` | `marka/landing/strona/zasoby/babcia-{stara,kolor}.webp` | przykład przed/po |
| `rozmowa-w-toku.webp` | `marka/product/makiety/d02-rozmowa-w-toku.png` | makieta |
| `upuszczanie-plikow.webp` | `marka/product/makiety/d03-upuszczanie-plikow.png` | makieta |
| `paleta-polecen.webp` | `marka/product/makiety/d04-paleta-polecen.png` | makieta |
| `modul-pliki.webp` | `marka/product/makiety/d05-pliki.png` | makieta |
| `modul-wiedza.webp` | `marka/product/makiety/d06-wiedza.png` | makieta |
| `modul-automatyzacje.webp` | `marka/product/makiety/d07-automatyzacje.png` | makieta |
| `ustawienia-autonomia.webp` | `marka/product/makiety/d08-ustawienia.png` | makieta |
| `motyw-jasny.webp` | `marka/product/makiety/d09-rozmowa-motyw-jasny.png` | makieta |
| `rozmowa-tablet.webp` | `marka/product/makiety/t01-rozmowa-tablet.png` | makieta |
| `telefon-lista-rozmow.webp` | `marka/product/makiety/m01-lista-rozmow.png` | makieta |
| `telefon-menu.webp` | `marka/product/makiety/m04-szuflada.png` | makieta |
| `telefon-zalaczniki.webp` | `marka/product/makiety/m05-arkusz-zalacznikow.png` | makieta |
| `witryna-glowna-komputer.webp` | zrzut https://danaco-nexus.pl/ (ciemny, 1440) | zrzut produkcji |
| `witryna-glowna-telefon.webp` | zrzut https://danaco-nexus.pl/ (jasny, 390) | zrzut produkcji |
| `portal-narzedzia.webp` | zrzut /portal/narzedzia (ciemny, 1440) | zrzut produkcji |
| `portal-wiedza.webp` | zrzut /portal/wiedza (jasny, 1440) | zrzut produkcji |
| `portal-dokumentacja.webp` | zrzut /portal/dokumentacja (ciemny, 1440) | zrzut produkcji |
| `portal-cennik-telefon.webp` | zrzut /portal/cennik (jasny, 390) | zrzut produkcji |
| `film-jeden-dzien.webp` | `frontend/public/film/okladka.png` | okładka filmu |
| `film-nexus-w-pracy.webp` | `frontend/public/film/okladka-praca.png` | okładka filmu (przygotowana, na stronie nieużyta) |
| `nexus-marka.webp` | `frontend/public/kampania/okladki/nexus-marka-16x9.png` | okładka kampanii (przygotowana, nieużyta) |
| `og-danaco-nexus.jpg` | z `nexus-marka-16x9.png`, 1200×630 | obraz Open Graph |
| `nexus-logo.svg`, `nexus-logo-ciemne-tlo.svg` | `marka/logo/svg/logo-horizontal-on-{light,dark}.svg` | logo |

Na stronie: 31 różnych obrazów treści i 2 logo SVG (plus wariant AVIF głównego zrzutu i obraz OG); 2 pliki przygotowane, na razie nieużyte. Pełne zestawy surowych zrzutów produkcji
(6 stron × jasny/ciemny × 1440/390) leżą w `_zrodla/zrzuty/`. Zrzuty produkcji zawierają bieżące
teksty produkcji (np. liczby programów i przestrzeni) — zestarzeją się przy zmianach witryny Nexusa.

Świadomie **nie** użyte: `marka/design-system/wdrozenie/zrzuty/*` (stare: nazwa dostawcy modelu, „0 zł”);
strona główna produkcji w motywie jasnym na 1440 (hero nie przełącza motywu — zrzut wychodził pusty).

## Kontrole (28.09.2026)

- **vnu**: 1 błąd — nagłówek `h5` w stopce po `h2`. Stopka jest skopiowana 1:1 z serwisu i ten sam
  błąd ma żywa `danaco-console.html`. Błąd żywego serwisu z nawiasami `[]` w adresie Fontshare
  poprawiony tu przez zakodowanie (`f%5B%5D=`).
- **Przewijanie w poziomie na 390 px**: brak (`scrollWidth = clientWidth = 390`; także 1440).
- **axe** (`/danaco-nexus/danaco-programs/bin/axe`, WCAG 2.0–2.2 A/AA, lokalny podgląd): 0 naruszeń.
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
   i odnośniki w menu). Obrazy przenieść np. do `assets/img/nexus/` i zmienić ścieżki `obrazy/…`.
2. **Nie kopiować** `assets/` z tego katalogu — to kopia plików żywego serwisu tylko do podglądu.
3. `<meta name="robots" content="noindex,nofollow">` → `index,follow,max-image-preview:large`.
4. Usunąć pasek „Wersja próbna…” (`p.demo-banner.nx-proba`).
5. `og:image` zmienić na adres bezwzględny (`https://www.danaco-group.pl/…/og-danaco-nexus.jpg`),
   tak samo `image` w JSON-LD (teraz wskazuje `https://www.danaco-group.pl/obrazy/nexus-okno-komputer.webp`).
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
  (`docs/moduly/pulpit.md`, `android.md`, `rozszerzenie.md`), bez liczb, których nie ma w zleceniu
  (np. liczby programów serwera czy GB przestrzeni).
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
   | kod aplikacji `backend/nexus/platnosci/plany.py` | 4 | 8 | 8 |
   | witryna produktu `src/dane/cennik.json` | 1 | 4 | 8 |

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
