# oidc

## Cel

Dostawca OpenID Connect Nexus Home: logowanie aplikacji platformy kontem Home (kod autoryzacji z PKCE, tokeny ES256, odświeżanie z rotacją, wylogowanie jednokrotne). Opis protokołu i klientów: `dokumentacja/oidc.md`, ADR-0003.

## Kto korzysta

`api/oidc.py` (trasy), `api/dostep.py` i `dostep.py` (zakresy i oświadczenia), `konta.py` (usunięcie danych OIDC konta), `wylogowanie_zaplecza.py`, polecenie `nexus-home-cli oidc-klucze`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `klienci.py` | klienci publiczni, zakresy i odbiorcy tokenów | zespół (git) | tak |
| `klucze.py` | klucze podpisu ES256 w katalogu konfiguracji etapu (pliki 0600, rotacja) | zespół (git) | tak |
| `ponowne_logowanie.py` | podpisany znacznik wymuszonego ponownego logowania w adresie `/oauth/authorize` | zespół (git) | tak |
| `roszczenia.py` | oświadczenia konta w `id_token` i `userinfo`: plan, usługi, aplikacje | zespół (git) | tak |
| `serwis.py` | kody autoryzacji, urządzenia, rodziny refresh tokenów, sprzątanie | zespół (git) | tak |
| `tokeny.py` | tokeny JWT i zależność FastAPI weryfikująca access token | zespół (git) | tak |

## Sprzątanie

Klucze podpisu leżą poza repozytorium (katalog konfiguracji etapu). Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
