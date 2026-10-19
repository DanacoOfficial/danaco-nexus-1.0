# Testy platformy

## Cel

Testy plików platformy bez kodu aplikacji: serwer Caddy, DNS, skrypty serwera (powiadomienia,
lista kontrolna po starcie, polecenie `programy`, przegląd sekretów programów).

## Kto korzysta

Kontrola repozytorium głównego (`danaco-quality-check . --pelna`, konfiguracja `.quality-check.toml`) i sesje zmieniające
`platforma/`. Testy platformy, które wymagają kodu Nexusa (renderer jednostek z instalacją, kontrole
`doctor`), zostają w repozytorium Nexusa i czytają platformę z `NEXUS_PLATFORMA_DIR`.

## Wymagane programy

Pełny przebieg wymaga dwóch programów: `gitleaks` (`NEXUS_GITLEAKS`, domyślnie
`/danaco-nexus/danaco-programs/bezpieczenstwo/gitleaks`; testy `test_sekrety_programow.py` ze skanem
prawdziwym gitleaks) i `caddy` w `PATH` (adaptacja konfiguracji w `test_caddy_naglowki.py`). Bez nich
te testy są pomijane (skip), więc zielony wynik na takiej maszynie nie sprawdza skanowania sekretów ani
konfiguracji Caddy. Na serwerze i w każdym przebiegu, który ma być pełny, ustaw `WYMAGAJ_NARZEDZI=1` —
brak programu jest wtedy porażką (`pytest.fail`), a nie pominięciem:

```bash
WYMAGAJ_NARZEDZI=1 python3 -m pytest platforma/testy -q
```

Zachowanie skryptu przy braku lub awarii gitleaks (kod 2, komunikat bez tracebacku) sprawdzają testy
z atrapą, które nie wymagają prawdziwego programu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `test_caddy_naglowki.py` | nagłówki bezpieczeństwa serwera Caddy (`caddy/`) | człowiek | tak |
| `test_caddy_nexus_mail.py` | trasy Nexus Mail w `caddy/*.caddy` (`poczta.`, `test-poczta.`: webmail, `/ustawienia`, `/admin`, JMAP) | człowiek | tak |
| `test_caddy_nexus_one.py` | trasy Nexus One w `caddy/*.caddy` (stosy pod `/nexus-one2`, wycofany pierwszy tor → 404) | człowiek | tak |
| `test_polecenie_programy.py` | polecenie `kontrole/programy` | człowiek | tak |
| `test_po_starcie.py` | `kontrole/po-starcie.sh` | człowiek | tak |
| `test_powiadomienia.py` | `kontrole/danaco-powiadom` | człowiek | tak |
| `test_sekrety_programow.py` | `kontrole/sekrety-programow.sh` | człowiek | tak |
| `test_ustaw_dns.py` | `domeny/ustaw-dns.py` i strefy `domeny/*.json` | człowiek | tak |

## Sprzątanie

Testy piszą wyłącznie w katalogach tymczasowych pytest; katalog nie zbiera plików roboczych.
