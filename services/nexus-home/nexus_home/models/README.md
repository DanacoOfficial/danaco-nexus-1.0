<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_home/models/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# models

## Cel

Tabele bazy danych Nexus Home (SQLAlchemy). Każdy plik definiuje tabele jednego modułu na wspólnej `db.Base`; import pakietu rejestruje je przed `create_all`. Schemat PostgreSQL zmieniają wyłącznie rewizje Alembic w `nexus_home/migrations/versions/` (`nexus-home-cli schemat --migruj`, hak wydania); `db.Database.create_schema` (`create_all` z listami `COLUMNS` i `INDEXES`) zakłada tabele tylko w SQLite testów i rozwoju. Rewizja `0001` odwzorowuje schemat z chwili wprowadzenia migracji.

## Kto korzysta

Logika w `nexus_home/`, trasy w `api/`, migracje `nexus_home/migrations/` oraz testy.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | wykrywanie modułów, zbiór `COLUMNS` i `INDEXES` | zespół (git) | tak |
| `administracja.py` | dziennik czynności administratora na kontach | zespół (git) | tak |
| `log_security.py` | dziennik bezpieczeństwa konta | zespół (git) | tak |
| `konta.py` | konta, sesje w przeglądarce, tokeny odzyskiwania hasła, potwierdzenia i zmiany adresu | zespół (git) | tak |
| `login_two_step.py` | sekret TOTP, kody zapasowe, klucze dostępu, wyzwania i liczniki prób | zespół (git) | tak |
| `marza.py` | parametry raportu marży planów | zespół (git) | tak |
| `oidc.py` | kody autoryzacji, urządzenia, rodziny i refresh tokeny | zespół (git) | tak |
| `platnosci.py` | rejestracja tabel płatności i kredytów (definicje w `payments/`) | zespół (git) | tak |
| `poczta.py` | kolejka wiadomości systemowych kont | zespół (git) | tak |
| `reservations_names.py` | rezerwacje nazw adresów w trakcie rejestracji | zespół (git) | tak |
| `sso.py` | powiązania z kontami Google i Microsoft, przebiegi logowania, konfiguracja SAML | zespół (git) | tak |
| `sync.py` | kolejka usunięć danych kont w serwerze Sync | zespół (git) | tak |
| `logout_backoffice.py` | kolejka wylogowania jednokrotnego klientów OIDC | zespół (git) | tak |
| `events_app.py` | kolejka zdarzeń konta do aplikacji | zespół (git) | tak |
| `lejek.py` | zdarzenia lejka bez danych osoby | zespół (git) | tak |
| `zgody.py` | rejestr zgód z wersjami dokumentów | zespół (git) | tak |
| `known_devices.py` | skróty przeglądarek i sieci, z których konto się logowało | zespół (git) | tak |

## Sprzątanie

Zmiana struktury: model i nowa rewizja w `nexus_home/migrations/versions/` (wyłącznie dodająca, jedna głowa historii; test `tests/test_migrations.py` porównuje rewizje z modelami), bez ręcznych poleceń w bazie. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
