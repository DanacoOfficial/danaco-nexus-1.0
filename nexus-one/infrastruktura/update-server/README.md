# Serwer aktualizacji Nexus One

Serwer Omaha 4 dla Nexus One Updater (`//chrome/updater`, ADR-0007).

| Ścieżka                      | Opis                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `POST /service/update2/json` | sprawdzenie aktualizacji; odpowiedź podpisana CUP (`X-Cup-Server-Proof`, `ETag`) |
| `POST /cr/report`            | raporty awarii updatera                                                          |
| `POST /log/`                 | dzienniki zdarzeń updatera                                                       |
| `GET /healthz`               | stan                                                                             |

## Konfiguracja (zmienne środowiskowe, walidowane przy starcie)

| Zmienna                       | Znaczenie                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `CUP_KEYS`                    | `<wersja>=<plik PEM PKCS#8>[,…]` — wszystkie wersje kluczy, którymi podpisują klienci w obiegu                                               |
| `RELEASES_FILE`               | katalog wydań (JSON, tablica wydań: appid, wersja, kanał, platforma, architektura, CRX3, łatki zucchini, instalator); przeładowanie `SIGHUP` |
| `INTAKE_DIR`                  | katalog na raporty awarii i dzienniki zdarzeń                                                                                                |
| `PORT`, `HOST`, `SERVER_NAME` | nasłuch i nazwa w odpowiedziach                                                                                                              |

Wybór wydania: ta sama platforma i architektura, kanał nie bardziej eksperymentalny niż kanał klienta
(`stable` ⊂ `beta` ⊂ `dev`), zgodność z `targetversionprefix`, wersja nowsza od zainstalowanej; wycofanie
tylko przy `rollback_allowed` z prefiksem. Wydania oznaczone `pulled` nie są oferowane.

## Klucze

Klucz deweloperski: `dev-keys/cup-1.pem` (poza repozytorium). Klucz publiczny trafia do przeglądarki
przez `nexus_cup_public_key` w `nexus-one-browser/build/config/nexus_services.gni`. Klucz produkcyjny —
BLOCKERS B-04.

## Testy

`pnpm test` (Vitest, pokrycie ≥ 95%), `pnpm typecheck`, `pnpm lint`.
