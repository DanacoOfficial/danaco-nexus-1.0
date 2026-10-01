# Dostawca OIDC dla Nexus One (etap E1, rdzeń)

Stan: gałąź `nexus-one/e1-oidc`, 01.10.2026. Kontrakt po stronie Nexus One:
`/danaco/nexus-one1/docs/architecture/integracja-nexus.md` (rozdz. 2), decyzja ADR-0042 tamtego repozytorium.

## Punkty

| Ścieżka | Metoda | Opis |
|---|---|---|
| `/.well-known/openid-configuration` | GET | odkrywanie; `issuer` = `NEXUS_OIDC_WYSTAWCA` albo `NEXUS_PUBLIC_URL` |
| `/.well-known/jwks.json` | GET | klucze publiczne ES256 z `kid` (aktywny i poprzedni przez dobę po rotacji) |
| `/oauth/authorize` | GET | `response_type=code`, PKCE S256, `state`, `nonce` obowiązkowe; opcjonalnie `device_id`, `device_name`, `prompt=none` |
| `/oauth/token` | POST (formularz) | `authorization_code` i `refresh_token`; opcjonalnie `resource` (RFC 8707) i `scope` (zawężenie) |
| `/oauth/userinfo` | GET, POST | Bearer z zakresem `openid` |
| `/oauth/revoke` | POST | RFC 7009; refresh albo access token, unieważnia rodzinę |
| `/oauth/end-session` | GET, POST | `id_token_hint`, `post_logout_redirect_uri`, `state` |
| `/oauth/nexus-one/callback`, `/oauth/nexus-one/android` | GET | strony „Zalogowano” (zapas, gdy aplikacja nie przechwyci nawigacji) |

Klienci publiczni: `nexus-one-desktop` → `<wystawca>/oauth/nexus-one/callback`, `nexus-one-android` →
`<wystawca>/oauth/nexus-one/android`; adres musi się zgadzać dokładnie. Bez sesji Nexusa authorize
przekierowuje na `/zaloguj?next=…` i po zalogowaniu wraca; klienci pierwszej strony nie mają ekranu zgody.

## Tokeny

- Access token: JWT ES256, `typ: at+jwt`, 15 min; `sub` (UUID konta), `client_id`, `scope`, `sid` (rodzina), `jti`.
- `aud`: `nexus-api` (zakresy `nexus.assistant`, `nexus.cloud`, `nexus.browser_policy`) i `nexus-one-sync`
  (`nexus.sync`). Bez `resource` token ma wszystkich odbiorców wynikających z zakresów; z `resource` —
  jednego, a `scope` zawężony do jego zakresów. Zakresy to te z access tokenu, także po zawężeniu
  parametrem `scope` przy odświeżeniu: `scope=nexus.sync` daje `aud` `nexus-one-sync`, a
  `scope=openid nexus.cloud` daje `nexus-api`. Bez zakresu zasobowego (np. `openid email`) — `nexus-api`
  (`nexus.oidc.klienci.odbiorcy`). Jeden odbiorca jest napisem, kilku — tablicą.
- Zawężenie `scope` (RFC 6749 §6) zmienia tylko wydany access token. Rodzina zachowuje przyznany zakres.
  Zakres spoza przyznanych daje `invalid_scope`, `resource` bez pasującego zakresu — `invalid_target`.
  Obie kontrole biegną na zakresie rodziny odczytanym bez zużycia tokenu, przed rotacją: odrzucone
  odświeżenie nie zużywa refresh tokenu (tak samo zły `resource` przy wymianie kodu nie zużywa kodu).
- Klienci są publiczni: pusty `client_secret` (formularz albo `Authorization: Basic`) jest tolerowany,
  niepusty daje `401 invalid_client` w `/oauth/token` i `/oauth/revoke`.
- ID token: ES256, 15 min, `aud` = `client_id`, `azp`, `nonce` (tylko z wymiany kodu), `auth_time`, `sid`
  i oświadczenia konta. Przy `scope=openid email profile` są to `email`, `email_verified`, `name`, `locale`,
  `nexus_plan` i `nexus_active`. `email` i `email_verified` występują, gdy konto ma adres (administrator go nie ma).
- Refresh token: tylko z `offline_access`; 30 dni przesuwne, rotacja przy każdym użyciu, ponowne użycie
  zużytego tokenu unieważnia całą rodzinę. Kod autoryzacji: 60 s, jednorazowy; ponowne użycie unieważnia
  rodzinę wydaną z tego kodu.
- Oświadczenia: `sub`, `email`, `email_verified` (zakres `email`), `name`, `locale` (zakres `profile`),
  `nexus_plan`, `nexus_active` (zawsze). `nexus_active=true` wyłącznie przy opłaconym planie `osobisty`, `pro`,
  `zespol` albo `bez_limitu` (status `aktywna` lub `zalegla`, także członek opłaconej grupy); okres próbny,
  konto próbne (gość) i brak planu — `false` i `nexus_plan=null`.

## Urządzenia i cofanie

Każda wymiana kodu zakłada urządzenie (albo wznawia je po `device_id`, kończąc poprzednie logowanie) i rodzinę
tokenów. Urządzenia są na liście `GET /api/urzadzenia` jako `kind: "nexus-one"`; `DELETE /api/urzadzenia/{id}`
unieważnia rodzinę od razu. Serwer Sync (tylko JWKS) przestaje przyjmować token po wygaśnięciu access
tokenu (≤ 15 min); API Nexusa (`nexus.oidc.tokeny.wymagaj_tokenu`) sprawdza rodzinę i aktywność konta przy
każdym żądaniu. Zmiana hasła (także administratora) i usunięcie konta kończą wszystkie rodziny konta.
`/oauth/token` po 30 nieudanych wymianach z jednego adresu IP w 15 minut odpowiada 429 (`Retry-After: 900`).
Dziennik dostępu API maskuje `code`, `id_token_hint` i tokeny w adresach.

## Klucze

Pliki `<kid>.pem` (PKCS#8, 0600) w `NEXUS_OIDC_KLUCZE_DIR`, domyślnie `<etap>/konfiguracja/oidc-klucze` (0700).
Usługa API ma katalog konfiguracji tylko do odczytu (`ProtectSystem=strict`), więc pierwszy klucz etapu
zakłada przed pierwszym logowaniem `deploy/nexus-cli.sh oidc-klucze pokaz` (przedsionek: z `--przedsionek`);
bez klucza `jwks.json` i `/oauth/token` odpowiadają 503. Rotacja: `oidc-klucze rotuj`; usunięcie kluczy po
retencji: `sprzataj`. W środowisku bez ograniczeń (testy, rozwój) pierwszy klucz zakłada pierwsze użycie.

## Zasoby

`Depends(wymagaj_tokenu("nexus.assistant"))` zwraca `TokenDostepu` (`owner_id`, `zakresy`, `rodzina_id`).
Rozmowy, przebiegi i chmura przyjmują token przez `nexus.api.auth.oidc_zakres` (znacznik routera przed
`require_session`), a `nexus.oidc.usluga.wymagaj_uslugi` odpowiada 402 kontom bez aktywnego planu.
Punkty, kody błędów, strumień SSE i wdrożenie: [`docs/integracje/nexus-one.md`](../integracje/nexus-one.md).

## Hasła aplikacji chmury urządzeń

`POST /api/nexus-one/chmura/dostep` wydaje urządzeniu hasło aplikacji Nextcloud na własnym koncie Nextcloud
klienta (`nexus.oidc.chmura`). Tabela `oidc_hasla_chmury` trzyma konto (`owner_id`), urządzenie, rodzinę,
login Nextcloud, identyfikator tokenu w Nextcloud i jego unikalną nazwę — bez hasła i bez kluczy obcych:
`usun_konto` kasuje rodziny i urządzenia w transakcji usunięcia konta, a wpis musi przetrwać do usunięcia
hasła w Nextcloud. Wpis powstaje przed `occ user:auth-tokens:add`, więc przerwane wydanie zostawia ślad,
po którym sprzątanie znajdzie token po nazwie.

Model „oznacz, potem usuń”: każde unieważnienie rodziny (`_uniewaznij_rodziny` — wylogowanie, cofnięcie,
zmiana hasła, ponowne użycie, nowe logowanie instalacji), cofnięcie urządzenia i usunięcie konta ustawiają
`cofniecie_at` w tej samej transakcji; sprzątanie (`oznacz_wygasle`) dopisuje hasła urządzeń, które zniknęły
z listy urządzeń (wygasłe logowanie, zablokowane konto). `cofnij_oznaczone` usuwa oznaczone hasła przez
`occ user:auth-tokens:delete` po zapisie — od razu po zdarzeniach z interfejsu i `/oauth/revoke`,
`/oauth/end-session`, a dla pozostałych i po błędach co godzinę w procesie roboczym.
