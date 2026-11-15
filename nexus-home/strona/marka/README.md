# marka

## Cel

Zasoby marki udostępniane pod adresem witryny innym systemom. Dziś: obrazy i kroje wiadomości e-mail wysyłanych przez Nexus Home.

## Kto korzysta

Wiadomości poczty systemowej (`backend/nexus_accounts/mail/`), które wskazują obrazy adresem `{adres witryny}/marka/e-mail/v1/…`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `e-mail/` | zasoby wiadomości e-mail, wersjonowane katalogami | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
