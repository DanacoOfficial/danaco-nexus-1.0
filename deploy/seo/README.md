# SEO: pomiar i czynności poza kodem

Katalog wykonuje część planu wdrożenia SEO (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/audyt/03-seo/plan-wdrozenia/plan-wdrozenia-seo.md`),
której nie da się zamknąć w kodzie aplikacji: pomiar z dziennika dostępu oraz czynności na
kontach właściciela — Search Console i Bing, nieaktualny wynik z GitHuba, serwisy
własne i kontrola odpowiedzi asystentów AI. Opisy i teksty są gotowe do wklejenia.

## Cel

Narzędzia pomiaru i kontroli SEO witryny produktu oraz opis czynności poza kodem aplikacji (Search Console, serwisy własne, kontrola odpowiedzi asystentów AI). Sekcja „Stan zadań planu” opisuje stan z 28.09.2026 i nie jest aktualizowana; witrynę danaco-nexus.pl obsługuje po decyzji właściciela 41 strona Nexus Home, więc zadania niedotyczące kodu Nexusa są historyczne.

## Kto korzysta

Zespół Nexusa i administrator serwera; kontrole uruchamia się ręcznie, agregaty co godzinę z timera.

## Stan zadań planu z 28.09.2026 (historyczny)

Zmiany aplikacji są na produkcji od wydania `20260928-193136-8d6f2c6` (28.09.2026, ok. 19:50 UTC;
cofnięcie: `repozytorium/wydania/cofnij.sh` do `20260928-191833-3b70121`); kontrola renderowania po
wdrożeniu: 6 z 6 stron `index, follow`, kanoniczne na siebie, FAQ strony głównej z kwotami, a 24 pozycje treści z metadanymi
wczytano do baz przedsionka i produkcji (`materialy-portalu … --opublikuj`).

| Zadanie | Gdzie | Stan |
|---|---|---|
| robots.txt: trzy źródła treści otwarte, `X-Robots-Tag` na `/api/*` | `backend/nexus/portal/kanaly.py`, `api/app.py` | w kodzie, testy |
| `/wyprobuj` poza mapą i z „noindex” | `kanaly.py`, `api/znaczniki.py` | w kodzie, testy |
| kanoniczny `/start` → `/` | `api/znaczniki.py` | w kodzie, testy |
| „noindex” tylko po 404 | `frontend/src/portal/dane.ts`, `Wpis.tsx`, `Dokumentacja.tsx` | w kodzie |
| liczby z jednego źródła | `Zastosowania.tsx`, wpis bloga, `narzedzia.ts`, ostrzeżenie w `zbuduj.sh`, łatka witryny | w kodzie |
| FAQ o cenie z kwotami z cennika | `frontend/src/landing/ceny.ts` | w kodzie, testy |
| metadane i odnośniki 24 pozycji | `dokumentacja/portal/tresci-*`, importer `materialy.py` | w plikach; do bazy: `materialy-portalu … --opublikuj` |
| agregaty dziennika | ten katalog | zainstalowane 28.09.2026: timer co godzinę, skrypt w `/usr/local/sbin/danaco-nexus-seo-agregaty` (kopia z repozytorium — po zmianie skryptu zainstalować ponownie), wyniki `/var/lib/danaco-nexus-seo/dziennik/` |
| kanoniczny ze stałego adresu strony produktu | `frontend/src/adresPubliczny.ts`, `backend/nexus/portal/ustawienia.py` | w kodzie: `https://nexus.danaco-nexus.pl` (`NEXUS_PORTAL_PUBLIC_URL`); `NEXUS_PUBLIC_URL` to adres aplikacji `https://app.danaco-nexus.pl` (stan wg decyzji 41; w dniu wdrożenia 28.09.2026 był to adres `danaco-nexus.pl`) |
| `lastmod` tylko przy zmianie treści | `backend/nexus/portal/repozytorium.py` | w kodzie, testy |
| `api.` 301, `http://www` jednym skokiem | `repozytorium/platforma/caddy/danaco-nexus-aplikacja.caddy` (`api.`) i `danaco-nexus-home.caddy` (`http://www`) | na serwerze od 28.09.2026 (kopia poprzedniego pliku: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus/kopie-caddy-20260928/`) |
| host `app.` bez indeksu (część aplikacji) | `api/app.py`, `kanaly.py` | w kodzie, testy; DNS i blok Caddy — operator |
| bloki `app.` i `test-app.` | `repozytorium/platforma/caddy/rozdzial-app.caddy.projekt` → `/etc/caddy/witryny/danaco-nexus.rozdzial-app.caddy` | działa od 28.09.2026: rekordy A w OVH (`repozytorium/platforma/domeny/ustaw-dns.py`), certyfikaty, `app.` z `noindex` i kanonicznym na stronę produktu, `test-app.` za hasłem |
| blok domeny po przełączeniu (etap 4) i cofnięcie | `repozytorium/platforma/caddy/przelaczenie-domeny.caddy.projekt` | dwie próby na przedsionku 28.09.2026 (raport: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/skille-robocze/proba-domeny/RAPORT.md`). Próba 1 (import witryny na poziomie bloku): przełączenie i cofnięcie działają, ale nagłówki witryny nadpisywały nagłówki aplikacji (`microphone=()`, podwójne `Cache-Control`), pętla `/s/…`, `/404` → 200. Próba 2 (witryna w ostatnim `handle`, łatka witryny 0009, projekt poprawiony): nagłówki aplikacji bez zmian, bez pętli, `/404` → 404, 67 z 70 adresów `01-migracja-adresow.csv` → 200 albo 301→200 (3 wyjątki jak dziś w aplikacji), cofnięcie działa. Przełączenie domeny wdrożone 28.09.2026 23:12 UTC i **cofnięte 29.09.2026 00:17 UTC na polecenie właściciela**: nowa witryna miała ok. 1/3 treści dawnej strony głównej aplikacji (pełny zrzut 5060 px wobec 15659 px). Domena główna znów podaje portal aplikacji; ponowne przełączenie dopiero po zgodności treści witryny z portalem i akceptacji właściciela |
| Fala 4: artykuły informacyjne (strategia 5/10, 5/14, 5/17) | `dokumentacja/portal/tresci-wiedza/11–13` | w bazach przedsionka i produkcji jako szkice (niepublikowane, poza mapą); publikacja po przeglądzie właściciela |
| Zadania witryny (osobne repozytorium) | repozytorium witryny | łatki 0001–0007 nałożone na gałąź `seo/wdrozenie-planu` repozytorium witryny (lokalnie; wypchnięcie wymaga klucza `github-witryna`); bez `sameAs` i bez listy robotów (decyzje właściciela) |
| opisy do katalogów | ten plik | tekst gotowy; zgłoszenia — właściciel po przełączeniu witryny i decyzji o katalogach |
| „Jak działa Danaco Nexus” | `dokumentacja/portal/tresci-wiedza/14-jak-dziala-danaco-nexus.md` | opublikowany 28.09.2026 |
| Hasło o lokalizacji serwera | wpis `tresci-blog/02-prywatnosc-i-dane.md` | nadal „serwer w Polsce” — zmiana po potwierdzeniu lokalizacji |
| Google Search Console | `deploy/seo/gsc_konto_uslugi.py`, rekord TXT w `repozytorium/platforma/domeny/danaco-nexus.pl.json` | 28.09.2026: domena `sc-domain:danaco-nexus.pl` zweryfikowana kontem usługi `danaco-nexus@danaco-nexus.iam.gserviceaccount.com`, właściciele: to konto i dnaharnowicz@danaco-group.pl, `sitemap.xml` zgłoszona; Bing bez konta: IndexNow (`deploy/seo/indexnow.py`, klucz pod `/36c2901183302bd2084a3bc50df7f324.txt`), 41 adresów zgłoszonych 28.09.2026; import do Bing Webmaster Tools wymaga logowania właściciela |
| wynik z GitHuba | konta właściciela | 28.09.2026: adres profilu DanacoGroup na GitHubie = https://danaco-nexus.pl; Google „Refresh Outdated Content” dla github.com/DanacoGroup/danaco-nexus — oczekuje (29.09.2026); Bing Content Removal — do zrobienia; kontrola wyniku „danaco nexus” co tydzień |
| Serwisy własne i kontrola odpowiedzi asystentów AI | konta właściciela | instrukcje niżej |

## Prerender stron i kontrola surowego HTML

Aplikacja jest jednostronicowa, więc robot bez JavaScriptu widział pustą powłokę. Każdy adres
z mapy witryny ma teraz plik `<static>/prerender/<ścieżka>/index.html` (dla „/” – `prerender/index.html`)
z wypełnionym `#root`, znacznikami głowy i danymi początkowymi; przeglądarka hydratuje go
(`hydrateRoot` w `frontend/src/main.tsx`), a serwer podaje go zamiast `index.html`
(`_strona_spa` w `backend/nexus/api/app.py`). Znaczniki z bazy (`znaczniki.zastosuj`) zastępują
w nim te z prerenderu, więc dokument ma po jednym `<title>`, adresie kanonicznym i opisie oraz
jeden węzeł `Organization`. Powłoka zostaje przy adresie z parametrem `widok`, `source`, `share`,
`tekst` lub `next`, na hoście `app.` i wszędzie tam, gdzie pliku prerenderu nie ma (bez błędu 500).

Prerender powstaje w dwóch miejscach:

1. **Budowa wydania** (`repozytorium/wydania/zbuduj.sh`, krok `prerender`): `vite build --ssr` i
   `npm run prerender` zapisują `frontend/dist/prerender`, które wydanie zabiera razem z `dist`.
   Dane (cennik, treści portalu, mapę witryny) skrypt czyta z działającej instancji:
   `PRERENDER_BAZA`, domyślnie produkcja na `http://127.0.0.1:8930`. Bramka staje, gdy plików jest
   inaczej niż adresów mapy albo są błędy. Zaraz po nim krok `język witryny (LanguageTool)`
   sprawdza teksty z `frontend/dist/prerender` (`languagetool_witryny.py`, usługa
   `danaco-nexus-languagetool` na 127.0.0.1:8010): błędy przerywają, niedostępna usługa to
   ostrzeżenie na ekranie (`NEXUS_WYDANIE_LANGUAGETOOL=wymagany` zmienia je w przerwanie).
   `NEXUS_WYDANIE_PRERENDER=0` pomija oba kroki.
   Wynik kroku zapisuje plik `WYDANIE-JEZYK` wersji (`wynik=sprawdzony`, `niedostepny` albo
   `pominiety`). Przy wydaniu produkcyjnym `wypchnij.sh` odmawia wersji bez
   `WYDANIE-JEZYK: wynik=sprawdzony`, czyli zbudowanej przy niedostępnej usłudze, z
   `NEXUS_WYDANIE_PRERENDER=0`, z `--bez-bramki` albo sprzed zapisu wyniku; na przedsionek tylko
   ostrzega. Obejście na wyraźne polecenie właściciela: `NEXUS_WYPCHNIJ_BEZ_JEZYKA=1` (zapis w
   dzienniku promocji). Szczegóły: `deploy/wydania/README.md`, „Prerender i język witryny”.
2. **Publikacja materiału** (`backend/nexus/portal/prerender.py`): publikacja i zapis opublikowanej
   pozycji w panelu redaktora uruchamiają w tle prerender tego adresu, a
   `nexus-cli materialy-portalu … --opublikuj` odświeża całą mapę witryny. Wynik trafia do
   `<NEXUS_DATA_DIR>/prerender` (katalog wydania jest tylko do odczytu, a usługa ma zapis w danych);
   serwer czyta go przed `<static>/prerender`, ale tylko gdy powstał z powłoki bieżącego wydania
   (plik `.odcisk-powloki`) – pliki odwołują się do skryptów z odciskiem w nazwie. Wydanie niesie
   środowisko skryptu w `zrodla/frontend` (`dist-ssr` i pakiety z `pakiet-prerenderu.mjs`);
   Node bierze z `NEXUS_NODE`, `PATH` albo `/danaco-nexus/danaco-programs/kod/node`. Brak któregoś elementu albo
   błąd skryptu to ostrzeżenie w dzienniku (`<logi>/prerender.log`), nie błąd publikacji. Adres
   instancji, z której skrypt czyta dane: `NEXUS_PRERENDER_BAZA` (domyślnie `http://127.0.0.1:8930`;
   dla przedsionka `http://127.0.0.1:8950`); `--bez-prerenderu` pomija odświeżenie.

### Kolejność po wydaniu treści

1. budowa (`zbuduj.sh`: interfejs → prerender → język witryny),
2. wypchnięcie (`wypchnij.sh przedsionek`, po oględzinach `produkcja`),
3. wczytanie materiałów: `deploy/nexus-cli.sh materialy-portalu --katalog dokumentacja/portal/tresci-<rodzaj> --rodzaj <rodzaj> --opublikuj`
   (dla czterech rodzajów: `dokumentacja` z `tresci-startowe`, `blog`, `wiedza`, `strona` z `tresci-strony`);
   ostatnie wywołanie odświeża prerender całej mapy witryny, wcześniejsze można wykonać z `--bez-prerenderu`,
4. kontrola na produkcji: `python3 deploy/seo/surowy.py https://nexus.danaco-nexus.pl` – oczekiwane N/N.

Po każdym wydaniu z nową powłoką katalog danych przestaje obowiązywać, a do pierwszej publikacji
serwer podaje prerender z budowy (dane z instancji, która działała w chwili budowy).

### surowy.py – co widzi robot bez JavaScriptu

`surowy.py <baza>` bierze adresy z `<baza>/sitemap.xml` (liczby nie zakłada), pobiera każdy zwykłym
GET (bez JavaScriptu, ciasteczek i przekierowań) i sprawdza: kod 200, jeden `<h1>`, co najmniej
100 słów treści, co najmniej 10 odnośników, JSON-LD strony oraz dokładnie jeden `<title>`, adres
kanoniczny i węzeł `Organization`. Wypisuje tabelę i wynik `N/M`; kod wyjścia 0 – wszystkie
przechodzą, 1 – któryś nie, 2 – mapa witryny niedostępna. Przedsionek: `--basic-auth-plik
/etc/danaco/secrets/danaco-nexus-1.0/caddy/admin-przedsionek-basic-auth` (plik `login:hasło`, skrypt niczego z niego nie wypisuje).
Wysyła wyłącznie GET, więc może czytać produkcję. `render_kontrola.py` to osobna kontrola
z przeglądarką (JavaScript, robots) – `surowy.py` jej nie zastępuje.

### Service worker a prerender

Aplikacja instalowana (PWA) rejestruje service worker z powłoką `index.html` jako `navigateFallback`.
Worker nie przechwytuje nawigacji do adresów, które serwer podaje z prerenderu; dla nich pobiera dokument
z sieci, więc powracający gość dostaje stronę z treścią w HTML, a nie pustą powłokę. Robotów worker nie
dotyczy (nie mają go).

Wykaz jest w jednym miejscu, `frontend/src/pwa-trasy.ts` (`NAWIGACJA_POZA_POWLOKA`), i trafia do
`navigateFallbackDenylist` w `frontend/vite.config.ts` (`dist/sw.js`). Worker dopasowuje `pathname + search`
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
| `/^\/(?:\?(?!(?:.*&)?(?:widok\|source\|share\|tekst\|next)=).*)?$/` | strona produktu pod `/` (także z parametrami kampanii, np. `/?utm_source=…`), bez wejść do aplikacji |

Zostają w powłoce, czyli działają bez sieci: `/czat`, `/c/<uuid>`, `/m/<id>`, `/start`, `/wyprobuj`, `/zaloguj`,
`/?source=pwa` i pozostałe wejścia pod `/` z parametrem `source`, `share`, `tekst` albo `next`. Te same parametry
serwer traktuje jak powłokę zamiast prerenderu (`PARAMETRY_POWLOKI` w `backend/nexus/api/znaczniki.py`);
test `frontend/src/__tests__/pwa-trasy.test.ts` pilnuje zgodności obu list i trasowania `parseRoute`.
`/start` nie ma prerenderu (nie należy do mapy witryny), więc nie jest wykluczony.

`workbox.directoryIndex` ma wartość `null`: bez tego worker mapuje nawigację do „/” na wstępnie zapisany
`/index.html` jeszcze przed sprawdzeniem wykluczeń i strona produktu dostaje powłokę.

Powłoka we wstępnym buforze workera to surowy `index.html` (ok. 8 kB), nie strona produktu z prerenderu.
Serwer odpowiada na `/index.html` przekierowaniem 301 na `/` dla nawigacji i robotów (jeden adres w indeksie),
a żądaniu workera – z parametrem `__WB_REVISION__` albo z nagłówkiem `Sec-Fetch-Mode` innym niż `navigate` –
oddaje surowy plik z kodem 200 (`spa` w `backend/nexus/api/app.py`, test `backend/tests/test_znaczniki.py`).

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

`agregaty_dziennika.py` czyta dziennik Caddy w formacie JSON i zapisuje po jednym pliku na dzień
(UTC): statusy odpowiedzi, 404 według ścieżki, wizyty robotów (wyszukiwarki i asystenci AI,
z potwierdzeniem Googlebota i bingbota odwrotnym DNS przy `--dns`) oraz wejścia z wyszukiwarek
i asystentów AI według strony wejścia. **W wynikach nie ma adresów IP ani zapytań (`?…`).**

Instalacja (root; skrypt także po każdej jego zmianie). Usługa uruchamia kopię roota w
`/usr/local/sbin`, a nie plik z drzewa roboczego — czyta surowe dzienniki z adresami IP:

```bash
sudo install -m 755 -o root -g root deploy/seo/agregaty_dziennika.py /usr/local/sbin/danaco-nexus-seo-agregaty
```

```bash
sudo install -m 644 deploy/seo/danaco-nexus-seo-agregaty.service deploy/seo/danaco-nexus-seo-agregaty.timer /etc/systemd/system/
```

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl enable --now danaco-nexus-seo-agregaty.timer
```

Wyniki: `/var/lib/danaco-nexus-seo/dziennik/<RRRR-MM-DD>.json`. Przegląd tygodniowy: suma
`404_wg_sciezki` (adresy z mapy witryny nie mogą się tam powtarzać), `roboty.Googlebot.api`
(po poprawce robots.txt renderer ma pobierać `/api/portal/tresci`), `wejscia_z_wyszukiwarek_i_ai`.
Agregat z 28.09.2026 liczy 972 żądania „Googlebota” — w większości z kontroli renderowania,
która do 28.09.2026 przedstawiała się jak Googlebot; od tego dnia używa własnej nazwy.

Retencja surowego dziennika zależy od `roll_keep` w `/etc/caddy/Caddyfile` (decyzja właściciela;
rekomendacja: 14 dni surowych, agregaty bez limitu). Agregaty przeżywają obrót dziennika, bo
każdy dzień ma osobny plik.

## Kontrola renderowania jak robot (po każdej zmianie technicznej)

`render_kontrola.py` otwiera strony w Chromium bez okna tak, jak robi to renderer przestrzegający
`robots.txt`: żądania do zamkniętych ścieżek są przerywane, a wszystko poza GET/HEAD blokowane
(skrypt nie zakłada kont próbnych). Wypisuje meta robots, adres kanoniczny, H1, liczbę słów,
obecność kwot i odpowiedź FAQ o cenie. Do czasu Search Console to jedyny sposób, żeby sprawdzić,
czy artykuły nie renderują się jako „nie znaleziono” z „noindex”.

```bash
PLAYWRIGHT_BROWSERS_PATH=/danaco-nexus/danaco-programs/web/playwright TMPDIR=/tmp /danaco-nexus/danaco-programs/bin/python-przegladarka deploy/seo/render_kontrola.py https://nexus.danaco-nexus.pl
```

Stan 28.09.2026 przed poprawką: `/portal/blog/plany-nexusa` → H1 „Nie znaleziono treści”,
`noindex, follow`, 20 słów; `/portal/cennik` bez kwot; FAQ strony głównej „Ceny podamy przed
startem sprzedaży”.

## Google Search Console i Bing Webmaster Tools

1. **Search Console** (konto Google właściciela, nie konto techniczne): „Dodaj usługę” →
   **Domena** → `danaco-nexus.pl`. Google poda rekord `TXT` w postaci
   `google-site-verification=…`; dodaj go w strefie DNS domeny (obecne rekordy TXT: SPF
   i `1|www.danaco-nexus.pl` zostają bez zmian), odczekaj i kliknij „Zweryfikuj”.
2. **Mapa witryny**: Search Console → Mapy witryn → `https://nexus.danaco-nexus.pl/sitemap.xml`.
3. **Stan „przed”** (zanim zadziała nowe wydanie z poprawką robots.txt): eksport raportu
   „Strony” i „Skuteczność” (28 dni) do `/danaco-nexus/danaco-projects/danaco-nexus-1.0/audyt/03-seo/pomiar/przed/`.
4. **Test adresu na żywo** po wdrożeniu poprawek: `/portal/blog/plany-nexusa`, `/portal/cennik`,
   `/portal/wiedza/skany-na-dane` — w wyrenderowanym HTML ma być treść artykułu i kwoty,
   a w „Więcej informacji → Zasoby strony” brak zablokowanych `/api/portal/tresci`.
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
`nexus.danaco-nexus.pl`, błędne informacje (np. „open source”, „ceny przed startem sprzedaży”).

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
| `agregaty_dziennika.py` | dzienne agregaty dziennika dostępu Caddy dla pomiaru SEO, bez adresów IP | zespół (git) | tak |
| `danaco-nexus-seo-agregaty.service`, `.timer` | jednostki uruchamiające agregaty co godzinę | zespół (git) | tak |
| `gsc_konto_uslugi.py` | Google Search Console kontem usługi: token, weryfikacja, mapa, właściciel, stan | zespół (git) | tak |
| `indexnow.py` | zgłoszenie adresów z mapy witryny przez IndexNow (Bing, Yandex, Seznam) | zespół (git) | tak |
| `jezyk_witryny.py`, `jezyk_witryny_wyjatki.json` | bramka języka i typografii tekstów witryny oraz jej wyjątki | zespół (git) | tak |
| `languagetool_witryny.py`, `languagetool_wyjatki.json` | bramka LanguageTool dla tekstów witryny i jej wyjątki | zespół (git) | tak |
| `pakiet-prerenderu.mjs` | kopiuje do wydania pakiety potrzebne prerenderowi po publikacji materiału | zespół (git) | tak |
| `render_kontrola.py` | renderowanie strony jak robot przestrzegający `robots.txt` | zespół (git) | tak |
| `surowy.py` | kontrola surowego HTML witryny: co widzi robot bez JavaScriptu | zespół (git) | tak |
| `pomiar/` | wyniki kontroli renderowania (`RRRR-MM-DD-render-*.json`) | skrypt `render_kontrola.py` | tak |
| `przyklady/` | generator plików przykładowych witryny | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.
