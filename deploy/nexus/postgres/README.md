<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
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
| `rola-nexus-app.sql` | Rola aplikacji production bez superużytkownika: nexus_app jest właścicielem bazy nexus i jej obiektów; konto usług loguje się nią przez peer z mapą pg_ident | zespół (git) | tak |
| `rola-nexus-one-sync.sql` | Baza serwera Sync Nexus One w klastrze Nexusa: rola z hasłem i baza nexus_one_sync tylko dla niej | zespół (git) | tak |
| `rola-nexus-test-app.sql` | Rola przedsionka bez superużytkownika: nexus_test_app jest właścicielem bazy nexus_przedsionek i jej obiektów | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
