<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0106-panel-admin-accounts-personal-only-management.md -->
<!-- Responsibility:   Documents 0106-panel-admin-accounts-personal-only-management.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0106: Panel administratora — konta osobiste tylko wyszukiwane i zarządzane; skrzynki współdzielone i organizacji zostają

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/admin` (sekcja Użytkownicy, skrzynki współdzielone), `administracja/` (kontrakt `admin-api` — po stronie serwera)
- Zastępuje: formularz „Nowa skrzynka dla konta Nexus” z wcześniejszych prac nad panelem (wyszukiwanie konta po adresie i założenie osobistej skrzynki)
- Wynika z: decyzji właściciela z 12.10.2026 o koncie zaczynającym się w Nexus Home

## Kontekst

Panel miał formularz zakładający skrzynkę w zweryfikowanej domenie organizacji dla konta Nexus znalezionego po adresie e-mail (`GET …/accounts/lookup`, `POST …/users/{id}/mailboxes`).
Skoro osobiste konto powstaje w Nexus Home razem ze skrzynką `@nexus.mail.pl` (decyzja o koncie w Nexus Home), administrator nie zakłada osobistych skrzynek poza rejestracją w Home.

## Decyzja

1. Sekcja Użytkownicy służy do wyszukiwania kont organizacji i zarządzania ich istniejącymi skrzynkami: wstrzymanie i wznowienie wysyłki, blokada prawna (zdjęcie z potwierdzeniem),
   aliasy, usunięcie skrzynki (z potwierdzeniem). Pod listą jest zdanie wyjaśniające, że konto osobiste i jego skrzynka powstają w Nexus Home.
2. Usunięte są: formularz „Nowa skrzynka dla konta Nexus”, metody klienta `lookupAccount` i `createMailbox` oraz ich ścieżki w proxy BFF
   (`GET organizations/{org}/accounts/lookup`, `POST organizations/{org}/users/{id}/mailboxes` zwracają 404).
3. Skrzynki współdzielone i skrzynki organizacji zakłada się dalej w osobnej sekcji (ADR-0030); decyzja o koncie w Nexus Home dotyczy kont osobistych.

## Konsekwencje

- Kontrakt `admin-api` dla wyszukiwania konta i założenia osobistej skrzynki nie jest już potrzebny panelowi; trasy `admin-api` zostają dla innych klientów.
- Test proxy sprawdza, że usunięte ścieżki są niedostępne, a pozostałe operacje na skrzynce działają.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
