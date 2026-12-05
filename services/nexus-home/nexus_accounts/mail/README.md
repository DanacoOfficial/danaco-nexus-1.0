<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_accounts/mail/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# mail

## Cel

Poczta systemowa programu kont: zapis wiadomości w kolejce razem ze zdarzeniem, wysyłka w procesie roboczym przez konto SMTP, szablony w dwóch postaciach (HTML i tekst). Pakiet przeniesiony z `nexus_home/poczta/` (P1 krok 4d). Opis wiadomości, wyzwalaczy i kolejki: `docs/architecture/nexus/poczta-systemowa.md`. Skrzynki użytkowników prowadzi Nexus Mail, nie ten pakiet.

Wiadomości planów i płatności składa Nexus Home (`nexus_home/payments/notifications.py`, kody i formatowanie w `nexus_home/message_format.py`) i zleca ich zapis przez `nexus_home/account_directory.py` (`wyslij_raz`). Połączenie SMTP idzie tunelem `CONNECT` proxy ruchu wychodzącego, gdy środowisko jednostki ma `HTTPS_PROXY`, a serwera SMTP nie ma w `NO_PROXY` (decyzja D18; plik `egress-proxy.conf` jednostki).

## Kto korzysta

Trasy w `nexus_accounts/api/`, `nexus_accounts/admin.py`, `nexus_home/account_directory.py`, `nexus_home/apps.py`, procesy robocze w `nexus_accounts/app.py` i `nexus_home/api/app.py`, polecenia `nexus-home-cli poczta` i `zmiana-dokumentow`, testy `services/nexus-api/tests/test_mail.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `templates/` | szablony wiadomości i wykaz ich zmiennych (dawniej `poczta/szablony/`) | zespół (git) | tak |
| `queue.py` | kolejka wiadomości: zapis, wysyłka, ponowienia, adres kontaktowy konta, kontrola (dawniej `kolejka.py`) | zespół (git) | tak |
| `new_login.py` | wiadomość o logowaniu z nieznanej przeglądarki i sieci (dawniej `nowe_logowanie.py`) | zespół (git) | tak |
| `smtp.py` | odczyt konta SMTP z pliku, wysyłka jednej wiadomości, tunel `CONNECT` proxy z `HTTPS_PROXY` | zespół (git) | tak |
| `messages.py` | składanie wiadomości z szablonów Jinja2 (`multipart/alternative`) i zmienne wspólne (dawniej `wiadomosci.py`) | zespół (git) | tak |
| `account_notices.py` | wiadomości zdarzeń konta zapisywane w transakcji zdarzenia (dawniej `zdarzenia_kont.py`) | zespół (git) | tak |
| `document_changes.py` | informacja o nowej wersji regulaminu lub polityki prywatności (dawniej `zmiana_dokumentow.py`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Wiadomości wysłane znikają z kolejki po 30 dniach (kod `queue.py`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
