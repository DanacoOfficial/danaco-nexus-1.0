# ADR-0018: Umowy powierzenia przyjmowane przy zakładaniu konta

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela z 12.10.2026: standardowe umowy dostawców przyjmowane polem wyboru przy zakładaniu konta); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zgody.py`, `api/konto.py`, `api/sso.py`, `models/zgody.py`, `strona/zaloz-konto.html`, `deploy/dokumenty/tresc.json` (regulamin 1.6, polityka prywatności 1.5)

## Kontekst

Danaco świadczy usługę z udziałem podmiotów przetwarzających: Anthropic (silnik asystenta), Google (rozpoznawanie i synteza mowy), Stripe (płatności) i OVH (serwer). Właściciel zdecydował, że użytkownik przyjmuje standardowe umowy powierzenia tych dostawców polem wyboru przy zakładaniu konta, jako część akceptacji warunków świadczenia usługi. Inspektor ochrony danych — bez zmiany (nie wskazano).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Jedno pole `zgoda` (kontrakt rejestracji bez zmiany) oznacza akceptację regulaminu, polityki prywatności i warunków świadczenia usługi z umowami powierzenia. Brzmienie: `zgody.TRESC_REJESTRACJA`, to samo na stronie `zaloz-konto.html` (pilnuje tego test) i w `GET /api/konto/stan` | klienci Mail i Nexus One używają tego samego żądania; osobne pole łamałoby ich kontrakt |
| 2 | Rejestr zgód dostaje przy rejestracji dwa wpisy: `rejestracja` (warunki usługi) i `powierzenie` (umowy powierzenia), oba z wersją regulaminu i polityki oraz czasem | osobny ślad dla powierzenia, widoczny w eksporcie danych |
| 3 | Wykaz podmiotów i odsyłacze do ich standardowych umów jest w regulaminie (rozdz. „Umowy powierzenia przetwarzania danych”), a role i zakres danych — w polityce prywatności (rozdz. „Co trafia do silnika”, „Komu powierzamy dane” i „Przekazanie poza Europejski Obszar Gospodarczy”). Odsyłacze sprawdzono 12.10.2026 odczytem stron: Anthropic `legal/data-processing-addendum`, Google Cloud `terms/data-processing-addendum`, Stripe `legal/dpa`, OVHcloud `terms-and-conditions/contracts` (lista umów z umową powierzenia) | brak wymyślonych adresów |
| 4 | Ścieżki: formularz Home (także przejście z aplikacji), rejestracja kontem zewnętrznym; konta startowe i przeniesione z Nexusa nie dostają wpisu `powierzenie` | zgody nie wolno zapisać za osobę |

## Konsekwencje

- Konta założone przed tą wersją nie mają wpisu `powierzenie`; decyzja dotyczy zakładania konta, więc ich właściciele nie są pytani. Gdyby miało to objąć istniejące konta, potrzebna jest osobna decyzja o ekranie akceptacji przy logowaniu.
- Dokument o umowach dostawców po stronie Nexusa (`DPA.md`, rejestr czynności) prowadzi zakres Nexusa; wykaz musi pozostać zgodny z regulaminem Home.
- Zmiana wykazu podmiotów wymaga nowej wersji regulaminu i polityki oraz nowego brzmienia `TRESC_REJESTRACJA` i `TRESC_POWIERZENIE`.
