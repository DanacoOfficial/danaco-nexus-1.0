# Konfiguracja ClamAV

## Cel

Konfiguracja milteru ClamAV, przez który Stalwart sprawdza wiadomości na obecność wirusów.

## Kto korzysta

Plik `compose.yaml` (usługa `clamd`) i zespół Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `clamav-milter.conf` | ustawienia milteru (nasłuch na 7357) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
