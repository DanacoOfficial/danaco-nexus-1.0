<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_home/api/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# api

## Cel

Trasy HTTP usługi Nexus Home zgrupowane według dziedzin oraz fabryka aplikacji FastAPI. Trasy tylko przyjmują żądanie, sprawdzają dane wejściowe i wołają logikę z pakietu `nexus_home`; opis tras: `docs/architecture/nexus/konta-i-sesje.md`, `docs/architecture/nexus/oidc.md`, `docs/architecture/nexus/platnosci/`.

## Kto korzysta

Usługa `danaco-nexus-home` (`app.create_app`), testy z `services/nexus-api/tests/` (klient `TestClient`), strona z `strona/` oraz serwery aplikacji platformy (trasy `dostep` i `oidc`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `app.py` | fabryka aplikacji, start i zatrzymanie procesów roboczych (poczta, Sync, zdarzenia, wylogowanie, zachowanie danych) | zespół (git) | tak |
| `dostep.py` | `/api/access/*`: dostęp konta do aplikacji (token konta albo klucz aplikacji) | zespół (git) | tak |
| `internal.py` | `/internal/home/*`: wewnętrzne API dla programu kont (obsługi zdarzeń konta: przed usunięciem, usunięcie, profil, podsumowanie, eksport, lejek, wybór planu, zmiana danych, organizacja) z podpisem kluczem usługi | zespół (git) | tak |
| `platnosci.py` | `/api/account/payments/*`: cennik, zakup, portal rozliczeniowy, rezygnacja, kupony, faktury, kredyty, webhook Stripe | zespół (git) | tak |
| `rodzina_firma.py` | panel konta: rodzina, organizacja i dane synchronizacji Nexus One | zespół (git) | tak |
| `administracja.py` | zestawienie lejka dla administratorów platformy (`/api/account/administration/funnel`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem. Nowa trasa dostaje wpis w tym wykazie i w dokumentacji tras; zbędny plik usuwa się poleceniem `git rm`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
