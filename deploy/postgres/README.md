# PostgreSQL Nexusa

## Cel

Szablony konfiguracji klastra PostgreSQL i skrypty ról baz Nexusa.

## Kto korzysta

`deploy/instalacja.sh` przy instalacji etapu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `pg_hba.conf.szablon` | szablon uwierzytelniania klastra (tylko gniazdo uniksowe) | zespół (git) | tak |
| `pg_ident.conf.szablon` | szablon map użytkowników systemu na role PostgreSQL | zespół (git) | tak |
| `rola-nexus-app.sql` | Rola aplikacji produkcji bez superużytkownika (Z29): nexus_app jest właścicielem bazy nexus i jej | zespół (git) | tak |
| `rola-nexus-one-sync.sql` | Baza serwera Sync Nexus One w klastrze Nexusa: rola z hasłem i baza nexus_one_sync tylko dla niej | zespół (git) | tak |
| `rola-nexus-test-app.sql` | Rola przedsionka bez superużytkownika (Z30): nexus_test_app jest właścicielem bazy nexus_przedsionek | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
