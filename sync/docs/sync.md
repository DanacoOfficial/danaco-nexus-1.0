# Nexus Sync

Serwer protokołu Chromium Sync (ADR-0005, ADR-0012, ADR-0021). Kod: `apps/api/src/sync`,
punkt wejścia `apps/api/src/sync-main.ts` (osobny proces na `SYNC_PORT`, ta sama baza i klucze
co API kont).

## Protokół

| Element             | Realizacja                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adres               | `POST <sync_url>/command/` z ciałem `ClientToServerMessage` (protobuf); `sync_url` = `https://<account>/chrome-sync` w wbudowanej konfiguracji Gaia (ADR-0019)                                                                        |
| Uwierzytelnienie    | `Authorization: Bearer` — token wystawiony przez fasadę po wymianie tokenu Nexus Home (RFC 8693, ADR-0051): `aud=nexus-one-sync`, zakres `nexus.sync`; konto lokalne jest przypięte do `sub` Home                                     |
| Definicje           | kopia `components/sync/protocol/*.proto` przypiętej wersji Chromium w `apps/api/proto/chromium` (plik `REVISION`); klasy TypeScript generuje `pnpm -C apps/api proto` (protoc-gen-es)                                                 |
| `GET_UPDATES`       | wpisy nowsze niż znacznik postępu typu, porządek wersji, partie po 500 z `changes_remaining`; foldery stałe zakładek przy pierwszej synchronizacji; klucz keystore przy `need_encryption_key`                                         |
| `COMMIT`            | optymistyczna kontrola wersji (`CONFLICT` przy rozbieżności), identyfikatory serwera `<numer pola typu>_<tag klienta lub UUID>`, mapowanie tymczasowych identyfikatorów rodziców w obrębie commita, usunięcie folderu usuwa poddrzewo |
| `CLEAR_SERVER_DATA` | usunięcie danych, nowy birthday i klucz keystore; stare klienty dostają `NOT_MY_BIRTHDAY`                                                                                                                                             |
| Typy Nexus          | kolekcje i workspace'y synchronizuje się jako preferencje (`nexus.collections`, ADR-0027, łatka 070); własne typy 500000001/500000002 z ADR-0013 są zastąpione, a stałe w `data-types.ts` nieużywane                                  |

Wersje nadaje licznik konta pobierany pod blokadą wiersza `sync.stores` (`SELECT … FOR UPDATE`),
dlatego równoległe commity dwóch urządzeń nie mogą dostać tej samej wersji, a znacznik postępu nie
pominie zmiany.

## Szyfrowanie end-to-end (ADR-0021)

Typy wrażliwe (`PASSWORDS`, `WIFI_CONFIGURATIONS`, portfel, `CONTACT_INFO`, zaproszenia do
udostępnienia haseł) serwer przyjmuje wyłącznie, gdy Nigori konta ma `CUSTOM_PASSPHRASE`, a dane
są wyłącznie szyfrogramem (`PasswordSpecifics.encrypted` bez `client_only_encrypted_data` i bez
jawnych metadanych; dla pozostałych typów `EntitySpecifics.encrypted`). W innym razie element
dostaje `TRANSIENT_ERROR` z komunikatem `sync_passphrase_required` i klient ponawia go po
ustawieniu hasła synchronizacji. Zmiana Nigori z hasła synchronizacji z powrotem na keystore jest
odrzucana (`INVALID_MESSAGE`).

Klucz keystore (16 bajtów, wymagany przez protokół do inicjalizacji Nigori) jest przechowywany
zaszyfrowany KEK (`sync.stores.keystore_key`) i nie służy do odczytu danych wrażliwych.

## Plan konta (PL-019)

Plany definiuje i sprzedaje wyłącznie Nexus Home; Sync ich nie ustala. Przy każdym tokenie Home
(`HomeAwareJwtVerifier`) odczytuje plan z `GET /api/dostep/ja` (token wywołującego) i trzyma go
w pamięci przez minutę na `sub`. `Principal.plan` ma kod planu Home (`free`, `standard`, `premium`,
`professional`, `ultra`, `bez_limitu`), a `Principal.limits` — limity `synchronizacja` i
`wersjonowanie`: z mapy `limity` odpowiedzi Home, a gdy jej brak — z tabeli `PLAN_LIMITS`
(`packages/service-kit/src/plans.ts`, kopia katalogu Home: `synchronizacja` i `wersjonowanie` mają
`professional`, `ultra` i `bez_limitu`). Plan `null` (Home podaje go tylko dla planów z asystentem)
oznacza `free`. Brak odpowiedzi Home daje `free` na dziesięć sekund; synchronizacja przeglądarki
nie zależy od planu, więc żaden punkt Sync nie jest przez limity wyłączany. Kolumna
`account.subscriptions.plan` ma ten sam zestaw wartości (migracja `0005_plany_nexus_home.sql`,
dawne `plus`, `pro`, `business` zamienione na `standard`, `professional`, `ultra`); nic jej nie
zapisuje, plan żyje tylko w Home.

## Usunięcie konta

`POST /wewnetrzne/konta/{sub}/usun` (sekret `X-Nexus-One-Sekret`) kasuje od razu konto Nexus One powiązane z `sub` razem ze
wszystkimi danymi: magazyn Sync, urządzenia, sesje, powiązanie z Home i dziennik audytowy (ADR-0070). Nic nie zostaje, także
wpis o samym usunięciu. Brak opłaty nie usuwa danych Sync, bo plan bezpłatny je obejmuje (ADR-0071).

Zdarzenia konta Home (`POST /wewnetrzne/zdarzenia-konta`, nagłówek `X-Nexus-Sekret`): `konto_usuniete` robi to samo
(204), `dane_ponad_plan_do_usuniecia` odpowiada 200 `{ "wykonano": false }` (ADR-0071). Trasa jest wewnętrzna (brama: 404).

## Unieważnienie tokenów Home

Token Home, który Home odrzuca przy odczycie planu (401), dostaje w Sync 401 `token_revoked` w ciągu minuty. Wylogowanie
zgłoszone przez Home (`POST /oauth2/backchannel-logout`, ADR-0063) działa od razu: `sid` odrzuca tokeny tej sesji Home,
samo `sub` kończy sesje konta w Nexus One i odrzuca tokeny wydane do chwili wylogowania (zapisy w Valkey,
`apps/api/src/home/home-logout.ts`). Home jeszcze nie wysyła tego zdarzenia.

## Testy

`apps/api/test/integration/sync.test.ts` — dwa profile przeglądarki na poziomie protokołu przez
lokalny serwer: zakładki z konfliktem wersji i usunięciem poddrzewa, hasła odrzucane bez hasła
synchronizacji i przyjmowane jako szyfrogram (sprawdzenie w bazie, że jawna treść nie występuje),
typy Nexus, stronicowanie, czyszczenie danych, uwierzytelnienie. Test z dwiema rzeczywistymi
przeglądarkami należy do bramki F8.
