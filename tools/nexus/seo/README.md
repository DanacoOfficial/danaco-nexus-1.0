<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/seo/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# SEO: pomiar i czynności poza kodem

Ten katalog zawiera pomiar z dziennika dostępu oraz opis czynności na kontach właściciela, których nie da się zamknąć w kodzie aplikacji: Search Console i Bing, wynik z GitHuba, serwisy własne i kontrola odpowiedzi asystentów AI. Opisy i teksty są gotowe do wklejenia.

## Cel

Narzędzia pomiaru i kontroli SEO witryny produktu oraz opis czynności poza kodem aplikacji (Search Console, serwisy własne, kontrola odpowiedzi asystentów AI). Witrynę danaco-nexus.pl obsługuje strona Nexus Home; zadania niedotyczące kodu Nexusa leżą po stronie właściciela.

## Kto korzysta

Zespół Nexusa i administrator serwera; kontrole uruchamia się ręcznie, agregaty co godzinę z timera.

## Prerender stron i kontrola surowego HTML

Aplikacja jest jednostronicowa, więc robot bez JavaScriptu widział pustą powłokę. Każdy adres
z mapy witryny ma teraz plik `<static>/prerender/<ścieżka>/index.html` (dla „/” – `prerender/index.html`)
z wypełnionym `#root`, znacznikami głowy i danymi początkowymi; przeglądarka hydratuje go
(`hydrateRoot` w `apps/nexus-web/src/main.tsx`), a serwer podaje go zamiast `index.html`
(`_strona_spa` w `services/nexus-api/nexus/api/app.py`). Znaczniki z bazy (`znaczniki.zastosuj`) zastępują
w nim te z prerenderu, więc dokument ma po jednym `<title>`, adresie kanonicznym i opisie oraz
jeden węzeł `Organization`. Powłoka zostaje przy adresie z parametrem `widok`, `source`, `share`,
`tekst` lub `next`, na hoście `app.` i wszędzie tam, gdzie pliku prerenderu nie ma (bez błędu 500).

Prerender powstaje w dwóch miejscach:

1. **Budowa wydania** (`sudo danaco-release build nexus`, skrypt `deploy/steps/build-nexus`): `vite build --ssr` i
   `npm run prerender` zapisują `apps/nexus-web/dist/prerender`, które wydanie zabiera razem z `dist`.
   Dane (cennik, treści portalu, mapę witryny) skrypt czyta z działającej instancji:
   `PRERENDER_BAZA`, domyślnie production na `http://127.0.0.1:8930` (tylko GET). Budowa staje, gdy plików jest
   inaczej niż adresów mapy albo są błędy. Zaraz po nim kontrola języka witryny (LanguageTool)
   sprawdza teksty z `apps/nexus-web/dist/prerender` (`languagetool_sites.py` z wyjątkami
   `languagetool_exceptions.json`, usługa `DANACO_NEXUS_1_LANGUAGETOOL_URL`, domyślnie 127.0.0.1:8010): błędy
   przerywają budowę, niedostępna usługa to ostrzeżenie (`DANACO_NEXUS_1_RELEASE_LANGUAGETOOL=wymagany` zmienia je
   w przerwanie). Na końcu `apps/nexus-web/scripts/pattern-pages.mjs` porównuje stronę główną (1440 i 390 px) ze
   wzorcem zaakceptowanym przez właściciela (`design/mockups/nexus-home-page-reference`): różnica przerywa budowę,
   chyba że właściciel po odbiorze zatwierdzi wydanie `DANACO_NEXUS_1_RELEASE_PAGE_APPROVED=1` (nowy wzorzec:
   `node scripts/pattern-pages.mjs zrob --dist dist`). `DANACO_NEXUS_1_RELEASE_PRERENDER=0` pomija wszystkie trzy
   kroki (tylko do prób: strony wydania podają wtedy robotom pustą powłokę).
2. **Publikacja materiału** (`services/nexus-api/nexus/portal/prerender.py`): publikacja i zapis opublikowanej
   pozycji w panelu redaktora uruchamiają w tle prerender tego adresu, a
   `nexus-cli materialy-portalu … --opublikuj` odświeża całą mapę witryny. Wynik trafia do
   `<DANACO_NEXUS_1_DATA_DIR>/prerender` (katalog wydania jest tylko do odczytu, a usługa ma zapis w danych);
   serwer czyta go przed `<static>/prerender`, ale tylko gdy powstał z powłoki bieżącego wydania
   (plik `.odcisk-powloki`) – pliki odwołują się do skryptów z odciskiem w nazwie. Skrypt potrzebuje środowiska
   `scripts/prerender.ts`, `dist-ssr/entry-server.js` i `node_modules/jsdom` w `zrodla/apps/nexus-web` albo
   `apps/nexus-web` korzenia wydania; wydanie z `danaco-release` tego środowiska nie niesie, więc do następnego
   wydania serwer podaje prerender z budowy.
   Node bierze z `DANACO_NEXUS_1_NODE`, `PATH` albo `$DANACO_NEXUS_1_PROGRAMS_DIR/code/node`. Brak któregoś elementu albo
   błąd skryptu to ostrzeżenie w dzienniku (`<logi>/prerender.log`), nie błąd publikacji. Adres
   instancji, z której skrypt czyta dane: `DANACO_NEXUS_1_PRERENDER_DATABASE` (domyślnie `http://127.0.0.1:8930`;
   dla stagingu `http://127.0.0.1:8950`); `--bez-prerenderu` pomija odświeżenie.

### Kolejność po wydaniu treści

1. budowa (`sudo danaco-release build nexus`: interfejs → prerender → język witryny),
2. staging (`sudo danaco-release preview nexus`), po oględzinach production (`sudo danaco-release promote nexus`),
3. wczytanie materiałów: `deploy/nexus-cli.sh materialy-portalu --katalog services/nexus-api/content/portal/content-<rodzaj> --rodzaj <rodzaj> --opublikuj`
   (dla czterech rodzajów: `dokumentacja` z `content-starter`, `blog` z `content-blog`, `wiedza` z `content-knowledge`,
   `strona` z `content-pages`); ostatnie wywołanie odświeża prerender całej mapy witryny, wcześniejsze można wykonać
   z `--bez-prerenderu`,
4. kontrola na production: `python3 tools/nexus/seo/raw.py https://nexus.danaco-nexus.pl` – oczekiwane N/N.

Po każdym wydaniu z nową powłoką katalog danych przestaje obowiązywać, a do pierwszej publikacji
serwer podaje prerender z budowy (dane z instancji, która działała w chwili budowy).

### raw.py – co widzi robot bez JavaScriptu

`raw.py <baza>` bierze adresy z `<baza>/sitemap.xml` (liczby nie zakłada), pobiera każdy zwykłym
GET (bez JavaScriptu, ciasteczek i przekierowań) i sprawdza: kod 200, jeden `<h1>`, co najmniej
100 słów treści, co najmniej 10 odnośników, JSON-LD strony oraz dokładnie jeden `<title>`, adres
kanoniczny i węzeł `Organization`. Wypisuje tabelę i wynik `N/M`; kod wyjścia 0 – wszystkie
przechodzą, 1 – któryś nie, 2 – mapa witryny niedostępna. Staging: `--basic-auth-plik
$DANACO_NEXUS_1_SECRETS_DIR/caddy/admin-staging-basic-auth` (plik `login:hasło`, skrypt niczego z niego nie wypisuje).
Wysyła wyłącznie GET, więc może czytać production. `render_check.py` to osobna kontrola
z przeglądarką (JavaScript, robots) – `raw.py` jej nie zastępuje.

### Service worker a prerender

Aplikacja instalowana (PWA) rejestruje service worker z powłoką `index.html` jako `navigateFallback`.
Worker nie przechwytuje nawigacji do adresów, które serwer podaje z prerenderu; dla nich pobiera dokument
z sieci, więc powracający gość dostaje stronę z treścią w HTML, a nie pustą powłokę. Robotów worker nie
dotyczy (nie mają go).

Wykaz jest w jednym miejscu, `apps/nexus-web/src/pwa-routes.ts` (`NAWIGACJA_POZA_POWLOKA`), i trafia do
`navigateFallbackDenylist` w `apps/nexus-web/vite.config.ts` (`dist/sw.js`). Worker dopasowuje `pathname + search`
nawigacji.

| Wyrażenie | Adresy |
|---|---|
| `/^\/api\//` | API |
| `/^\/share-target/` | odbiór udostępnianych plików |
| `/^\/pobierz(\/\|$)/` | instalatory |
| `/[?&]widok=panel/` | panel osadzany |
| `/^\/s\//` | strony Twórcy stron |
| `/^\/robots\.txt$/`, `/^\/sitemap\.xml$/` | kanały dla wyszukiwarek |
| `/^\/portal(?:[/?]\|$)/` | cały portal: `/portal`, strony stałe z mapy witryny, pozycje treści (`/portal/blog/<adres>`, `/portal/wiedza/<adres>`, `/portal/dokumentacja/<adres>`, `/portal/s/<adres>`), kanały `/portal/atom.xml` i `/portal/rss.xml`, a także `/portal/konto`, `/portal/panel`, `/portal/admin`, `/portal/szukaj` |
| `/^\/(?:\?(?!(?:.*&)?(?:widok\|source\|share\|tekst\|next)=).*)?$/` | strona produktu pod `/` (także z parametrami kampanii, na przykład `/?utm_source=…`), bez wejść do aplikacji |

Zostają w powłoce, czyli działają bez sieci: `/czat`, `/c/<uuid>`, `/m/<id>`, `/start`, `/wyprobuj`, `/zaloguj`,
`/?source=pwa` i pozostałe wejścia pod `/` z parametrem `source`, `share`, `tekst` albo `next`. Te same parametry
serwer traktuje jak powłokę zamiast prerenderu (`PARAMETRY_POWLOKI` w `services/nexus-api/nexus/api/markers.py`);
test `apps/nexus-web/src/__tests__/pwa-routes.test.ts` pilnuje zgodności obu list i trasowania `parseRoute`.
`/start` nie ma prerenderu (nie należy do mapy witryny), więc nie jest wykluczony.

`workbox.directoryIndex` ma wartość `null`: bez tego worker mapuje nawigację do „/” na wstępnie zapisany
`/index.html` jeszcze przed sprawdzeniem wykluczeń i strona produktu dostaje powłokę.

Powłoka we wstępnym buforze workera to surowy `index.html` (ok. 8 kB), nie strona produktu z prerenderu.
Serwer odpowiada na `/index.html` przekierowaniem 301 na `/` dla nawigacji i robotów (jeden adres w indeksie),
a żądaniu workera – z parametrem `__WB_REVISION__` albo z nagłówkiem `Sec-Fetch-Mode` innym niż `navigate` –
oddaje surowy plik z kodem 200 (`spa` w `services/nexus-api/nexus/api/app.py`, test `services/nexus-api/tests/test_markers.py`).

Skutki, o których wiedzieć:

- Bez sieci nie otworzy się strona produktu pod „/” ani żadna strona portalu (prerender nie jest we wstępnym
  buforze, a treść portalu i tak wymaga API). Trasy aplikacji działają bez sieci jak dotąd.
- Zainstalowana aplikacja startuje z `start_url` = `/czat?source=pwa`, więc jej start bez sieci nie zależy od
  wykluczeń. Okna aplikacji na Androida i komputer otwierają „/” (`jestOknemAplikacji`); bez sieci to okno nie
  dostanie powłoki spod „/” (nie ma wtedy też API).
- Nowy worker czeka na zatwierdzenie aktualizacji (`registerType: "prompt"`): gość z zainstalowanym starym
  workerem dostaje prerender po zamknięciu wszystkich kart witryny albo po zatwierdzeniu aktualizacji.
- Kontrola na instancji z prerenderem (aktywny worker, karta już sterowana): `/`, `/portal`, `/portal/cennik`,
  `/portal/oferta`, `/portal/blog` i `/?utm_source=newsletter` wracają z serwera z `data-prerender="1"`, treścią
  w `#root` i `<h1>`; `/czat`, `/c/<uuid>`, `/m/<id>`, `/start`, `/wyprobuj`, `/zaloguj`, `/?source=pwa` odpowiadają
  z workera i rysują aplikację, także po odcięciu sieci.

## agregaty dziennika dostępu

`aggregates_log.py` czyta dziennik Caddy w formacie JSON i zapisuje po jednym pliku na dzień
(UTC): statusy odpowiedzi, 404 według ścieżki, wizyty robotów (wyszukiwarki i asystenci AI,
z potwierdzeniem Googlebota i bingbota odwrotnym DNS przy `--dns`) oraz wejścia z wyszukiwarek
i asystentów AI według strony wejścia. **W wynikach nie ma adresów IP ani zapytań (`?…`).**

Uruchamianie: skrypt czyta surowe dzienniki z adresami IP, więc działa z uprawnieniami do ich odczytu, raz na
dobę. Harmonogram, konto i katalog wyników należą do konfiguracji środowiska, nie do repozytorium.

Wyniki: `<katalog z opcji --wyniki>/<RRRR-MM-DD>.json`. Przegląd tygodniowy: suma
`404_wg_sciezki` (adresy z mapy witryny nie mogą się tam powtarzać), `roboty.Googlebot.api`
(po poprawce robots.txt renderer ma pobierać `/api/portal/contents`), `wejscia_z_wyszukiwarek_i_ai`.
Retencja surowego dziennika zależy od `roll_keep` w konfiguracji serwera HTTP (decyzja właściciela;
rekomendacja: 14 dni surowych, agregaty bez limitu). Agregaty przeżywają obrót dziennika, bo
każdy dzień ma osobny plik.

## Kontrola renderowania jak robot (po każdej zmianie technicznej)

`render_check.py` otwiera strony w Chromium bez okna tak, jak robi to renderer przestrzegający
`robots.txt`: żądania do zamkniętych ścieżek są przerywane, a wszystko poza GET/HEAD blokowane
(skrypt nie zakłada kont próbnych). Wypisuje meta robots, adres kanoniczny, H1, liczbę słów,
obecność kwot i odpowiedź FAQ o cenie. Do czasu Search Console to jedyny sposób, żeby sprawdzić,
czy artykuły nie renderują się jako „nie znaleziono” z „noindex”.

```bash
PLAYWRIGHT_BROWSERS_PATH=$DANACO_NEXUS_1_PROGRAMS_DIR/web/playwright TMPDIR=/tmp $DANACO_NEXUS_1_PROGRAMS_DIR/bin/python-przegladarka tools/nexus/seo/render_check.py https://nexus.danaco-nexus.pl
```

## Google Search Console i Bing Webmaster Tools

1. **Search Console** (konto Google właściciela, nie konto techniczne): „Dodaj usługę” →
   **Domena** → `danaco-nexus.pl`. Google poda rekord `TXT` w postaci
   `google-site-verification=…`; dodaj go w strefie DNS domeny (obecne rekordy TXT: SPF
   i `1|www.danaco-nexus.pl` zostają bez zmian), odczekaj i kliknij „Zweryfikuj”.
2. **Mapa witryny**: Search Console → Mapy witryn → `https://nexus.danaco-nexus.pl/sitemap.xml`.
3. **Pomiar skuteczności**: eksport raportów „Strony” i „Skuteczność” (28 dni) do arkusza pomiaru
   właściciela, przed i po każdej zmianie technicznej witryny.
4. **Test adresu na żywo** po wdrożeniu poprawek: `/portal/blog/plany-nexusa`, `/portal/cennik`,
   `/portal/wiedza/skany-na-dane` — w wyrenderowanym HTML ma być treść artykułu i kwoty,
   a w „Więcej informacji → Zasoby strony” brak zablokowanych `/api/portal/contents`.
5. **Bing Webmaster Tools**: „Importuj z Google Search Console” (weryfikacja przechodzi razem
   z usługą Google), potem ta sama mapa witryny.

## nieaktualny wynik z GitHuba

1. Google: <https://search.google.com/search-console/remove-outdated-content> → adres
   `https://github.com/DanacoGroup/danaco-nexus` (strona zwraca 404, więc wniosek dotyczy
   usunięcia z wyników całej pozycji).
2. Bing: Webmaster Tools → „Content Removal Tool” → ten sam adres.
3. GitHub → organizacja DanacoGroup → Settings → Profile → **URL**: `https://danaco-nexus.pl`.
4. Co tydzień: zapytanie „danaco nexus” w oknie prywatnym google.pl i bing.com; zapis wyniku
   w arkuszu pomiaru, do skutku.

## serwisy własne

**danaco-group.pl, sekcja technologii (`obszary.html#technologia`) — tekst do wstawienia:**

> **Danaco Nexus** — osobisty asystent AI po polsku, który oddaje gotowy plik: zamienia skany
> w tekst i arkusze, spisuje nagrania ze spotkań, tłumaczy dokumenty z zachowaniem układu
> i odnawia zdjęcia. [nexus.danaco-nexus.pl](https://nexus.danaco-nexus.pl)

**Graf danych strukturalnych serwisu grupy** — do istniejącego węzła
`https://www.danaco-group.pl/#organization` dopisz markę:

```json
{
  "@type": "Brand",
  "@id": "https://nexus.danaco-nexus.pl/#marka",
  "name": "Danaco Nexus",
  "url": "https://nexus.danaco-nexus.pl/"
}
```

i w węźle organizacji: `"brand": {"@id": "https://nexus.danaco-nexus.pl/#marka"}`.

**LinkedIn spółki** — wpis w sekcji „Informacje” (strona internetowa produktu) i jeden post
z tym samym opisem co wyżej. Wszędzie pełna nazwa „Danaco Nexus”, bez nazwy dostawcy silnika
i bez hasła „serwer w Polsce” do czasu potwierdzenia lokalizacji (decyzja właściciela).

## kontrola odpowiedzi asystentów AI (co miesiąc)

Systemy: ChatGPT (z wyszukiwaniem), Perplexity, Gemini, Copilot, Tryb AI Google. Pytania:

1. Czym jest Danaco Nexus?
2. Ile kosztuje Danaco Nexus?
3. Gdzie wypróbować Danaco Nexus bez rejestracji?
4. Czy Danaco Nexus działa po polsku?
5. Jak zamienić skan faktury na arkusz Excel po polsku?
6. Jak zrobić notatkę ze spotkania z nagrania po polsku?
7. Jak przetłumaczyć PDF z angielskiego na polski z zachowaniem układu?
8. Jaki asystent AI oddaje gotowy plik zamiast tekstu w czacie?
9. Czy Danaco Nexus to projekt open source?
10. Kto stoi za Danaco Nexus?

Zapis w arkuszu: data, system, pytanie, czy jest wzmianka, czy jest odnośnik do
`nexus.danaco-nexus.pl`, błędne informacje (na przykład „open source”, „ceny przed startem sprzedaży”).

## Opisy do katalogów narzędzi AI (po przełączeniu witryny i decyzji o katalogach)

Ten sam opis i te same fakty we wszystkich zgłoszeniach; cen nie wpisujemy — katalogi rzadko je
aktualizują, więc zawsze odnośnik do cennika. Listę zgłoszeń (katalog, data, adres wpisu, stan)
prowadzi właściciel w arkuszu pomiaru.

- **Nazwa:** Danaco Nexus
- **Adres:** `https://nexus.danaco-nexus.pl/`
- **Cennik:** `https://nexus.danaco-nexus.pl/portal/cennik`
- **Kategoria:** asystent AI / automatyzacja dokumentów
- **Język interfejsu:** polski
- **Wydawca:** Danaco Group (pełne dane spółki z decyzji właściciela)

**Opis krótki (do 160 znaków):**

> Asystent AI po polsku, który oddaje gotowy plik: skan na arkusz, nagranie na notatkę, PDF
> przetłumaczony z zachowaniem układu.

**Opis długi:**

> Danaco Nexus to osobisty asystent AI po polsku nastawiony na gotowe pliki zamiast odpowiedzi
> w czacie. Zamienia skany i zdjęcia dokumentów w tekst i arkusze, spisuje nagrania ze spotkań
> i przygotowuje z nich notatki, tłumaczy PDF i DOCX z zachowaniem układu oraz odnawia stare
> zdjęcia do druku. Wynik pobierasz jako plik — DOCX, XLSX, PDF albo obraz. Działa w
> przeglądarce, bez instalacji; aktualne plany i ceny są w cenniku.

Bez nazwy dostawcy silnika, bez „open source” i bez hasła „serwer w Polsce” do potwierdzenia lokalizacji.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `aggregates_log.py` | dzienne agregaty dziennika dostępu Caddy dla pomiaru SEO, bez adresów IP | zespół (git) | tak |
| `danaco-nexus-seo-agregaty.service`, `.timer` | jednostki uruchamiające agregaty co godzinę | zespół (git) | tak |
| `gsc_account_services.py` | Google Search Console kontem usługi: token, weryfikacja, mapa, właściciel, stan | zespół (git) | tak |
| `indexnow.py` | zgłoszenie adresów z mapy witryny przez IndexNow (Bing, Yandex, Seznam) | zespół (git) | tak |
| `language_sites.py`, `language_sites_exceptions.json` | kontrola języka i typografii tekstów witryny oraz jej wyjątki | zespół (git) | tak |
| `languagetool_sites.py`, `languagetool_exceptions.json` | kontrola LanguageTool dla tekstów witryny i jej wyjątki | zespół (git) | tak |
| `package-prerender.mjs` | kopiuje do wydania pakiety potrzebne prerenderowi po publikacji materiału | zespół (git) | tak |
| `render_check.py` | renderowanie strony jak robot przestrzegający `robots.txt` | zespół (git) | tak |
| `raw.py` | kontrola surowego HTML witryny: co widzi robot bez JavaScriptu | zespół (git) | tak |
| `measurement/` | wyniki kontroli renderowania (`RRRR-MM-DD-render-*.json`) | skrypt `render_check.py` | tak |
| `examples/` | generator plików przykładowych witryny | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
