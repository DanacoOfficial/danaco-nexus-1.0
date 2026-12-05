<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0005-login-account-external.md -->
<!-- Responsibility:   Documents 0005-login-account-external.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0005: Logowanie kontem Google i Microsoft

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela; włączenie czeka na aplikacje OAuth
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/sso.py`, `api/sso.py`, `models/sso.py`, komponenty `logowanie-zewnetrzne` i `panel-polaczenia`

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Home jest klientem poufnym dostawcy (kod autoryzacji, PKCE S256, `state`, `nonce`, ciasteczko przeglądarki `nexus_home_sso` na 10 minut); `id_token` sprawdzany podpisem z JWKS dostawcy | standard OIDC |
| 2 | Powiązanie to para (dostawca, `sub`); konto nigdy nie łączy się samym adresem e-mail | brak przejęcia konta przez cudzy adres |
| 3 | Nowe konto powstaje tylko z adresu potwierdzonego przez dostawcę (`email_verified`), więc nie z Microsoft | adres Microsoft bywa niepotwierdzony |
| 4 | Konto z włączoną aplikacją uwierzytelniającą nie loguje się samym kontem zewnętrznym: po powrocie dostaje wyzwanie ze znacznikiem `sso`, a sesja ma `amr` `fed otp mfa` (albo `fed hwk user mfa`); bez drugiego składnika `amr` to `fed` | rozstrzygnięcie koordynatora nr 10 |
| 5 | Dostawca bez identyfikatora aplikacji lub pliku sekretu jest wyłączony, a strony nie pokazują przycisku | zasób zewnętrzny nie blokuje wydania |

## Konsekwencje

- Wymaga aplikacji OAuth Google i Entra ID (rozdz. 14 planu) i wartości `DANACO_NEXUS_1_HOME_SSO_*` (runbook).
- Nowe ciasteczko wymaga wpisu w informacji o plikach cookie (decyzja otwarta o nowych wersjach dokumentów).
- Zgoda przy zakładaniu konta idzie parametrem żądania `start` po zaznaczeniu pola na stronie; zapis w rejestrze zgód jak przy rejestracji hasłem.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
