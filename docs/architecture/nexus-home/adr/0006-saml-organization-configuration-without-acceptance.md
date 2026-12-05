<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0006-saml-organization-configuration-without-acceptance.md -->
<!-- Responsibility:   Documents 0006-saml-organization-configuration-without-acceptance.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0006: SAML organizacji — konfiguracja i metadane, odbiór odpowiedzi wyłączony

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/saml.py`, `api/saml.py`, `models/sso.py`, komponent `panel-saml`

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Home przechowuje dostawcę tożsamości organizacji pod jej identyfikatorem z Nexusa; zapis wolno administratorowi organizacji (rolę potwierdza Nexus) | organizacje żyją w Nexusie (ADR-0059 Nexus One) |
| 2 | `GET /saml/{organizacja}/metadata` publikuje metadane usługodawcy (Entity ID, ACS, format NameID e-mail, `WantAssertionsSigned`) | administrator IT konfiguruje dostawcę po swojej stronie |
| 3 | `POST /saml/{organizacja}/acs` zwraca 503, a formularz zapisuje `wlaczone: false` | weryfikacja podpisu XML (kanonikalizacja) wymaga zatwierdzonej biblioteki; zasób z rozdz. 14 planu |
| 4 | Domeny organizacji nie są potwierdzane w DNS | warunek włączenia logowania, do dopisania razem z odbiorem odpowiedzi |

## Konsekwencje

- Po zatwierdzeniu biblioteki: odbiór odpowiedzi, sesja z `amr` `fed` i drugi składnik jak w ADR-0005, potwierdzenie domen.
- Trasa `/saml/*` musi być w konfiguracji serwera Caddy (zakres W7).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
