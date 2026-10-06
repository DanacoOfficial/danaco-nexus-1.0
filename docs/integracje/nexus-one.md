# Integracja Nexusa z przeglądarką Nexus One

Stan: gałąź `nexus-one/e1-oidc` z torami E2 (`e2-api`, `e2-incognito-link`, `e2-infra`, `e2-zaleglosci`), 01.10.2026 (etapy E1, E2 i E6 po stronie API).
Kontrakt po stronie Nexus One:
`/danaco/nexus-one1/docs/architecture/integracja-nexus.md`. Dostawca logowania szczegółowo:
[`docs/architektura/NEXUS-ONE-OIDC.md`](../architektura/NEXUS-ONE-OIDC.md).

Przeglądarka Nexus One nie ma własnych kont, planów, chmury ani agenta: używa kont, planów i agenta Nexusa.
Logowanie to OIDC (Nexus jest dostawcą), a zasoby — asystent i chmura — przyjmują token dostępu w nagłówku
`Authorization: Bearer`.

## 1. Adresy

| Etap | Wystawca (`iss`) | Usługi Nexus One |
|---|---|---|
| produkcja | `https://danaco-nexus.pl` | `https://api.danaco-nexus.pl/nexus-one/sync/*` (Sync, 127.0.0.1:8960), `…/nexus-one/update/*` (127.0.0.1:8961) |
| przedsionek | `https://test.danaco-nexus.pl` (hasło Basic Auth poza wyjątkami z rozdz. 8) | `https://test.danaco-nexus.pl/nexus-one/sync/*` (127.0.0.1:8970), `…/nexus-one/update/*` (127.0.0.1:8971) |

Prefiks `/nexus-one/sync` albo `/nexus-one/update` jest zdejmowany przed przekazaniem: serwer Sync widzi
ścieżki od korzenia (np. `/v1/…`). Ścieżki `/wewnetrzne/*` serwera Sync nie są osiągalne z zewnątrz.
Drugi tor budowy Nexus One ma w przedsionku `/nexus-one2/konto/*` (127.0.0.1:8980), `/nexus-one2/sync/*` (8981)
i `/nexus-one2/update/*` (8982) z tymi samymi zasadami.

Chmura (WebDAV dla `/api/nexus-one/chmura/dostep`, etap E2): produkcja `https://cloud.danaco-nexus.pl`,
przedsionek — osobny Nextcloud pod `https://test.danaco-nexus.pl/chmura` (`NEXUS_CHMURA_PUBLIC_URL` etapu,
`deploy/chmura/README.md`). Adres WebDAV konta to `<NEXUS_CHMURA_PUBLIC_URL>/remote.php/dav/files/<login>/`;
w przedsionku ścieżki `/chmura/remote.php/*`, `/chmura/ocs/*` i `/chmura/status.php` nie wymagają hasła
przedsionka (uwierzytelnia Nextcloud hasłem aplikacji).

## 2. Logowanie (OIDC)

| Ścieżka | Metoda | Opis |
|---|---|---|
| `/.well-known/openid-configuration` | GET | odkrywanie |
| `/.well-known/jwks.json` | GET | klucze publiczne ES256 (`kid`); serwer Sync weryfikuje tokeny samym JWKS, bez introspekcji |
| `/oauth/authorize` | GET | kod autoryzacji z PKCE S256 |
| `/oauth/token` | POST (formularz) | `authorization_code` i `refresh_token` |
| `/oauth/userinfo` | GET, POST | oświadczenia konta (Bearer z zakresem `openid`) |
| `/oauth/revoke` | POST | RFC 7009, zawsze 200 |
| `/oauth/end-session` | GET, POST | wylogowanie |
| `/oauth/nexus-one/callback`, `/oauth/nexus-one/android` | GET | adresy powrotu klientów; strona „Zalogowano” |

Klienci publiczni (bez sekretu): `nexus-one-desktop` (`<wystawca>/oauth/nexus-one/callback`) i `nexus-one-android`
(`<wystawca>/oauth/nexus-one/android`). Adres powrotu musi się zgadzać dokładnie. Pusty `client_secret`
(w formularzu albo `Authorization: Basic <client_id>:`) jest tolerowany; niepusty daje `401 invalid_client`
w `/oauth/token` i `/oauth/revoke`.

### Zakresy

| Zakres | Znaczenie | Odbiorca (`aud`) |
|---|---|---|
| `openid`, `email`, `profile` | tożsamość i oświadczenia | — |
| `offline_access` | refresh token (30 dni przesuwnie, rotacja) | — |
| `nexus.assistant` | rozmowy i przebiegi agenta | `nexus-api` |
| `nexus.cloud` | chmura | `nexus-api` |
| `nexus.browser_policy` | zasady profilu (E2) | `nexus-api` |
| `nexus.calendar` | następne wydarzenia kalendarza (E6) | `nexus-api` |
| `nexus.sync` | serwer Sync | `nexus-one-sync` |

Wykaz zakresów jest wspólny dla obu klientów (`nexus-one-desktop`, `nexus-one-android`) i w całości jest
w `scopes_supported` odkrywania; klient prosi w `/oauth/authorize` o te, których używa.

Parametr `resource` (RFC 8707) zawęża token do jednego odbiorcy: `nexus-api` albo `nexus-one-sync`.

#### `aud` access tokenu

Bez `resource` odbiorcy wynikają z zakresów access tokenu — przyznanych przy wymianie kodu albo
zawężonych parametrem `scope` przy `grant_type=refresh_token`:

- `nexus.sync` → `nexus-one-sync`;
- `nexus.assistant`, `nexus.cloud`, `nexus.browser_policy`, `nexus.calendar` → `nexus-api`;
- zakresy obu grup → oba odbiorcy;
- żaden z powyższych (np. `scope=openid email`) → `nexus-api`.

Jeden odbiorca jest napisem, kilku — tablicą (JWT, RFC 7519 §4.1.3).

| `scope` przy odświeżeniu (bez `resource`) | `aud` | `scope` w odpowiedzi | `id_token` |
|---|---|---|---|
| `nexus.sync` | `"nexus-one-sync"` | `nexus.sync` | nie |
| `openid nexus.sync` | `"nexus-one-sync"` | `openid nexus.sync` | tak |
| `openid nexus.cloud` | `"nexus-api"` | `openid nexus.cloud` | tak |
| `openid email` | `"nexus-api"` | `openid email` | tak |
| `nexus.assistant nexus.sync` | `["nexus-api", "nexus-one-sync"]` | `nexus.assistant nexus.sync` | nie |
| (brak) | odbiorcy pełnego zakresu logowania | pełny przyznany zakres | gdy przyznano `openid` |

Zawężenie dotyczy wyłącznie wydanego access tokenu. Refresh token zachowuje zakres przyznany przy logowaniu,
więc następne odświeżenie bez `scope` daje znów pełny zakres. Zakres spoza przyznanych daje `invalid_scope`,
a `resource` bez pasującego zakresu — `invalid_target`. Oba błędy pojawiają się przed rotacją: odrzucone
żądanie nie zużywa refresh tokenu i klient może go użyć ponownie z poprawionym `scope` albo `resource`
(tak samo zły `resource` przy wymianie kodu nie zużywa kodu). Zużywa go dopiero udana rotacja; ponowne
użycie zużytego tokenu unieważnia rodzinę (`invalid_grant`, wylogowanie urządzenia).

### Oświadczenia (`id_token`, `userinfo`)

`sub` (stały identyfikator konta, UUID), `email` i `email_verified` (zakres `email`), `name` i `locale`
(zakres `profile`), `nexus_plan` (`osobisty`, `pro`, `zespol`, `bez_limitu` albo `null`), `nexus_active` (bool).

`id_token` z wymiany kodu przy `scope=openid email profile` zawiera: `iss`, `sub`, `aud` (= `client_id`), `azp`,
`exp`, `iat`, `auth_time`, `nonce`, `sid` oraz `email`, `email_verified`, `name`, `locale` (`pl`), `nexus_plan`
i `nexus_active`. `email` i `email_verified` pojawiają się tylko wtedy, gdy konto ma adres. Konto administratora
go nie ma, więc jego `id_token` nie ma tych dwóch pól. `id_token` z odświeżenia nie ma `nonce`.

`nexus_active=true` tylko dla pełnoprawnych użytkowników z aktywnym planem płatnym: `osobisty`, `pro`, `zespol`
(nazwa handlowa „Grupa”, także członek opłaconej grupy) i wewnętrznego `bez_limitu`; status subskrypcji
`aktywna` albo `zalegla` (okres łaski płatności). Konto próbne (300 kredytów), gość, okres próbny planu, plan
anulowany i brak planu dają `nexus_active=false` oraz `nexus_plan=null`. Próbne korzystanie jest dostępne tylko
w przeglądarce, na stronie Nexusa — nie w aplikacji Nexus One.

### Przykład przepływu PKCE (curl)

Aplikacja przechwytuje przekierowanie na `redirect_uri`; poniżej ten sam przebieg z wiersza poleceń na koncie
testowym (logowanie sesją portalu, potem `authorize` odsyła kod w nagłówku `Location`).

```bash
W=https://test.danaco-nexus.pl        # wystawca etapu
R="$W/oauth/nexus-one/callback"        # adres powrotu klienta nexus-one-desktop
V=$(openssl rand -base64 48 | tr '+/' '-_' | tr -d '=\n')                     # code_verifier
C=$(printf %s "$V" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')

# 1. Sesja Nexusa (w aplikacji robi to strona logowania otwarta w przeglądarce)
curl -s -c jar -X POST "$W/api/auth/login" -H 'X-Nexus-Request: 1' -H 'Content-Type: application/json' \
  -d '{"username":"klient@example.com","password":"…"}'

# 2. Kod autoryzacji: 302 na redirect_uri z code, state i iss
curl -s -b jar -i -G "$W/oauth/authorize" \
  --data-urlencode response_type=code --data-urlencode client_id=nexus-one-desktop \
  --data-urlencode redirect_uri="$R" --data-urlencode "scope=openid email profile offline_access nexus.assistant nexus.cloud nexus.browser_policy nexus.calendar nexus.sync" \
  --data-urlencode state=abc --data-urlencode nonce=xyz \
  --data-urlencode code_challenge="$C" --data-urlencode code_challenge_method=S256 \
  --data-urlencode device_id=instalacja-1 --data-urlencode device_name="Laptop Ani"
# Location: https://test.danaco-nexus.pl/oauth/nexus-one/callback?code=<KOD>&state=abc&iss=https%3A%2F%2Ftest.danaco-nexus.pl

# 3. Wymiana kodu (ważny 60 s, jednorazowy)
curl -s -X POST "$W/oauth/token" -d grant_type=authorization_code -d code=<KOD> \
  -d redirect_uri="$R" -d client_id=nexus-one-desktop -d code_verifier="$V"
# {"access_token":"eyJ…","token_type":"Bearer","expires_in":900,"scope":"…","id_token":"eyJ…","refresh_token":"…"}

# 4. Uprawnienia i asystent z tokenem
curl -s "$W/api/nexus-one/uprawnienia" -H "Authorization: Bearer $TOKEN"
curl -s -X POST "$W/api/conversations" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{}'

# 5. Odświeżenie (rotacja: stary refresh token przestaje działać), dla serwera Sync z resource
curl -s -X POST "$W/oauth/token" -d grant_type=refresh_token -d refresh_token="$REFRESH" \
  -d client_id=nexus-one-desktop -d resource=nexus-one-sync

# 6. Wylogowanie urządzenia
curl -s -X POST "$W/oauth/revoke" -d token="$REFRESH" -d client_id=nexus-one-desktop
```

Na przedsionku żądania spoza wyjątków z rozdz. 8 (np. krok 1) wymagają hasła Basic Auth (`curl -u`).

## 3. Punkty dla przeglądarki

Wszystkie przyjmują `Authorization: Bearer <access token>`; token nie potrzebuje nagłówka `X-Nexus-Request`.
Token otwiera wyłącznie punkty z tej tabeli — reszta API odpowiada 401 (nie przyjmuje tokenów aplikacji).
Sesje przeglądarkowe Nexusa (ciasteczko) działają w tych samych punktach bez zmian, poza `/api/nexus-one/*`,
które przyjmują wyłącznie token.

| Punkt | Zakres | Uwagi |
|---|---|---|
| `GET /api/nexus-one/uprawnienia` | dowolny zakres Nexus One (`nexus.*`) | działa też dla kont bez aktywnego planu |
| `GET/POST /api/conversations`, `GET/PATCH/DELETE /api/conversations/{id}`, `POST /api/conversations/{id}/messages` | `nexus.assistant` | rozmowy konta `sub` |
| `GET /api/runs/{id}`, `POST /api/runs/{id}/cancel`, `GET /api/runs/{id}/events` | `nexus.assistant` | stan, anulowanie, strumień SSE |
| `/api/cloud/*` (lista, pobieranie, wysyłanie, linki `udostepnienia`…) | `nexus.cloud` | te same punkty co sesja (pośrednictwo Nexusa) |
| `POST /api/nexus-one/chmura/dostep` | `nexus.cloud` | WebDAV własnego konta Nextcloud: login i hasło aplikacji urządzenia |
| `GET /api/nexus-one/zasady-profilu` | `nexus.browser_policy` | rodzaj profilu i zasady Chromium; **bez 402** |
| `GET /api/nexus-one/kalendarz/nastepne` | `nexus.calendar` | do 3 wydarzeń do końca dnia i liczba pozostałych |

### Uprawnienia

`GET /api/nexus-one/uprawnienia` → 200:

```json
{"plan": "pro", "aktywny": true, "asystent": true, "chmura": true, "kredyty": 420,
 "zakup_url": "https://danaco-nexus.pl/portal/cennik?z=nexus-one"}
```

`plan` to kod planu albo `null`; `asystent` i `chmura` są równe `aktywny` (aktywny plan płatny obejmuje obie
usługi); `kredyty` to saldo (dla członka grupy — puli założyciela) albo `null` bez aktywnego planu;
`zakup_url` leży na domenie wystawcy etapu. Przeglądarka odpytuje przy starcie i co 15 minut.

### Dostęp WebDAV urządzenia (E2)

`POST /api/nexus-one/chmura/dostep` (bez treści, zakres `nexus.cloud`) → 200, `Cache-Control: no-store`:

```json
{"webdav_url": "https://cloud.danaco-nexus.pl/remote.php/dav/files/nexus-0f3c…/",
 "login": "nexus-0f3c…", "haslo_aplikacji": "<72 znaki [A-Za-z0-9]>"}
```

- `login` to własne konto Nextcloud klienta (`nexus-<sub bez myślników>`), to samo, którym synchronizuje
  aplikacja Nextcloud. Konto bez własnego konta Nextcloud dostaje je przy pierwszym wywołaniu, gdy plan obejmuje
  synchronizację (Pro, Grupa, `bez_limitu`; pliki i kalendarze z dotychczasowej przestrzeni przechodzą do niego).
  Plan bez synchronizacji (Osobisty) i bez własnego konta → `402 wymagana_synchronizacja_chmury`. Konto, które
  ma już własne konto Nextcloud (np. po obniżeniu planu), dostaje hasło jak dotąd.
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

### Zasady profilu (E2)

`GET /api/nexus-one/zasady-profilu` (zakres `nexus.browser_policy`) → 200 w kształcie
`GET /v1/browser/profile-policy` z nexus-account (klucze angielskie, przeglądarka stosuje je bez tłumaczenia):

```json
{"kind": "personal", "organization": null, "policies": {}}
```

- `kind`: `personal` | `business` | `family`; `organization`: `{"id", "name"}` albo `null`; `policies`: zasady
  Chromium o nazwach 1:1 (`URLAllowlist`, `URLBlocklist`, `ExtensionInstallForcelist`,
  `IncognitoModeAvailability`, `ForceGoogleSafeSearch`…), stosowane jako zasady obowiązkowe profilu.
- Dziś każde konto ma profil zwykły z pustym słownikiem `policies` (puste listy ustawiłyby w przeglądarce zasady
  obowiązkowe). Organizacje i rodziny dochodzą w etapie E5 (`nexus/oidc/zasady.py`): organizacja ma
  pierwszeństwo przed rodziną, konto dziecka dostaje zasady rodzica.
- Punkt nie odpowiada 402: ograniczenia organizacji i rodziny nie mogą zależeć od płatności, a odpowiedź inna
  niż 200 zostawia w przeglądarce poprzednie zasady.

```bash
curl -s "$W/api/nexus-one/zasady-profilu" -H "Authorization: Bearer $TOKEN"
```

### Następne wydarzenia (E6)

`GET /api/nexus-one/kalendarz/nastepne` (zakres `nexus.calendar`, aktywny plan) → 200, `Cache-Control: no-store`:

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
- Dzień i czasy liczy strefa kalendarza konta — dziś jedna dla instalacji, `NEXUS_KALENDARZ_TIMEZONE`
  (domyślnie `Europe/Warsaw`). `poczatek` i `koniec` to ISO 8601 / RFC 3339 z sekundami i przesunięciem strefy.
  `miejsce` to pole `LOCATION` albo `null`.

```bash
curl -s "$W/api/nexus-one/kalendarz/nastepne" -H "Authorization: Bearer $TOKEN"
```

### Rozmowy z przeglądarki

- Rozmowa utworzona z tokenem ma `zrodlo: "nexus-one"` (w `Conversation.meta`, bez migracji); odpowiedzi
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
  (`GET /api/konto/eksport`), w module Pliki (`GET /api/pliki`, liczniki katalogów) ani w historii zakończonych
  zadań (`GET /api/agenci/zadania`, `finished`). Trwające zadanie widać w „Zadaniach w toku” (`GET /api/w-toku`)
  i w `active` modułu Agenci z tytułem `Rozmowa incognito` i polem `incognito: true` — zajmuje miejsce w limicie
  zadań naraz. Powiadomienie push o końcu zadania też nie ujawnia tytułu.
- Agent nie zapisuje z niej niczego do bazy wiedzy: `index_documents`, `knowledge_save` i `knowledge_notes`
  z `action=add` kończą się błędem narzędzia; wyszukiwanie i odczyt bazy wiedzy działają.
- Plik konta dołączony przez `file_ids` (np. z modułu Pliki) nie przechodzi do rozmowy incognito i zostaje
  po jej zakończeniu; plik wysłany z `conversation_id` rozmowy incognito (`POST /api/files`) i pliki wynikowe
  agenta należą do niej.
- Koniec: `DELETE /api/conversations/{id}` → `200 {"ok": true}` kasuje rozmowę, wiadomości, przebiegi,
  pliki z dysku i zapis sesji CLI agenta (trwające zadanie zatrzymuje, jak przy każdej rozmowie). Bez tego
  proces roboczy co 5 minut kasuje rozmowy incognito bez aktywności dłużej niż `incognito_bezczynnosc_min`
  (`NEXUS_INCOGNITO_BEZCZYNNOSC_MIN`, domyślnie 120). Aktywność to ostatnia wiadomość albo koniec ostatniego
  zadania; rozmowa z zadaniem w kolejce lub w toku nie jest kasowana. Po skasowaniu każdy punkt rozmowy
  odpowiada 404.
- W aplikacji Nexus (PWA) przełącznik „Incognito” jest w pustym widoku nowej rozmowy; włączenie od razu
  zakłada rozmowę incognito, a pasek „Incognito” z przyciskiem „Zakończ i usuń” oznacza tryb do końca rozmowy.

### Link udostępnienia z prawem edycji (chmura)

Punkty `/api/cloud/udostepnienia` (sesja albo Bearer `nexus.cloud`) tworzą publiczne linki Nextcloud.

| Żądanie | Treść | Skutek |
|---|---|---|
| `GET /api/cloud/udostepnienia?path=/Oferta.docx` | — | lista linków elementu |
| `POST /api/cloud/udostepnienia` | `{"path", "password"?, "expires"? (RRRR-MM-DD), "label"?, "allow_edit": false}` | link tylko do podglądu |
| `POST /api/cloud/udostepnienia` | `… "allow_edit": true` | plik: zapis nowej wersji przez link; folder: także wgrywanie i usuwanie |
| `PATCH /api/cloud/udostepnienia/{id}` | `{"allow_edit": true \| false}` (obok `password`, `expires`, `clear_expiration`, `label`) | przełącza prawo istniejącego linku |
| `DELETE /api/cloud/udostepnienia/{id}` | — | usuwa link |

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

Poprzednia zawartość trafia do historii wersji pliku (`GET /api/cloud/wersje?path=…`, przywracanie
`POST /api/cloud/wersje/przywroc`). Zapis przez link tylko do podglądu daje 403. Sprawdzone na Nextcloud 34
produkcji (127.0.0.1:8940 i `https://cloud.danaco-nexus.pl`): zapis 204, nowa wersja w historii, odmowa 403,
link z hasłem bez Basic Auth 401, edycja Markdown na stronie linku w przeglądarce zapisana z nową wersją.

## 4. Kody błędów

| Kod | Kiedy | Treść |
|---|---|---|
| 401 | brak tokenu, zły podpis, wygasły, token dla innego odbiorcy (np. `nexus-one-sync`), urządzenie cofnięte, konto zablokowane lub usunięte, punkt nie przyjmuje tokenów | `{"detail": "…"}`, nagłówek `WWW-Authenticate: Bearer error="invalid_token"` |
| 403 | token bez wymaganego zakresu | `{"detail": "Brak wymaganego zakresu."}`, `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"` |
| 402 | konto bez aktywnego planu płatnego (próbne, gość, okres próbny, anulowany, brak planu) | `{"kod": "wymagana_usluga_nexus", "zakup_url": "…", "komunikat": "…"}` |
| 402 | aktywny plan, saldo kredytów wyczerpane (`POST …/messages`) | `{"kod": "brak_kredytow", "zakup_url": "…", "komunikat": "…"}` |
| 402 | `chmura/dostep`: aktywny plan bez synchronizacji (Osobisty) i konto bez własnego konta Nextcloud | `{"kod": "wymagana_synchronizacja_chmury", "zakup_url": "…", "komunikat": "…"}` — przeglądarka pokazuje `komunikat` z odnośnikiem `zakup_url` (asystent tego konta działa) |
| 409 | `chmura/dostep`: właściciel instalacji (konto techniczne chmury nie dostaje haseł urządzeń) | `{"kod": "chmura_konto_techniczne", "komunikat": "…"}` |
| 502 | `chmura/dostep`: Nextcloud nie założył konta albo nie wydał hasła | `{"kod": "chmura_niedostepna", "komunikat": "…"}` — ponowić później |
| 502, 503 | `kalendarz/nastepne`: CalDAV nie odpowiedział (502) albo chmura nie jest skonfigurowana (503) | `{"kod": "kalendarz_niedostepny", "komunikat": "…"}` |
| 402 bez pola `kod` | limit planu: przestrzeń konta albo rozmiar pliku (chmura, wysyłanie) | `{"detail": "…"}` — klient obsługujący 402 sprawdza `kod` i przy jego braku pokazuje `detail` |
| 404 | cudza albo nieistniejąca rozmowa lub przebieg | `{"detail": "…"}` |
| 409 | limit zadań naraz planu albo trwająca sesja w tym samym projekcie (moduł Kod) | `{"detail": "…"}` |
| 422 | błędne dane (np. pusta wiadomość, za długi kontekst) | `{"detail": "…", "pola": […]}` |
| 503 | punkty `/oauth/*` i JWKS: dostawca bez klucza podpisu albo bez wystawcy | `{"error": "temporarily_unavailable", "error_description": "…"}` |
| 429 | `/oauth/token`: 30 nieudanych wymian (400/401) z jednego adresu IP w 15 minut | `{"error": "temporarily_unavailable", "error_description": "…"}`, nagłówek `Retry-After: 900` |

Kolejność sprawdzeń: token (401), zakres (403), aktywny plan (402), dopiero potem zasób (404 itd.). Sesje
przeglądarkowe i klucze urządzeń `nxd_…` nie dostają `402 wymagana_usluga_nexus`; ich odmowa braku kredytów to
dotychczasowy `402 {"detail": "…"}`. Bez tokenu OIDC nagłówek `Authorization` z kluczem `nxd_…` działa jak dotąd.

## 5. Strumień zdarzeń zadania (SSE)

`GET /api/runs/{run_id}/events` → `200 text/event-stream` (`Cache-Control: no-cache`, `X-Accel-Buffering: no`).
Wznowienie od zdarzenia: nagłówek `Last-Event-ID` albo parametr `?after=<id>`. Strumień zaczyna się od
`retry: 2000`, co ~15 s bez zdarzeń wysyła komentarz `: keepalive` i kończy się po zdarzeniu końcowym
(`run.completed`, `run.failed`, `run.cancelled`). Każda ramka ma `id:` (rosnący numer zdarzenia), `event:` i `data:`
z jednym obiektem JSON (UTF-8, bez zmiany znaków).

| Zdarzenie | Pola `data` |
|---|---|
| `run.started` | `{}` (w trybie innym niż czat: `{"mode": "code"}` itp.) |
| `text.delta` | `text` — kolejny fragment odpowiedzi; `parent_tool_use_id` (opcjonalnie) — fragment podagenta |
| `text.block` | `{}` albo `{"parent_tool_use_id"}` — granica bloku tekstu |
| `thinking.delta` | `text` — fragment rozumowania agenta |
| `tool.pending` | `name` — agent przygotowuje wywołanie narzędzia |
| `tool.started` | `tool_use_id`, `name`, `input` (skrócone parametry), `parent_tool_use_id`, `agent` (`description`, `subagent_type`, `background`) — dwa ostatnie opcjonalne |
| `tool.progress` | `tool_use_id`, `name`, `text` — postęp narzędzia |
| `tool.finished` | `tool_use_id`, `name`, `status` (`done`, `error`, `cancelled`), `summary`, `files` (lista opisów plików), `duration_ms`, `parent_tool_use_id` (opcjonalnie), `data` (opcjonalnie: `{"kod": "gosc", "plany": "/m/plan"}` przy kroku `browser_*` odrzuconym dla konta próbnego) |
| `notice` | `text` — komunikat dla użytkownika (np. wznowienie na streszczeniu rozmowy) |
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

Po usunięciu konta (portal, wygaśnięcie konta próbnego) Nexus woła serwer Sync:

```
POST http://127.0.0.1:8960/wewnetrzne/konta/<sub>/usun
X-Nexus-One-Sekret: <sekret współdzielony>
```

Usunięcie potwierdza wyłącznie odpowiedź 200, 202 albo 204. Serwer Sync jest idempotentny: konto bez danych
też daje 204. Odpowiedź 404 znaczy, że pod adresem nie ma punktu usuwania (inna usługa na porcie Sync), i tak jak
każda inna odpowiedź oraz błąd połączenia oznacza „ponów”. Błąd nie blokuje usunięcia konta w Nexusie: jest
logowany, a konto trafia do tabeli `nexus_one_usuniecia_sync`, z której cogodzinne sprzątanie procesu roboczego
ponawia wywołanie (odstępy 2, 4, 8… do 24 godzin, bez limitu prób; po 40 próbach wpis w dzienniku błędów).
Kontrola `doctor` „usuwanie danych Sync” jest czerwona, gdy wpis czeka dłużej niż 48 godzin, a „serwer Sync
Nexus One” ostrzega, gdy pod `NEXUS_SYNC_NEXUS_ONE_URL` punkt `/health/live` nie odpowiada `{"status": "ok"}`.

Konfiguracja etapu: `NEXUS_SYNC_NEXUS_ONE_URL` (domyślnie `http://127.0.0.1:8960`; przedsionek:
`http://127.0.0.1:8970`) i plik sekretu `NEXUS_SYNC_NEXUS_ONE_SEKRET_FILE` (domyślnie
`<etap>/konfiguracja/nexus-one-sync-sekret`). Bez pliku sekretu integracja jest wyłączona.

### Sekret współdzielony z serwerem Sync

Nexus i serwer Sync używają tych samych bajtów. Sekret zakłada i rotuje
`deploy/nexus-cli.sh [--przedsionek] sync-sekret zaloz|rotuj`; to polecenie przechodzi przez skrypt roota
`deploy/nexus-one/sekret-sync.sh [--przedsionek] zaloz|rotuj|kopiuj`, który:

1. sprawdza przed rotacją katalog docelowy i grupę (bez nich kończy się błędem i niczego nie rotuje),
2. woła CLI jako konto usługi (`danaco-nexus`; ono pisze tylko plik w `konfiguracja/` etapu),
3. zapisuje kopię dla jednostki Sync atomowo (plik tymczasowy w tym samym katalogu, `chown`, `chmod`, `mv`).

| Etap | Plik Nexusa (0600, konto usługi) | Kopia dla jednostki Sync (`root:nexus-one-sync`, 0640) |
|---|---|---|
| przedsionek | `przedsionek/konfiguracja/nexus-one-sync-sekret` | `/etc/danaco/nexus-one/sync-sekret-test` |
| produkcja | `produkcja/konfiguracja/nexus-one-sync-sekret` | `/etc/danaco/nexus-one/sync-sekret` |

Jednostka Sync czyta kopię przy starcie, więc po `rotuj` trzeba ją zrestartować; do restartu Sync zna stary sekret
i odrzuca wywołania Nexusa, a Nexus ponawia je (rozdz. 6). `kopiuj` nic nie
rotuje: odtwarza kopię z obecnego sekretu i jest idempotentne (aktualna kopia zostaje bez zmian). Plik źródłowy czyta
konto, do którego należy, a nie root; sekret musi mieć postać jednej linii znaków URL-safe (min. 32), inaczej
skrypt kończy się błędem. Rotacja bez zapisanej kopii kończy się niezerowym kodem i poleceniem naprawy
(`kopiuj`); wartość sekretu nie jest wypisywana. Ścieżkę pliku Nexusa podaje CLI (`sync-sekret pokaz`), więc
skrypt respektuje też `NEXUS_SYNC_NEXUS_ONE_SEKRET_FILE`.

## 7. Baza `nexus_one_sync`

W klastrze PostgreSQL Nexusa (port 5433, gniazdo `/danaco-projects/danaco-nexus-1.0/nexus/produkcja/dane/run`, tylko gniazdo
uniksowe): baza `nexus_one_sync` należąca do roli `nexus_one_sync` (LOGIN, bez uprawnień administracyjnych, hasło
scram-sha-256). Pozostałe role klastra nie mają do niej dostępu, a rola `nexus_one_sync` — do innych baz.
Dane połączenia dla zespołu Nexus One: `/etc/danaco/nexus-one/sync-db.env` (`root:root`, 0640;
`EnvironmentFile=` w jednostce systemd). Katalog gniazda ma prawa 0750 `danaco-nexus:danaco-nexus`, więc proces
Sync musi mieć grupę `danaco-nexus`. Skrypt: `deploy/postgres/rola-nexus-one-sync.sql`; wpis w
`deploy/postgres/pg_hba.conf.szablon` (`local nexus_one_sync nexus_one_sync scram-sha-256`).

Kopia zapasowa: klaster Nexusa nie ma dziś żadnej procedury kopii (decyzja właściciela o odłożeniu,
`docs/architektura/STAN-OBECNY.md`, pozycja 15), więc baza `nexus_one_sync` nie jest objęta kopią. Przyszła
procedura musi obejmować wszystkie bazy klastra (`pg_dumpall` albo pętla po `pg_database`). Przedsionek
(Sync 8970) potrzebuje osobnej bazy — nie została założona.

## 8. Caddy

Plik `repozytorium/platforma/caddy/danaco-nexus.caddy` — od 1.10.2026 zgodny co do bajtu z `/etc/caddy/witryny/danaco-nexus.caddy`
(procedura zmian: `repozytorium/platforma/caddy/README.md`):

- domena główna: `/.well-known/openid-configuration`, `/.well-known/jwks.json` i `/oauth/*` kierowane do API
  (127.0.0.1:8930), `/oauth/*` z `X-Robots-Tag: noindex`;
- przedsionek bez Basic Auth (Bearer i hasło dzielą nagłówek `Authorization`): `/.well-known/openid-configuration`,
  `/.well-known/jwks.json`, `/oauth/*`, `/api/nexus-one/*`, `/nexus-one/*` oraz żądania z `Authorization: Bearer …`
  do `/api/conversations`, `/api/runs/*` i `/api/cloud/*`, a także `/nexus-one2/*` i ścieżki chmury testowej
  z własnym uwierzytelnianiem Nextcloud (`/chmura/remote.php/*`, `/chmura/public.php/*`, `/chmura/ocs/*`,
  `/chmura/status.php`, `/chmura/login/v2/*`); reszta przedsionka zostaje za hasłem;
- `api.danaco-nexus.pl` i przedsionek: `/nexus-one/sync/*` → Sync, `/nexus-one/update/*` → serwer aktualizacji
  (prefiks zdejmowany; bez kompresji i buforowania, `request_body` 16 MB dla Sync; nagłówek `X-Nexus-One-Sekret`
  od klienta usuwany, `/wewnetrzne/*` → 404), przed przekierowaniem 301.

## 9. Wdrożenie i ograniczenia

Przed pierwszym logowaniem na etapie: `deploy/nexus-cli.sh [--przedsionek] oidc-klucze pokaz` (jednostka API nie
może pisać w katalogu konfiguracji; bez klucza `jwks.json` i `/oauth/token` odpowiadają 503). Usuwanie konta
woła Sync dopiero po `sync-sekret zaloz` (rozdz. 6), które zapisuje też kopię `/etc/danaco/nexus-one/sync-sekret`
(przedsionek: `sync-sekret-test`); przy wdrożeniu E1 na produkcję plik Nexusa i kopia powstają od razu.

- Zablokowanie konta i cofnięcie urządzenia w module Sprzęt działają w API Nexusa od razu (każde żądanie z
  tokenem sprawdza rodzinę i konto), w serwerze Sync po wygaśnięciu access tokenu (≤ 15 min).
- `POST /api/konto/sesje/zakoncz-pozostale` nie wylogowuje urządzeń Nexus One.
- `prompt=login` i `max_age` w `/oauth/authorize` są ignorowane.
- Tabela `oidc_hasla_chmury` (hasła aplikacji chmury urządzeń) powstaje sama przy starcie API i procesu
  roboczego (`create_schema`), bez kroku ręcznego. Wydawanie i usuwanie haseł idzie przez `occ` z
  `NEXUS_CHMURA_OCC`, tak jak zakładanie kont Nextcloud.
- Przedsionek ma własną chmurę testową (osobny Nextcloud, `https://test.danaco-nexus.pl/chmura`,
  `deploy/chmura/README.md`): konta `nexus-<id>` i hasła aplikacji z prób E2E powstają wyłącznie tam, nie
  w produkcyjnym Nextcloud. Bez skonfigurowanej chmury etapu (`NEXUS_CHMURA_URL=`) `chmura/dostep` odpowiada
  `502 chmura_niedostepna`, a `kalendarz/nastepne` — `503 kalendarz_niedostepny`.
- Rozmowa incognito porzucona bez `DELETE` znika po limicie bezczynności z dokładnością do 5 minut (krok
  procesu roboczego); do tego czasu jej identyfikator otwiera ją normalnie.
- Bearer nie otwiera `/api/files`, więc przeglądarka nie wysyła własnych plików do rozmowy incognito; pliki
  wynikowe agenta działają.
- Nie istnieje jeszcze `/.well-known/assetlinks.json` dla Androida.
