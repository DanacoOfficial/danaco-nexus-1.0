<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/platform/0053-one-assistant-per-user.md -->
<!-- Responsibility:   Documents 0053-one-assistant-per-user.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0053: Jeden asystent na użytkownika w umowie asystenta

- Status: przyjęta 12.10.2026 (decyzja Danaco Official: asystent wszędzie ten sam, z kontekstem izolowanym na pamięci konta)
- Data: 2026-10-12 (przeniesienie z gałęzi `realizacja-caddy` i aktualizacja ścieżek: 2026-11-15)
- Dotyczy: `umowy/asystent/openapi.yaml`, `umowy/asystent/testy/test_umowa_asystent.py`, `umowy/nexus-one/openapi.yaml`, `nexus/backend/nexus/home/accounts.py`

## Kontekst

Umowa asystenta opisywała tylko drugi odcinek asystenta Nexus Mail (rozmowa incognito, token Home). Nie stwierdzała wprost, że aplikacja
Nexus, Nexus One i Nexus Mail rozmawiają z tym samym asystentem. Kod Nexusa już to robi: przestrzeń danych wyznacza jedna funkcja
`konta.przestrzen(settings, sub)` (`nexus/backend/nexus/home/accounts.py`) dla sesji aplikacji i tokenu Bearer, a klient zmienia tylko
znacznik `zrodlo` rozmowy (`nexus/backend/nexus/home/service.py`, funkcja `zrodlo_klienta`).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Umowa stwierdza wspólną pamięć i kontekst asystenta per `sub` konta Home dla Nexusa, Nexus One i Nexus Mail (rozmowy, pliki, baza wiedzy, katalog sesji Code CLI) | decyzja o jednym asystencie |
| 2 | Źródło rozmowy to pole `zrodlo` (`nexus-mail`, `nexus-one`, pusty napis dla aplikacji Nexus); służy rozróżnieniu w historii i nie zmienia konta rozmowy | klient nie rozdziela pamięci |
| 3 | Izolacja między użytkownikami: filtr po `owner_id`, cudza rozmowa daje 404 | nie ujawnia istnienia cudzej rozmowy |
| 4 | Rozmowy asystenta z Nexus Mail zapisują się do wiedzy i pamięci konta jak z pozostałych klientów, bez incognito i bez usuwania po odpowiedzi (decyzja Danaco Official z 12.10.2026, zastępuje wcześniejszy tryb incognito); materiał osób trzecich idzie w polu `kontekst_strony` jako dane strony | asystent w poczcie to ten sam asystent osoby, z pełnym kontekstem |
| 5 | Zgodność sprawdzają testy umowy czytające źródła obu stron (`umowy/asystent/testy/test_umowa_asystent.py`) oraz test Nexusa `nexus/backend/tests/test_common_space_assistant.py` | umowa nie rozjeżdża się z kodem |

## Konsekwencje

- Osobna pamięć modelu per klient jest wykluczona; trwała pamięć asystenta, gdyby powstała, będzie per konto.
- Zmiana odwzorowania klientów na `zrodlo` w Nexusie wymaga zmiany umowy w tej samej zmianie (test umowy odczytuje `home/service.py`).
- Dopóki usługa asystenta Nexus Mail (`nexus-mail/asystent/apps/assistant/src/nexus-assistant.ts`) wysyła `incognito: true`, operacja
  `POST /api/conversations` ma w umowie stan `x-stan: zaproponowane`; test umowy pilnuje, by stan zmienił się na `zaimplementowane`
  razem z kodem usługi.

## Kryteria odbioru

| Warunek | Sprawdzenie |
|---|---|
| Umowa opisuje wspólną przestrzeń per `sub` | `rg -n 'Wspólna przestrzeń per' umowy/asystent/openapi.yaml` prowadzi do co najmniej 1 trafienie |
| Testy umowy zielone | `pytest -n 4 umowy/asystent/testy` prowadzi do kod 0 |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
