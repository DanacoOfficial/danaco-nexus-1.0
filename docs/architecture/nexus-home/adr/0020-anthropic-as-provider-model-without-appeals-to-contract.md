<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0020-anthropic-as-provider-model-without-appeals-to-contract.md -->
<!-- Responsibility:   Documents 0020-anthropic-as-provider-model-without-appeals-to-contract.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0020: Anthropic jako dostawca modelu, bez odwołania do standardowej umowy

- Status: przyjęta w kodzie 12.10.2026 (decyzja właściciela: silnik asystenta bez zmian; dokumenty prawne nie powołują się na standardową umowę powierzenia Anthropic); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zgody.py`, `strona/index.html`, `strona/create-account.html`, `deploy/documents/content.json` (regulamin 1.7, polityka prywatności 1.6); zmienia [ADR-0018](0018-contract-processing-agreement-at-creating-accounts.md)

## Kontekst

[ADR-0018](0018-contract-processing-agreement-at-creating-accounts.md) obejmował polem zgody standardowe umowy czterech podmiotów, w tym Anthropic. Dokumentacja zgodności Nexusa zapisuje, że umowa zależy od rodzaju konta, na którym działa silnik, a silnik zostaje bez zmian.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Pole zgody i wpis `powierzenie` dotyczą umów Google, Stripe i OVH; brzmienia: `zgody.TRESC_REJESTRACJA`, `zgody.TRESC_POWIERZENIE` | dokument prawny nie wskazuje umowy, której zakresu nie rozstrzygnięto |
| 2 | Regulamin (rozdz. 14) i polityka opisują Anthropic jako dostawcę modelu i podmiot przetwarzający, z zakresem danych z rozdz. 5 polityki, bez odsyłacza do umowy | stan faktyczny bez dodatkowej obietnicy |
| 3 | Nowe wersje dokumentów: regulamin 1.7, polityka 1.6 | zmiana treści prawnej |

## Konsekwencje

- Wpisy w rejestrze zgód z wersji 1.6 i 1.5 mają starsze brzmienie z czterema podmiotami; nie są zmieniane (wpisów się nie nadpisuje).
- Powrót do odsyłacza wymaga decyzji o rodzaju konta silnika i nowej wersji dokumentów.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
