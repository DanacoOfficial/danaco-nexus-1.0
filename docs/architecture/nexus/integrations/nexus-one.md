<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/integrations/nexus-one.md -->
<!-- Responsibility:   Documents nexus-one.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Integracja Nexusa z przeglądarką Nexus One

Stan: 12.10.2026, według kodu `main` (API przeglądarki: logowanie, rozmowy, chmura, zasady profilu, kalendarz,
przenikanie aplikacji). Kontrakt po stronie Nexus One: `docs/architecture/integracja-nexus.md` w repozytorium `nexus-one`. Dostawcą
logowania jest Nexus Home — umowa kont: `repozytorium/umowy/konta/openapi.yaml`.

Przeglądarka Nexus One nie ma własnych kont, planów, chmury ani agenta: konta i plany są w Nexus Home,
a chmura i agent w Nexusie. Logowanie to OIDC u Nexus Home, a zasoby Nexusa — asystent i chmura — przyjmują
token dostępu Home w nagłówku `Authorization: Bearer`.

## 1. Adresy

| Etap | API Nexusa (zasób) | Usługi Nexus One |
|---|---|---|
| production | `https://danaco-nexus.pl` | `https://api.danaco-nexus.pl/nexus-one2/konto/*` (127.0.0.1:8990), `…/nexus-one2/sync/*` (Sync, 8991), `…/nexus-one2/update/*` (8992) |
| staging | `https://test.danaco-nexus.pl` (hasło Basic Auth poza wyjątkami z sekcji „Caddy”) | `https://test.danaco-nexus.pl/nexus-one2/konto/*` (127.0.0.1:8980), `…/nexus-one2/sync/*` (8981), `…/nexus-one2/update/*` (8982) |

Prefiks `/nexus-one2/konto`, `/nexus-one2/sync` albo `/nexus-one2/update` jest zdejmowany przed przekazaniem:
serwer widzi ścieżki od korzenia (na przykład `/v1/…`). Ścieżki `/internal/*` serwerów konta i Sync nie są osiągalne
z zewnątrz. Dawny pierwszy tor (`/nexus-one/…`, porty 8960/8961 i 8970/8971) jest wycofany: serwer Caddy odpowiada
na niego 404, a porty 8960–8979 zajmują wewnętrzne metryki procesów Nexusa.

Chmura (WebDAV dla `/api/nexus-one/cloud/access`): production `https://cloud.danaco-nexus.pl`,
staging — osobny Nextcloud pod `https://test.danaco-nexus.pl/chmura` (`DANACO_NEXUS_1_CLOUD_PUBLIC_URL` etapu,
`deploy/chmura/README.md`). Adres WebDAV konta to `<DANACO_NEXUS_1_CLOUD_PUBLIC_URL>/remote.php/dav/files/<login>/`;
w stagingu ścieżki `/chmura/remote.php/*`, `/chmura/ocs/*` i `/chmura/status.php` nie wymagają hasła
stagingu (uwierzytelnia Nextcloud hasłem aplikacji).

## 2. Logowanie (OIDC)

Odkrywanie, `/oauth/authorize`, `/oauth/token`, `/oauth/revoke`, `/oauth/end-session`, zakresy, klienci
(`nexus-one-desktop`, `nexus-one-android`) i oświadczenia (`nexus_plan`, `nexus_active`, `nexus_apps`,
`nexus_grupa`) opisuje umowa kont Nexus Home. Wystawcą (`iss`) jest adres Home etapu (`DANACO_NEXUS_1_HOME_URL`,
albo `DANACO_NEXUS_1_HOME_ISSUER`, gdy różni się od adresu publicznego).

Nexus jako zasób (`services/nexus-api/nexus/home/asset.py`) przyjmuje token dostępu typu `at+jwt` z odbiorcą
`nexus-api` (punkty Sync — także `nexus-one-sync`): podpis ES256 sprawdza JWKS Home (pamiętany godzinę,
pobierany ponownie przy nieznanym `kid`), potem wystawcę, odbiorcę, ważność i zakres. Decyzję o koncie
i urządzeniu (`GET /api/access/me` w Home) Nexus pamięta na rodzinę tokenu (`sid`) przez 60 sekund, więc
wylogowane urządzenie i zablokowane konto tracą dostęp najpóźniej po minucie. Konto Home właściciela
instalacji (`DANACO_NEXUS_1_ADMIN_SUB`) pracuje w przestrzeni administratora Nexusa.

## 3. Punkty dla przeglądarki

Wszystkie przyjmują `Authorization: Bearer <access token>`; token nie potrzebuje nagłówka `X-Nexus-Request`.
Token otwiera wyłącznie punkty z tej tabeli — reszta API odpowiada 401 (nie przyjmuje tokenów aplikacji).
Sesje przeglądarkowe Nexusa (ciasteczko) działają w tych samych punktach bez zmian, poza `/api/nexus-one/*`,
które przyjmują wyłącznie token.

| Punkt | Zakres | Uwagi |
|---|---|---|
| `GET /api/nexus-one/permissions` | dowolny zakres Nexus One (`nexus.*`) | działa też dla kont bez aktywnego planu |
| `GET/POST /api/conversations`, `GET/PATCH/DELETE /api/conversations/{id}`, `POST /api/conversations/{id}/messages` | `nexus.assistant` | rozmowy konta `sub` |
| `GET /api/runs/{id}`, `POST /api/runs/{id}/cancel`, `GET /api/runs/{id}/events` | `nexus.assistant` | stan, anulowanie, strumień SSE |
| `/api/cloud/*` (lista, pobieranie, wysyłanie, linki `udostepnienia`…) | `nexus.cloud` | te same punkty co sesja (pośrednictwo Nexusa) |
| `POST /api/nexus-one/cloud/access` | `nexus.cloud` | WebDAV własnego konta Nextcloud: login i hasło aplikacji urządzenia |
| `GET /api/nexus-one/rules-profile` | `nexus.browser_policy` | rodzaj profilu i zasady Chromium; **bez 402** |
| `GET /api/nexus-one/directory-rules` | brak (punkt publiczny) | zasady Chromium, które ustawia organizacja |
| `GET /api/nexus-one/calendar/next` | `nexus.calendar` | do 3 wydarzeń do końca dnia i liczba pozostałych |
| `POST /api/nexus-one/calendar/events` | `nexus.calendar`, aktywny plan | tworzy wydarzenie w domyślnym kalendarzu konta (akcja „Dodaj do kalendarza”) |

### Uprawnienia

`GET /api/nexus-one/permissions` prowadzi do 200:

```json
{"plan": "professional", "aktywny": true, "asystent": true, "chmura": true, "kredyty": 420,
 "zakup_url": "https://danaco-nexus.pl/account?z=nexus-one"}
```

`plan` to kod planu albo `null`; `asystent` i `chmura` są równe `aktywny` (aktywny plan płatny obejmuje obie
usługi); `kredyty` to saldo (dla członka grupy — puli założyciela) albo `null` bez aktywnego planu;
`zakup_url` to panel konta w Nexus Home etapu (`{home}/konto`; plany wybiera się w Home, nie w portalu Nexusa);
parametr `z` wskazuje aplikację klienta tokenu: `nexus-one` dla klientów `nexus-one-*`, `nexus-mail` dla
klientów `nexus-mail-*`. Przeglądarka odpytuje przy starcie i co 15 minut.

### Dostęp WebDAV urządzenia

`POST /api/nexus-one/cloud/access` (bez treści, zakres `nexus.cloud`) prowadzi do 200, `Cache-Control: no-store`:

```json
{"webdav_url": "https://cloud.danaco-nexus.pl/remote.php/dav/files/nexus-0f3c…/",
 "login": "nexus-0f3c…", "haslo_aplikacji": "<72 znaki [A-Za-z0-9]>"}
```

- `login` to własne konto Nextcloud klienta (`nexus-<sub bez myślników>`), to samo, którym synchronizuje
  aplikacja Nextcloud. Konto bez własnego konta Nextcloud dostaje je przy pierwszym wywołaniu, gdy plan obejmuje
  synchronizację (limit `synchronizacja` z katalogu planów Home: dziś Professional i Ultra AI, a także
  `bez_limitu`; pliki i kalendarze z dotychczasowej przestrzeni przechodzą do niego).
  Plan bez synchronizacji (na przykład Premium) i bez własnego konta prowadzi do `402 wymagana_synchronizacja_chmury`; `komunikat`
  powstaje z nazwy planu konta („Plan Premium nie obejmuje synchronizacji…”), a bez odpowiedzi Home jest
  tekstem ogólnym („…wymaga planu z synchronizacją”). Konto, które
  ma już własne konto Nextcloud (na przykład po obniżeniu planu), dostaje hasło jak dotąd.
- `webdav_url` kończy się `/` i wskazuje korzeń plików konta (Basic Auth `login`:`haslo_aplikacji`); ścieżki
  `/remote.php/*` chmury nie przechodzą przez logowanie jednokrotne Nexusa.
- Hasło jest hasłem aplikacji Nextcloud (`occ user:auth-tokens:add`) o nazwie
  `Nexus One – <nazwa urządzenia> (<znacznik>)`, wydanym dla urządzenia tokenu (rodzina z `sid`). Nexus nie
  przechowuje hasła — tylko identyfikator tokenu w Nextcloud i jego nazwę (tabela `oidc_hasla_chmury`).
- Każde wywołanie wydaje **nowe** hasło i unieważnia poprzednie hasła tego urządzenia (innych urządzeń konta nie
  dotyka). Przeglądarka trzyma hasło w magazynie haseł systemu i prosi o nowe tylko po `401` z WebDAV, nie przy
  każdym starcie (wydanie to 2–3 wywołania `occ`, ok. 1–2 s).
- Hasło żyje tak długo jak urządzenie na liście urządzeń konta (moduł Sprzęt). Usunięcie w Nextcloud:

| Zdarzenie | Kiedy hasło przestaje działać |
|---|---|
| cofnięcie urządzenia w module Sprzęt, `/oauth/revoke`, `/oauth/end-session` | od razu |
| zmiana hasła konta (aplikacja, portal, odzyskiwanie hasła) | od razu (wszystkie urządzenia konta) |
| usunięcie konta | od razu, przed usunięciem konta Nextcloud |
| ponowne wywołanie `chmura/dostep` z tego urządzenia | od razu (poprzednie hasło) |
| ponowne logowanie tej samej instalacji (`device_id`), wykryte ponowne użycie refresh tokenu albo kodu, wygaśnięcie logowania (30 dni bez odświeżenia), blokada konta | w cogodzinnym sprzątaniu procesu roboczego |

  Nieudane usunięcie (Nextcloud niedostępny) zostaje w tabeli i jest ponawiane co godzinę.

```bash
curl -s -X POST "$W/api/nexus-one/chmura/dostep" -H "Authorization: Bearer $TOKEN"
curl -s -u "$LOGIN:$HASLO_APLIKACJI" -X PROPFIND -H 'Depth: 1' "$WEBDAV_URL"     # 207 Multi-Status
```

### Zasady profilu

`GET /api/nexus-one/rules-profile` (zakres `nexus.browser_policy`) prowadzi do 200 w kształcie
`GET /v1/browser/profile-policy` z nexus-account (klucze angielskie, przeglądarka stosuje je bez tłumaczenia):

```json
{"kind": "personal", "organization": null, "policies": {}}
```

- `kind`: `personal` | `business` | `family`; `organization`: `{"id", "name"}` albo `null`; `policies`: zasady
  Chromium o nazwach 1:1 (`URLAllowlist`, `URLBlocklist`, `ExtensionInstallForcelist`,
  `IncognitoModeAvailability`, `ForceGoogleSafeSearch`…), stosowane jako zasady obowiązkowe profilu.
- Konto bez organizacji i bez nadzoru ma profil zwykły z pustym słownikiem `policies` (puste listy ustawiłyby
  w przeglądarce zasady obowiązkowe; zasada bez wartości po prostu nie występuje w odpowiedzi).
- Konto w organizacji dostaje `kind: "business"`, `organization: {id, name}` i zasady ustawione przez
  administratora organizacji (tylko nazwy z katalogu poniżej). Organizacja ma pierwszeństwo przed rodziną.
- Konto dziecka w rodzinie dostaje `kind: "family"` i zasady złożone z ustawień rodzica: tryb blokady
  (`URLBlocklist` ze wskazanych stron) albo tryb listy dozwolonych (`URLBlocklist: ["*"]` z `URLAllowlist`
  wskazanych stron w postaci punycode oraz stron Nexus One `chrome://nexus-newtab`, `chrome://nexus-settings`
  i `chrome://nexus-welcome`; wpis „example.com” obejmuje też subdomeny), `ForceGoogleSafeSearch` i
  `ForceYouTubeRestrict: 2` przy włączonym bezpiecznym wyszukiwaniu, `IncognitoModeAvailability: 1` przy włączonej
  blokadzie trybu incognito oraz zawsze `DeveloperToolsAvailability: 2`.
- Godziny dostępu dziecka (ADR-0060 Nexus One): gdy rodzic ustawił okna, odpowiedź dla
  `kind: "family"` ma dodatkowe pole `access_windows` — lista `{"days": [1..7], "from": "HH:MM", "to": "HH:MM"}`
  (dni ISO: 1 poniedziałek … 7 niedziela, godziny w czasie lokalnym przeglądarki, `to` do `24:00`, najwyżej 28 okien).
  To osobne pole odpowiedzi, a nie zasada Chromium; poza oknem przeglądarka kończy nawigację stroną blokady. Brak
  pola oznacza brak limitu.
- Punkt nie odpowiada 402: ograniczenia organizacji i rodziny nie mogą zależeć od płatności, a odpowiedź inna
  niż 200 zostawia w przeglądarce poprzednie zasady.
- Konto, w którym nikt nie ustawił zasad, ale które należy do organizacji bez zasad albo jest dzieckiem bez
  blokad, jest „zarządzane” (rodzaj inny niż `personal`), więc przeglądarka pokazuje „Zarządzany przez…”.

```bash
curl -s "$W/api/nexus-one/zasady-profilu" -H "Authorization: Bearer $TOKEN"
```

### Katalog zasad organizacji

`GET /api/nexus-one/directory-rules` (bez uwierzytelniania, `Cache-Control: public, max-age=3600`) prowadzi do 200:

```json
{"wersja": 1, "zasady": [{"nazwa": "IncognitoModeAvailability", "typ": "integer", "grupa": "Prywatność",
  "etykieta": "Tryb incognito", "opis": "…", "opcje": [{"wartosc": 0, "etykieta": "Dostępny"}]}]}
```

`typ`: `boolean` | `integer` (wartość z `opcje`) | `string` (adres `https://`) | `list` (do 1000 pozycji). To lista
zasad, które administrator organizacji może ustawić (`nexus/nexus_one/catalog_rules.py`; wyłącznie zasady
Chromium działające w profilu). Z niej korzysta panel organizacji w Nexus Home i generator szablonów ADMX, plist
i JSON dla administratorów IT w repozytorium Nexus One.

### Rodziny i organizacje

Konta prowadzi Nexus Home; Nexus trzyma przynależność konta (`sub`) do rodziny albo organizacji i ustawienia
(tabele `rodziny*`, `organizacje*`, `nadzor_zdarzenia` zakłada rewizja Alembic `0004`, krok wdrożenia
`nexus-cli schemat --migruj`). Zarządza nimi użytkownik w panelu konta Nexus Home, który woła Nexusa
punktami wewnętrznymi `/api/internal/accounts/{sub}/…` z sekretem `X-Nexus-Home-Sekret` (plik
`DANACO_NEXUS_1_HOME_SECRET_INTERNAL_FILE`, domyślnie `home-sekret-wewnetrzny` w katalogu konfiguracji etapu, ten sam
co po stronie Home). Publiczny serwer Caddy zwraca 404 na `/api/internal`. Opis punktów i błędów:
`repozytorium/umowy/rodzina-firma/openapi.yaml`.

- Rodzic zakłada rodzinę i zaprasza kodem (10 znaków, 15 minut, w bazie tylko skrót SHA-256): dziecko wpisuje
  kod w swoim panelu konta, drugi rodzic też. Dziecko nie opuszcza rodziny ani nie zmienia ustawień — robi to
  rodzic. Ostatni rodzic nie odchodzi, dopóki w rodzinie są dzieci.
- Administrator zakłada organizację i zaprasza kodem (7 dni). Członek widzi zasady, które go dotyczą, ale
  ich nie zmienia. Ostatni administrator nie odchodzi, dopóki w organizacji są inni członkowie.
- Dziecko pod nadzorem nie zakłada organizacji ani do niej nie dołącza, a członek organizacji nie zostaje
  dzieckiem (organizacja ma pierwszeństwo, więc byłaby ucieczką spod nadzoru).
- Usunięcie konta w Home (`usun_dane_konta`) usuwa członkostwa; po odejściu ostatniego rodzica rodzina i nadzór nad
  dziećmi znikają, a organizacja bez członków znika razem z zasadami.
- Godziny dostępu dziecka: panel rodziny jest w Nexus Home, więc Nexus ich nie edytuje — przechowuje je
  (`rodziny_zasady_dzieci.godziny_dostepu`, rewizja `0010`) i podaje w `access_windows`. Kontrakt dla panelu Home:
  `PUT /api/internal/accounts/{sub}/family/children/{dziecko}/rules` przyjmuje dodatkowe pole `godziny_dostepu`
  w tej samej postaci co `access_windows` (`[{"days": [1, 3, 5], "from": "15:00", "to": "18:30"}]`). Brak pola
  zostawia godziny bez zmian; `null` albo `[]` zdejmuje limit; błędne okno daje 422 z polem `godziny_dostepu`
  w `pola` (dni 1–7 bez powtórzeń, `HH:MM`, `from` < `to`, `to` ≤ `24:00`, najwyżej 28 okien — te same reguły co parser
  przeglądarki). Odpowiedź `GET …/rodzina` zwraca `godziny_dostepu` (lista albo `null`) w `ustawienia_dzieci`
  (widok rodzica) i w `ustawienia` (widok dziecka).

### Następne wydarzenia

`GET /api/nexus-one/calendar/next` (zakres `nexus.calendar`, aktywny plan) prowadzi do 200, `Cache-Control: no-store`:

```json
{"wydarzenia": [
   {"tytul": "Przegląd", "poczatek": "2026-10-01T11:00:00+02:00", "koniec": "2026-10-01T12:00:00+02:00",
    "miejsce": "Sala 2"},
   {"tytul": "Obiad", "poczatek": "2026-10-01T14:00:00+02:00", "koniec": "2026-10-01T15:00:00+02:00",
    "miejsce": null}],
 "pozostale_dzis": 2}
```

- Źródło: kalendarze konta w CalDAV chmury Nexusa (moduł Kalendarz, `nexus/calendar.py`) z rozwiniętymi
  seriami — te same, które konto widzi w Nexusie i w aplikacjach CalDAV.
- Lista: wydarzenia trwające (`koniec` po teraz) i nadchodzące do końca dnia, posortowane po początku,
  najwyżej 3. `pozostale_dzis` to wydarzenia dnia ponad zwrócone na liście (razem dziś:
  `len(wydarzenia) + pozostale_dzis`). Wydarzenia całodniowe nie mają godziny — nie ma ich ani na liście,
  ani w liczniku.
- Dzień i czasy liczy strefa kalendarza konta — dziś jedna dla instalacji, `DANACO_NEXUS_1_CALENDAR_TIMEZONE`
  (domyślnie `Europe/Warsaw`). `poczatek` i `koniec` to ISO 8601 / RFC 3339 z sekundami i przesunięciem strefy.
  `miejsce` to pole `LOCATION` albo `null`.

```bash
curl -s "$W/api/nexus-one/kalendarz/nastepne" -H "Authorization: Bearer $TOKEN"
```

### Nowe wydarzenie

`POST /api/nexus-one/calendar/events` (zakres `nexus.calendar`, aktywny plan) tworzy wydarzenie bez
opuszczania przeglądarki; to alternatywa dla odnośnika z formularzem (niżej). Zakres `nexus.calendar` obejmuje
odtąd odczyt (`kalendarz/nastepne`) **i** dodanie wydarzenia — umowa kont Nexus Home i tekst zgody dla
`nexus.calendar` wymagają uzupełnienia o zapis (zmiana po stronie Home, poza tym repozytorium).

```json
{"tytul": "Artykuł do przeczytania", "poczatek": "2026-10-05T10:00:00+02:00",
 "koniec": "2026-10-05T10:30:00+02:00", "miejsce": "", "opis": "https://example.com/a"}
```

- `tytul` 1–300 znaków, `poczatek` wymagany (ISO 8601: z godziną albo sama data = wydarzenie całodniowe),
  `koniec` opcjonalny (bez niego wydarzenie trwa godzinę, całodniowe — dzień), `miejsce` do 500 i `opis` do 10 000
  znaków. Początek i koniec muszą być tego samego rodzaju (oba z godziną i strefą, albo oba datami), a koniec nie
  może być wcześniejszy niż początek — inaczej `422 {"detail", "pola": ["koniec"]}`.
- Odpowiedź `201`, `Cache-Control: no-store`: `{"id", "tytul", "poczatek", "koniec", "miejsce"}`.
- Kolejność sprawdzeń jak w pozostałych punktach: token (401), zakres (403), plan (402), dopiero potem treść (422).
- Błędy kalendarza: `503 kalendarz_niedostepny` (chmura nieskonfigurowana), `502 kalendarz_niedostepny` (CalDAV nie odpowiedział).

```bash
curl -s -X POST "$W/api/nexus-one/kalendarz/wydarzenia" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"tytul": "Spotkanie", "poczatek": "2026-10-05T10:00:00+02:00"}'
```

### Przenikanie aplikacji: odnośniki między Nexusem a Nexus One

Lista akcji i podział zadań są w repozytorium Nexus One (`docs/integration/przenikanie-aplikacji.md`).
Po stronie Nexusa wykonane są wszystkie trzy zadania z tego dokumentu: formularz z adresu, „Otwórz w
Nexus One” i `POST /api/nexus-one/calendar/events`:

- **Formularz z adresu.** `https://app.danaco-nexus.pl/m/kalendarz?nowe=1&tytul=<tytuł>&opis=<opis>` otwiera
  w Kalendarzu formularz nowego wydarzenia z wypełnionym tytułem i opisem (adres strony). Parametry pochodzą z cudzej strony,
  więc trafiają tylko do pól formularza: tytuł jest przycinany do 200 znaków, opis do 2000, znaki sterujące i
  znaczniki kierunku tekstu są usuwane, a wydarzenie powstaje dopiero po „Dodaj”. Po otwarciu formularza parametry
  znikają z adresu. Gdy konto nie ma kalendarza do zapisu, użytkownik dostaje komunikat zamiast formularza.
- **„Otwórz w Nexus One”.** Przy odnośnikach http(s) w odpowiedziach asystenta, w podglądzie plików Markdown
  (na przykład strony zapisane przez Nexus One w `/Nexus One/Strony/`) i w panelu źródła badań pojawia się odnośnik
  `nexus://nexus-newtab/?open=<adres zakodowany>`. Widać go tylko, gdy `GET /api/devices/nexus-one` (sesja
  przeglądarkowa, nie token) odpowiada `{"polaczony": true}`: konto ma aktywne hasło WebDAV urządzenia Nexus One
  albo rozmowę z przeglądarki (`zrodlo: "nexus-one"`). Odnośnik działa na komputerze, na którym zarejestrowano
  protokół `nexus://` (Linux: `build/linux/nexus-one.desktop`; Windows: do sprawdzenia, patrz dokument Nexus One).
  Adresy inne niż http(s) nie dostają odnośnika.

### Rozmowy z przeglądarki

- Rozmowa utworzona z tokenem ma `zrodlo` zależne od klienta tokenu: `"nexus-one"` dla klientów `nexus-one-*`,
  `"nexus-mail"` dla klientów `nexus-mail-*` (w `Conversation.meta`, bez migracji; klient w `meta.klient`).
  Wskaźnik „przeglądarka połączona” (`GET /api/devices/nexus-one`) liczy tylko rozmowy `nexus-one`; odpowiedzi
  `GET /api/conversations` i `GET /api/conversations/{id}` niosą pole `zrodlo` (pusty napis: rozmowa z aplikacji
  Nexusa). Rozmowy z przeglądarki są widoczne w Nexusie razem z pozostałymi (poza rozmowami incognito).
- `POST /api/conversations/{id}/messages` przyjmuje opcjonalny kontekst strony:

```json
{"text": "Streść tę stronę",
 "kontekst_strony": {"adres": "https://example.com/a", "tytul": "Artykuł", "tekst": "Treść strony…"}}
```

  `adres` do 2000 znaków, `tytul` do 300, `tekst` do 60 000. Kontekst trafia do agenta jako blok oznaczony jako
  dane strony (nie polecenia); w historii rozmowy widać tylko wpisany tekst, a adres i tytuł zostają w metadanych
  wiadomości. Odpowiedź: `202 {"run_id": "…"}`; gdy w rozmowie trwa zadanie, wiadomość jest dopiskiem
  (`{"run_id", "dopisek": <id>}`) albo dołącza do zadania w kolejce (`{"run_id", "dolaczona": true}`).
- Otwarty strumień SSE nie wygasa razem z tokenem: token sprawdza się przy nawiązaniu połączenia. Wznowienie
  (`Last-Event-ID`) wymaga ważnego tokenu; cofnięcie urządzenia zrywa dostęp od następnego żądania.

### Rozmowy incognito

Dla całego pakietu (aplikacja Nexus, Nexus One, sesja i Bearer `nexus.assistant`):

```
POST /api/conversations
{"incognito": true, "title": "…"}          # title opcjonalny
→ 201 {"id", "title", "updated_at", "active": false, "zrodlo", "incognito": true,
       "incognito_bezczynnosc_min": 120}
```

- Rozmowa działa jak każda inna: `POST …/messages` (z `kontekst_strony` i `file_ids`), `GET /api/runs/{id}`,
  SSE, anulowanie, pliki w rozmowie. `GET /api/conversations/{id}` zwraca `incognito: true` i
  `incognito_bezczynnosc_min`; zwykła rozmowa ma `incognito: false` i nie ma drugiego pola.
- Nie pojawia się w `GET /api/conversations` (wyszukiwanie w aplikacjach filtruje tę listę), w eksporcie konta
  (`GET /api/account/export`), w module Pliki (`GET /api/storage`, liczniki katalogów) ani w historii zakończonych
  zadań (`GET /api/agents/tasks`, `finished`). Trwające zadanie widać w „Zadaniach w toku” (`GET /api/w-progress`)
  i w `active` modułu Agenci z tytułem `Rozmowa incognito` i polem `incognito: true` — zajmuje miejsce w limicie
  zadań naraz. Powiadomienie push o końcu zadania też nie ujawnia tytułu.
- Agent nie zapisuje z niej niczego do bazy wiedzy: `index_documents`, `knowledge_save` i `knowledge_notes`
  z `action=add` kończą się błędem narzędzia; wyszukiwanie i odczyt bazy wiedzy działają.
- Plik konta dołączony przez `file_ids` (na przykład z modułu Pliki) nie przechodzi do rozmowy incognito i zostaje
  po jej zakończeniu; plik wysłany z `conversation_id` rozmowy incognito (`POST /api/files`) i pliki wynikowe
  agenta należą do niej.
- Koniec: `DELETE /api/conversations/{id}` prowadzi do `200 {"ok": true}` kasuje rozmowę, wiadomości, przebiegi,
  pliki z dysku i zapis sesji CLI agenta (trwające zadanie zatrzymuje, jak przy każdej rozmowie). Bez tego
  proces roboczy co 5 minut kasuje rozmowy incognito bez aktywności dłużej niż `incognito_bezczynnosc_min`
  (`DANACO_NEXUS_1_INCOGNITO_IDLE_MIN`, domyślnie 120). Aktywność to ostatnia wiadomość albo koniec ostatniego
  zadania; rozmowa z zadaniem w kolejce lub w toku nie jest kasowana. Po skasowaniu każdy punkt rozmowy
  odpowiada 404.
- W aplikacji Nexus (PWA) przełącznik „Incognito” jest w pustym widoku nowej rozmowy; włączenie od razu
  zakłada rozmowę incognito, a pasek „Incognito” z przyciskiem „Zakończ i usuń” oznacza tryb do końca rozmowy.

### Link udostępnienia z prawem edycji (chmura)

Punkty `/api/cloud/shares` (sesja albo Bearer `nexus.cloud`) tworzą publiczne linki Nextcloud.

| Żądanie | Treść | Skutek |
|---|---|---|
| `GET /api/cloud/shares?path=/Oferta.docx` | — | lista linków elementu |
| `POST /api/cloud/shares` | `{"path", "password"?, "expires"? (RRRR-MM-DD), "label"?, "allow_edit": false}` | link tylko do podglądu |
| `POST /api/cloud/shares` | `… "allow_edit": true` | plik: zapis nowej wersji przez link; folder: także wgrywanie i usuwanie |
| `PATCH /api/cloud/shares/{id}` | `{"allow_edit": true \| false}` (obok `password`, `expires`, `clear_expiration`, `label`) | przełącza prawo istniejącego linku |
| `DELETE /api/cloud/shares/{id}` | — | usuwa link |

`allow_upload` to dawna nazwa `allow_edit` i działa tak samo. Odpowiedź linku:

```json
{"id": "7", "url": "https://cloud.danaco-nexus.pl/s/<token>", "token": "<token>", "path": "/Oferta.docx",
 "expires": null, "has_password": false, "permissions": 19, "edycja": true, "rodzaj": "plik",
 "webdav_url": "https://cloud.danaco-nexus.pl/public.php/dav/files/<token>", "label": ""}
```

Nexus wysyła do Nextcloud uprawnienia 1 (podgląd), 3 (plik z edycją: odczyt i zmiana) albo 15 (folder z
edycją); Nextcloud 34 dokłada bit 16, stąd `permissions` 17, 19 i 31. Klient sprawdza `edycja`, nie bity.
`webdav_url` jest pusty dla linku tylko do podglądu.

Osoba bez konta zapisuje nową wersję pliku:

- w przeglądarce, na stronie linku (`url`) — pliki tekstowe i Markdown otwierają się w edytorze Text
  Nextcloud, „Zapisz dokument” zapisuje plik i dokłada wersję; edytora dokumentów biurowych na serwerze nie ma;
- dowolny typ pliku — `PUT` na `webdav_url` bez logowania (programy obsługujące WebDAV). Link z hasłem
  wymaga Basic Auth: nazwa użytkownika `anonymous` albo token, hasło linku (bez niego 401):

```bash
curl -X PUT -H 'X-Requested-With: XMLHttpRequest' --data-binary @Oferta.docx \
  "https://cloud.danaco-nexus.pl/public.php/dav/files/<token>"     # 204
```

Poprzednia zawartość trafia do historii wersji pliku (`GET /api/cloud/versions?path=…`, przywracanie
`POST /api/cloud/versions/restore`). Zapis przez link tylko do podglądu daje 403. Sprawdzone na Nextcloud 34
production (127.0.0.1:8940 i `https://cloud.danaco-nexus.pl`): zapis 204, nowa wersja w historii, odmowa 403,
link z hasłem bez Basic Auth 401, edycja Markdown na stronie linku w przeglądarce zapisana z nową wersją.

### Jeden asystent na użytkownika

Nexus One, Nexus Mail (usługa asystenta woła API Nexusa tokenem Home, zakres `nexus.assistant`; rozmowy Nexus Mail
zapisują się do wiedzy i pamięci konta; Nexus nie wymusza incognito dla żadnego źródła, tryb wybiera klient polem
`incognito`) i aplikacja Nexus rozmawiają z tym samym
asystentem konta. Przestrzeń wyznacza `sub` tokenu (albo konto sesji) przez jedną funkcję `konta.przestrzen`, więc
rozmowy, pliki, wiedza i katalog sesji CLI (pamięć rozmów) są wspólne dla wszystkich klientów tej osoby. Klient przekazuje
tylko źródło rozmowy (`zrodlo`, na przykład przeglądarka albo poczta), które służy do rozróżnienia w historii, a nie do
rozdzielania pamięci. Inny użytkownik nie widzi cudzych rozmów (404). Osobnej pamięci modelu per klient nie ma i nie wolno
jej dodawać; trwała pamięć asystenta, gdyby powstała, będzie per konto. Test: `services/nexus-api/tests/test_common_space_assistant.py`.

Zgłoszenie (umowa asystenta): umowa `/v1/assistant/*` powinna wprost stwierdzać wspólną pamięć i kontekst per `sub`
konta Home dla wszystkich klientów (Nexus, Nexus One, Nexus Mail), rozróżnienie źródła rozmowy polem `zrodlo` oraz
izolację między użytkownikami.

## 4. Kody błędów

| Kod | Kiedy | Treść |
|---|---|---|
| 401 | brak tokenu, zły podpis, wygasły, token dla innego odbiorcy (na przykład `nexus-one-sync`), urządzenie cofnięte, konto zablokowane lub usunięte, punkt nie przyjmuje tokenów | `{"detail": "…"}`, nagłówek `WWW-Authenticate: Bearer error="invalid_token"` |
| 403 | token bez wymaganego zakresu | `{"detail": "Brak wymaganego zakresu."}`, `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"` |
| 402 | konto bez aktywnego planu płatnego (próbne, gość, okres próbny, anulowany, brak planu) | `{"kod": "wymagana_usluga_nexus", "zakup_url": "…", "komunikat": "…"}` |
| 402 | aktywny plan, saldo kredytów wyczerpane (`POST …/messages`) | `{"kod": "brak_kredytow", "zakup_url": "…", "komunikat": "…"}` |
| 402 | `chmura/dostep`: aktywny plan bez synchronizacji (na przykład Premium) i konto bez własnego konta Nextcloud | `{"kod": "wymagana_synchronizacja_chmury", "zakup_url": "…", "komunikat": "…"}` — przeglądarka pokazuje `komunikat` z odnośnikiem `zakup_url` (asystent tego konta działa) |
| 409 | `chmura/dostep`: właściciel instalacji (konto techniczne chmury nie dostaje haseł urządzeń) | `{"kod": "chmura_konto_techniczne", "komunikat": "…"}` |
| 502 | `chmura/dostep`: Nextcloud nie założył konta albo nie wydał hasła | `{"kod": "chmura_niedostepna", "komunikat": "…"}` — ponowić później |
| 502, 503 | `kalendarz/nastepne`: CalDAV nie odpowiedział (502) albo chmura nie jest skonfigurowana (503) | `{"kod": "kalendarz_niedostepny", "komunikat": "…"}` |
| 402 bez pola `kod` | limit planu: przestrzeń konta albo rozmiar pliku (chmura, wysyłanie) | `{"detail": "…"}` — klient obsługujący 402 sprawdza `kod` i przy jego braku pokazuje `detail` |
| 404 | cudza albo nieistniejąca rozmowa lub przebieg | `{"detail": "…"}` |
| 409 | limit zadań naraz planu albo trwająca sesja w tym samym projekcie (moduł Kod) | `{"detail": "…"}` |
| 422 | błędne dane (na przykład pusta wiadomość, za długi kontekst) | `{"detail": "…", "pola": […]}` |
| 503 | punkty `/oauth/*` i JWKS: dostawca bez klucza podpisu albo bez wystawcy | `{"error": "temporarily_unavailable", "error_description": "…"}` |
| 429 | `/oauth/token`: 30 nieudanych wymian (400/401) z jednego adresu IP w 15 minut | `{"error": "temporarily_unavailable", "error_description": "…"}`, nagłówek `Retry-After: 900` |

Kolejność sprawdzeń: token (401), zakres (403), aktywny plan (402), dopiero potem zasób (404 i tak dalej). Sesje
przeglądarkowe i klucze urządzeń `nxd_…` nie dostają `402 wymagana_usluga_nexus`; ich odmowa braku kredytów to
dotychczasowy `402 {"detail": "…"}`. Bez tokenu OIDC nagłówek `Authorization` z kluczem `nxd_…` działa jak dotąd.

## 5. Strumień zdarzeń zadania (SSE)

`GET /api/runs/{run_id}/events` prowadzi do `200 text/event-stream` (`Cache-Control: no-cache`, `X-Accel-Buffering: no`).
Wznowienie od zdarzenia: nagłówek `Last-Event-ID` albo parametr `?after=<id>`. Strumień zaczyna się od
`retry: 2000`, co ~15 s bez zdarzeń wysyła komentarz `: keepalive` i kończy się po zdarzeniu końcowym
(`run.completed`, `run.failed`, `run.cancelled`). Każda ramka ma `id:` (rosnący numer zdarzenia), `event:` i `data:`
z jednym obiektem JSON (UTF-8, bez zmiany znaków).

| Zdarzenie | Pola `data` |
|---|---|
| `run.started` | `{}` (w trybie innym niż czat: `{"mode": "code"}` i tym podobne) |
| `text.delta` | `text` — kolejny fragment odpowiedzi; `parent_tool_use_id` (opcjonalnie) — fragment podagenta |
| `text.block` | `{}` albo `{"parent_tool_use_id"}` — granica bloku tekstu |
| `thinking.delta` | `text` — fragment rozumowania agenta |
| `tool.pending` | `name` — agent przygotowuje wywołanie narzędzia |
| `tool.started` | `tool_use_id`, `name`, `input` (skrócone parametry), `parent_tool_use_id`, `agent` (`description`, `subagent_type`, `background`) — dwa ostatnie opcjonalne |
| `tool.progress` | `tool_use_id`, `name`, `text` — postęp narzędzia |
| `tool.finished` | `tool_use_id`, `name`, `status` (`done`, `error`, `cancelled`), `summary`, `files` (lista opisów plików), `duration_ms`, `parent_tool_use_id` (opcjonalnie), `data` (opcjonalnie: `{"kod": "gosc", "plany": "/m/plan"}` przy kroku `browser_*` odrzuconym dla konta próbnego) |
| `notice` | `text` — komunikat dla użytkownika (na przykład wznowienie na streszczeniu rozmowy) |
| `dopisek` | `id`, `text`, `files`, `stan` — wiadomość dopisana w trakcie pracy |
| `dopisek.odebrany` | `id` — agent odebrał dopisek |
| `run.completed`, `run.failed`, `run.cancelled` | `error` (pusty napis po sukcesie), `usage` (liczniki zużycia; klient traktuje je jako nieprzezroczyste), `saldo` (saldo kredytów po rozliczeniu, gdy naliczono) |

Przykład (rozmowa z jednym narzędziem):

```
retry: 2000

id: 4101
event: run.started
data: {}

id: 4102
event: tool.pending
data: {"name": "web_search"}

id: 4103
event: tool.started
data: {"tool_use_id": "toolu_01", "name": "web_search", "input": {"query": "cennik planów"}}

id: 4104
event: tool.finished
data: {"tool_use_id": "toolu_01", "name": "web_search", "status": "done", "summary": "3 wyniki wyszukiwania", "files": [], "duration_ms": 812}

id: 4105
event: text.block
data: {}

id: 4106
event: text.delta
data: {"text": "Plan osobisty kosztuje"}

id: 4107
event: text.delta
data: {"text": " 49 zł miesięcznie."}

: keepalive

id: 4108
event: run.completed
data: {"error": "", "usage": {"input_tokens": 1520, "output_tokens": 61}, "saldo": 419}
```

Gotowa odpowiedź rozmowy (`GET /api/conversations/{id}`) składa się z tur: `{"type": "user" | "assistant", …}`;
tura agenta ma `items` (`text`, `thinking`, `tool`) i `status` przebiegu. Pozycja `tool` niesie `tool_use_id`, `name`, `status`,
`summary`, `duration_ms`, `files` i — jak w zdarzeniu `tool.finished` — opcjonalne `data` (odmowa kroku `browser_*` dla konta próbnego,
dzięki temu czat po odświeżeniu znów pokazuje przycisk „Zobacz plany”). `GET /api/runs/{id}` zwraca
`{"id", "status", "error", "usage", "conversation_id", "pozycja", "oczekiwanie_s"}`, a `POST /api/runs/{id}/cancel`
— `{"status": "…"}`.

## 6. Usunięcie konta a serwer Sync

Konta prowadzi Nexus Home i to Home po usunięciu konta prosi serwer Sync o skasowanie jego danych
(kolejka usunięć Home, sekret współdzielony Home i Sync). Nexus nie woła serwera Sync: usuwa wyłącznie
własne dane konta — po zdarzeniu Home o usuniętym koncie (`usun_dane_konta`), przy uzgodnieniu kont z Home (konto, którego Home już nie zna) albo poleceniem
`nexus-cli usun-dane-konta <sub>`. Dawna tabela kolejki Nexusa `nexus_one_usuniecia_sync` znika razem
z tabelami kont (`nexus-cli tabele-kont --usun`).

## 7. Baza `nexus_one_sync`

W klastrze PostgreSQL Nexusa (port 5433, gniazdo `$DANACO_NEXUS_1_PROJECT_DIR/environments/production/nexus/data/run`, tylko gniazdo
uniksowe): baza `nexus_one_sync` należąca do roli `nexus_one_sync` (LOGIN, bez uprawnień administracyjnych, hasło
scram-sha-256). Pozostałe role klastra nie mają do niej dostępu, a rola `nexus_one_sync` — do innych baz.
Dane połączenia dla zespołu Nexus One: `$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/sync-db.env` (`root:root`, 0640;
`EnvironmentFile=` w jednostce systemd). Katalog gniazda ma prawa 0750 `<konto>:<grupa>`, więc proces
Sync musi mieć grupę usług. Skrypt: `deploy/postgres/rola-nexus-one-sync.sql`; wpis w
`deploy/postgres/pg_hba.conf.szablon` (`local nexus_one_sync nexus_one_sync scram-sha-256`).

Kopie zapasowe są poza zakresem planu Nexusa (decyzja właściciela z 11.10.2026); baza `nexus_one_sync` jest
bazą klastra Nexusa i podlega tym samym zasadom. Staging (Sync 8970) potrzebuje osobnej bazy — nie została założona.

## 8. Caddy

Konfiguracja serwera Caddy jest podzielona na pliki `repozytorium/platforma/caddy/*.caddy` (jeden na grupę domen: `00-nexus-wspolne`,
`danaco-nexus-aplikacja`, `-chmura`, `-home`, `-produkty`, `-witryna`, `poczta`; procedura zmian:
`repozytorium/platforma/caddy/README.md`). Poniższy opis wymaga potwierdzenia po wdrożeniu platformy:

- domena główna: `/.well-known/openid-configuration`, `/.well-known/jwks.json` i `/oauth/*` kierowane do API
  (127.0.0.1:8930), `/oauth/*` z `X-Robots-Tag: noindex`;
- staging bez Basic Auth (Bearer i hasło dzielą nagłówek `Authorization`): `/.well-known/openid-configuration`,
  `/.well-known/jwks.json`, `/oauth/*`, `/api/nexus-one/*` oraz żądania z `Authorization: Bearer …`
  do `/api/conversations`, `/api/runs/*` i `/api/cloud/*`, a także `/nexus-one2/*` i ścieżki chmury testowej
  z własnym uwierzytelnianiem Nextcloud (`/chmura/remote.php/*`, `/chmura/public.php/*`, `/chmura/ocs/*`,
  `/chmura/status.php`, `/chmura/login/v2/*`); reszta stagingu zostaje za hasłem;
- `api.danaco-nexus.pl` i staging: `/nexus-one2/konto/*` prowadzi do fasada konta, `/nexus-one2/sync/*` prowadzi do Sync,
  `/nexus-one2/update/*` prowadzi do serwer aktualizacji (prefiks zdejmowany; bez buforowania, `request_body` 16 MB dla
  Sync; nagłówek `X-Nexus-One-Sekret` od klienta usuwany, `/internal/*` prowadzi do 404); `/nexus-one/*` prowadzi do 404.

## 9. Wdrożenie i ograniczenia

Przed pierwszym logowaniem na etapie: `DANACO_NEXUS_1_HOME_URL` w konfiguracji etapu, klucz aplikacji Nexus
w Home zapisany poleceniem `deploy/nexus-cli.sh [--przedsionek] home-klucz zapisz` (plik 0600, wartość
z wejścia) i `DANACO_NEXUS_1_ADMIN_SUB` — konto Home właściciela instalacji. Bez klucza Nexus nie rozlicza pracy
ani nie zakłada kont próbnych.

- Zablokowanie konta i cofnięcie urządzenia w module Sprzęt działają w API Nexusa od razu (każde żądanie z
  tokenem sprawdza rodzinę i konto), w serwerze Sync po wygaśnięciu access tokenu (≤ 15 min).
- `POST /api/account/sessions/end-others` nie wylogowuje urządzeń Nexus One.
- Odbiorca wylogowania jednokrotnego z Home (back-channel logout, umowa kont `contracts/accounts/openapi.yaml`, webhook
  `wylogowanieZaplecza`): `POST /api/auth/home/logout-backend`, pole formularza `logout_token`, bez sesji i bez
  nagłówka `X-Nexus-Request`. Nexus sprawdza podpis (JWKS Home, ES256), `typ=logout+jwt`, `iss`, `aud` (klient
  `nexus-web`), zdarzenie wylogowania, obecność `exp` i brak `nonce`, odrzuca token z `iat` starszym niż dwie godziny (okno zgodne z
  ponowieniami Home) albo z przyszłości (zapas zegara 5 minut), przyjmuje każde `jti` tylko raz (Valkey, doba) i odpowiada 200;
  odrzucony token dostaje 400 (Home nie ponawia). Przy `sid` kończy tę sesję (sesje przeglądarki, których `id_token`
  niesie ten `sid`, pamiętaną decyzję o rodzinie tokenu i hasła aplikacji chmury jej urządzenia), przy samym `sub` —
  wszystkie sesje i pamiętane decyzje konta oraz hasła chmury jego urządzeń. Adres trzeba zarejestrować w wykazie
  klientów Home (`backchannel_logout_uri` klienta `nexus-web`) i otworzyć w konfiguracji serwera Caddy dla wywołań Home; do czasu, gdy Home
  zacznie wysyłać zdarzenia, unieważnienie działa jak dotąd (sprawdzenie sesji co 5 minut, decyzja o tokenie 60 s).
- Tabelę `oidc_hasla_chmury` (hasła aplikacji chmury urządzeń) zakłada rewizja Alembic `0001` (`nexus-cli schemat --migruj`,
  krok wdrożenia); procesy usług schematu nie zmieniają. Wydawanie i usuwanie haseł idzie przez `occ` z
  `DANACO_NEXUS_1_CLOUD_OCC`, tak jak zakładanie kont Nextcloud.
- Staging ma własną chmurę testową (osobny Nextcloud, `https://test.danaco-nexus.pl/chmura`,
  `deploy/chmura/README.md`): konta `nexus-<id>` i hasła aplikacji z prób E2E powstają wyłącznie tam, nie
  w produkcyjnym Nextcloud. Bez skonfigurowanej chmury etapu (`DANACO_NEXUS_1_CLOUD_URL=`) `chmura/dostep` odpowiada
  `502 chmura_niedostepna`, a `kalendarz/nastepne` — `503 kalendarz_niedostepny`.
- Rozmowa incognito porzucona bez `DELETE` znika po limicie bezczynności z dokładnością do 5 minut (krok
  procesu roboczego); do tego czasu jej identyfikator otwiera ją normalnie.
- Bearer nie otwiera `/api/files`, więc przeglądarka nie wysyła własnych plików do rozmowy incognito; pliki
  wynikowe agenta działają.
- `GET /.well-known/assetlinks.json` (bez logowania, `Cache-Control: public, max-age=3600`) podaje powiązania
  aplikacji Android z domeną w formacie Digital Asset Links. Odcisk `pl.danaco.nexus` pochodzi z
  `apps/nexus-android/scripts/fingerprint-certificate.txt`; pozostałe pakiety, w tym `pl.danaco.nexusone`, z pliku
  `assetlinks.json` w katalogu konfiguracji etapu (`DANACO_NEXUS_1_ASSETLINKS_FILE` zmienia ścieżkę):
  `{"pl.danaco.nexusone": ["AA:BB:…"]}`, odcisk SHA-256 certyfikatu podpisu z dwukropkami albo bez, a przy rotacji
  klucza lista kilku odcisków. Plik uzupełnia właściciel po dostarczeniu klucza Nexus One; bez wpisu pakiet nie
  jest wymieniony, a błędny plik daje 404 (i wpis w dzienniku), nie częściową listę. Plik odpowiada na `app.danaco-nexus.pl`
  (Caddy przekazuje całą domenę do API). Powrót logowania Nexus One (`/oauth/nexus-one/android`) leży na domenie
  głównej `danaco-nexus.pl`, więc Android sprawdza plik właśnie tam: serwer Caddy musi kierować
  `/.well-known/assetlinks.json` domeny głównej do API Nexusa (127.0.0.1:8930), tak jak
  `/.well-known/openid-configuration` — zadanie dla platformy; inne domeny aplikacji wymagają tej samej trasy.
  Wpis `pl.danaco.nexusone` dopisuje krok sesji z rootem po wygenerowaniu klucza wydania APK (odcisk klucza wydania i
  certyfikatu Play App Signing): `sudo -u <konto-usług> apps/nexus-android/scripts/append-assetlinks.sh pl.danaco.nexusone <odcisk>
  [<odcisk>…]`. Odcisk klucza wydania daje `keytool -list -v -keystore <magazyn>.jks -alias <alias>` (wiersz `SHA256`),
  odcisk Play App Signing — Google Play Console, sekcja podpisywania aplikacji. Skrypt waliduje 64 cyfry szesnastkowe,
  zachowuje wpisane wcześniej odciski i zapisuje plik atomowo; wartości nie są wymyślane ani zapisane w repozytorium.
  Nexus łączy wpis z odciskiem `pl.danaco.nexus` w jednej odpowiedzi, a przy rotacji klucza lista ma kilka odcisków.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
