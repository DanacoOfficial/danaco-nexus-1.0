<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0018-contract-processing-agreement-at-creating-accounts.md -->
<!-- Responsibility:   Documents 0018-contract-processing-agreement-at-creating-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0018: Umowy powierzenia przyjmowane przy zakładaniu konta

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela z 12.10.2026: standardowe umowy dostawców przyjmowane polem wyboru przy zakładaniu konta); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zgody.py`, `api/account.py`, `api/sso.py`, `models/consents.py`, `strona/create-account.html`, `deploy/documents/content.json` (regulamin 1.6, polityka prywatności 1.5)

## Kontekst

Danaco świadczy usługę z udziałem podmiotów przetwarzających: Anthropic (silnik asystenta), Google (rozpoznawanie i synteza mowy), Stripe (płatności) i OVH (serwer). Właściciel zdecydował, że użytkownik przyjmuje standardowe umowy powierzenia tych dostawców polem wyboru przy zakładaniu konta, jako część akceptacji warunków świadczenia usługi. Inspektor ochrony danych — bez zmiany (nie wskazano).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Jedno pole `zgoda` (kontrakt rejestracji bez zmiany) oznacza akceptację regulaminu, polityki prywatności i warunków świadczenia usługi z umowami powierzenia. Brzmienie: `zgody.TRESC_REJESTRACJA`, to samo na stronie `create-account.html` (pilnuje tego test) i w `GET /api/account/state` | klienci Mail i Nexus One używają tego samego żądania; osobne pole łamałoby ich kontrakt |
| 2 | Rejestr zgód dostaje przy rejestracji dwa wpisy: `rejestracja` (warunki usługi) i `powierzenie` (umowy powierzenia), oba z wersją regulaminu i polityki oraz czasem | osobny ślad dla powierzenia, widoczny w eksporcie danych |
| 3 | Wykaz podmiotów i odsyłacze do ich standardowych umów jest w regulaminie (rozdz. 14), a role i zakres danych — w polityce prywatności (rozdz. 5–7). Odsyłacze sprawdzono 12.10.2026 odczytem stron: Anthropic `legal/data-processing-addendum`, Google Cloud `terms/data-processing-addendum`, Stripe `legal/dpa`, OVHcloud `terms-and-conditions/contracts` (lista umów z umową powierzenia) | brak wymyślonych adresów |
| 4 | Ścieżki: formularz Home (także przejście z aplikacji), rejestracja kontem zewnętrznym; konta startowe i przeniesione z Nexusa nie dostają wpisu `powierzenie` | zgody nie wolno zapisać za osobę |

## Konsekwencje

- Konta założone przed tą wersją nie mają wpisu `powierzenie`; decyzja dotyczy zakładania konta, więc ich właściciele nie są pytani. Gdyby miało to objąć istniejące konta, potrzebna jest osobna decyzja o ekranie akceptacji przy logowaniu.
- Dokument o umowach dostawców po stronie Nexusa (`DPA.md`, rejestr czynności) prowadzi zakres Nexusa; wykaz musi pozostać zgodny z regulaminem Home.
- Zmiana wykazu podmiotów wymaga nowej wersji regulaminu i polityki oraz nowego brzmienia `TRESC_REJESTRACJA` i `TRESC_POWIERZENIE`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
