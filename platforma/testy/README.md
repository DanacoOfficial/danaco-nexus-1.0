# Testy platformy

## Cel

Testy plików platformy bez kodu aplikacji: brama Caddy, DNS, skrypty serwera (powiadomienia,
lista kontrolna po starcie, polecenie `programy`, przegląd sekretów programów).

## Kto korzysta

Bramka repozytorium głównego (`bramka . --pelna`, konfiguracja `.bramka.toml`) i sesje zmieniające
`platforma/`. Testy platformy, które wymagają kodu Nexusa (renderer jednostek z instalacją, kontrole
`doctor`), zostają w repozytorium Nexusa i czytają platformę z `NEXUS_PLATFORMA_DIR`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `test_brama_naglowki.py` | nagłówki bezpieczeństwa bramy (`caddy/`) | człowiek | tak |
| `test_brama_nexus_mail.py` | trasy Nexus Mail w `caddy/*.caddy` (`poczta.`, `test-poczta.`: webmail, `/ustawienia`, `/admin`, JMAP) | człowiek | tak |
| `test_brama_nexus_one.py` | trasy Nexus One w `caddy/*.caddy` (stosy pod `/nexus-one2`, wycofany pierwszy tor → 404) | człowiek | tak |
| `test_polecenie_programy.py` | polecenie `kontrole/programy` | człowiek | tak |
| `test_po_starcie.py` | `kontrole/po-starcie.sh` | człowiek | tak |
| `test_powiadomienia.py` | `kontrole/danaco-powiadom` | człowiek | tak |
| `test_sekrety_programow.py` | `kontrole/sekrety-programow.sh` | człowiek | tak |
| `test_ustaw_dns.py` | `domeny/ustaw-dns.py` i strefy `domeny/*.json` | człowiek | tak |

## Sprzątanie

Testy piszą wyłącznie w katalogach tymczasowych pytest; katalog nie zbiera plików roboczych.
