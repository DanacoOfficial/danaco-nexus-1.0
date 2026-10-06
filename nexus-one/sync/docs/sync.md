# Nexus Sync

Serwer protokołu Chromium Sync (ADR-0005, ADR-0012, ADR-0021). Kod: `apps/api/src/sync`,
punkt wejścia `apps/api/src/sync-main.ts` (osobny proces na `SYNC_PORT`, ta sama baza i klucze
co API kont).

## Protokół

| Element             | Realizacja                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adres               | `POST <sync_url>/command/` z ciałem `ClientToServerMessage` (protobuf); `sync_url` = `https://<account>/chrome-sync` w wbudowanej konfiguracji Gaia (ADR-0019)                                                                        |
| Uwierzytelnienie    | `Authorization: Bearer` — token Nexus Account z `aud=sync` i zakresem `https://www.googleapis.com/auth/chromesync`                                                                                                                    |
| Definicje           | kopia `components/sync/protocol/*.proto` przypiętej wersji Chromium w `apps/api/proto/chromium` (plik `REVISION`); klasy TypeScript generuje `pnpm -C apps/api proto` (protoc-gen-es)                                                 |
| `GET_UPDATES`       | wpisy nowsze niż znacznik postępu typu, porządek wersji, partie po 500 z `changes_remaining`; foldery stałe zakładek przy pierwszej synchronizacji; klucz keystore przy `need_encryption_key`                                         |
| `COMMIT`            | optymistyczna kontrola wersji (`CONFLICT` przy rozbieżności), identyfikatory serwera `<numer pola typu>_<tag klienta lub UUID>`, mapowanie tymczasowych identyfikatorów rodziców w obrębie commita, usunięcie folderu usuwa poddrzewo |
| `CLEAR_SERVER_DATA` | usunięcie danych, nowy birthday i klucz keystore; stare klienty dostają `NOT_MY_BIRTHDAY`                                                                                                                                             |
| Typy Nexus          | kolekcje (pole 500000001) i workspace'y (500000002) przechowywane bajt w bajt (ADR-0013)                                                                                                                                              |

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

## Testy

`apps/api/test/integration/sync.test.ts` — dwa profile przeglądarki na poziomie protokołu przez
lokalny serwer: zakładki z konfliktem wersji i usunięciem poddrzewa, hasła odrzucane bez hasła
synchronizacji i przyjmowane jako szyfrogram (sprawdzenie w bazie, że jawna treść nie występuje),
typy Nexus, stronicowanie, czyszczenie danych, uwierzytelnienie. Test z dwiema rzeczywistymi
przeglądarkami należy do bramki F8.
