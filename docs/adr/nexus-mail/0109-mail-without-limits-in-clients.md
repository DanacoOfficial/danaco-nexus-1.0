<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0109-mail-without-limits-in-clients.md -->
<!-- Responsibility:   Documents 0109-mail-without-limits-in-clients.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0109: Poczta bez limitów w klientach

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core` (`errors.ts`, `messages.ts`), `aplikacja/apps/web` (powiadomienia o odrzuconych zmianach)
- Powiązane: decyzja właściciela z 12.10.2026 o poczcie bez limitów

## Decyzja

Klienci nie pokazują komunikatów, liczników ani blokad limitów wysyłania, odbierania i przydziału skrzynki zależnych od planu
(także w planie bezpłatnym). Klient nie zawiera już tekstu „Skrzynka jest pełna” (`errors.overQuota`) i odpowiednika w webmailu
(`rejectOverQuota`); odmowa serwera z tej przyczyny jest zwykłym niepowodzeniem z ogólnym komunikatem. Klienci nie mają liczników
zużycia ani blokad wysyłki. Zostają: ograniczenie tempa żądań do serwera aplikacji (BFF) (ochrona przed nadużyciem, ADR-0081, niezależne od planu),
limit rozmiaru załącznika podawany przez serwer (`maxSizeUpload`) oraz ograniczenia asystenta Nexus, który należy do planu
(decyzja o koncie w Nexus Home). Dzienny limit wysyłki planu w cenniku Home (`poczta_wysylka_dzien`) nie trafia do klientów (decyzja otwarta po stronie Home).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
