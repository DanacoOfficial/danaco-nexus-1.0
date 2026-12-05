<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0112-assistant-mail-with-full-write.md -->
<!-- Responsibility:   Documents 0112-assistant-mail-with-full-write.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0112: Asystent poczty zapisuje rozmowy jak asystent w Nexusie

- Status: przyjęta (decyzja właściciela z 12.10.2026: asystent w Nexus Mail z pełnym zapisem)
- Data: 2026-10-12
- Dotyczy: `asystent/apps/assistant/src/nexus-assistant.ts`, `bootstrap.ts`
- Zmienia: ADR-0071 i ADR-0073 (rozmowa incognito z kasowaniem po odpowiedzi)

## Kontekst

Usługa asystenta otwierała w Nexusie rozmowę incognito i kasowała ją po odpowiedzi, więc zadania poczty nie trafiały do wiedzy ani pamięci konta. Właściciel zdecydował,
że asystent jest wszędzie ten sam i rozmowy z poczty zapisują się tak samo jak rozmowy w Nexusie.

## Rozważone warianty

| Kryterium | Incognito z kasowaniem (stan sprzed zmiany) | Zwykła rozmowa konta (wybrany) |
|---|---|---|
| Zgodność z decyzją właściciela | nie | tak |
| Wiedza i pamięć konta | poczta ich nie zasila | zasila, jak rozmowa w Nexusie |
| Kasowanie po odpowiedzi i zdarzenie `nexus-conversation-not-deleted` | tak | nie ma, rozmową zarządza konto w Nexusie (usuwa się razem z kontem) |

## Decyzja

1. `POST /api/conversations` bez `incognito`; klient nie kasuje rozmowy i nie ma opcji `onWarning`.
2. Treść poczty nadal idzie w `kontekst_strony` jako dane, a filtr proponowanych akcji i korpusy prompt injection bez zmian.

## Konsekwencje

- Treść wiadomości przekazana asystentowi może trafić do wiedzy i pamięci konta w Nexusie; użytkownik widzi te rozmowy w Nexusie i może je usunąć tam.
- Usługa asystenta nie przechowuje rozmów, więc nic w niej nie rośnie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
