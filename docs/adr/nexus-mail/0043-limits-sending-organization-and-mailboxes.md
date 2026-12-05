<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0043-limits-sending-organization-and-mailboxes.md -->
<!-- Responsibility:   Documents 0043-limits-sending-organization-and-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0043: Limity wysyłki organizacji i skrzynek

- Status: przyjęta; w części dotyczącej interfejsu (panel administratora) zastąpiona przez ADR-0107 (decyzja właściciela z 12.10.2026: poczta bez limitów wysyłania i odbierania); część serwerowa — część serwerowa zastąpiona przez ADR-0101
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/limits`, `StalwartAdminClient.applySendingLimits`, `administracja/apps/admin-api` (`…/limits`), panel administratora

## Kontekst

Plan serwera (ADR-0036) ustawia jedne limity dla całej platformy: odbiorcy na godzinę i dobę, rozmiar wiadomości, odbiorcy w wiadomości. Zlecenie (faza panelu administratora)
wymaga limitów wysyłki dziennej, rozmiaru wiadomości i liczby odbiorców osobno dla organizacji i skrzynki.

## Decyzja

1. Płaszczyzna sterowania przechowuje limity w tabeli `sending_limits` (organizacja albo skrzynka; puste pole = ustawienie domyślne planu) i udostępnia
   `GET/PUT /v1/organizations/{id}/limits`, `GET/PUT /v1/mailboxes/{id}/limits` oraz `POST /v1/limits/apply`. Zmiany są audytowane.
2. Do Stalwarta trafiają jako reguły obok ustawień planu: dobowa liczba odbiorców jako przepustnica `MtaInboundThrottle` o opisie z przedrostkiem
   `Nexus Mail limit: ` (bez klucza, więc organizacja ma jeden wspólny licznik), a rozmiar wiadomości i odbiorcy w wiadomości jako dodatkowe warunki
   wyrażeń `maxMessageSize` i `maxRecipients` z zachowaniem domyślnej wartości planu. Skrzynka: `authenticated_as == adres`; organizacja:
   `sender_domain` w domenach organizacji. Reguły skrzynek stoją przed regułami organizacji.
3. Portal: limity organizacji w Zasadach, limity skrzynki przy skrzynce; uprawnienia: odczyt jak `policies.read`/`mailboxes.read`, zapis `quotas.write`.
4. Zadanie `apply-limits` (dobowe, `maintenance.sh`) odtwarza reguły po zastosowaniu planu i po zmianie domen organizacji.

## Konsekwencje

- Skuteczność reguł zależy od zgodności wyrażeń z Stalwartem 0.16; sprawdzono je na dublerze w testach płaszczyzny sterowania, nie na żywym serwerze
  (do potwierdzenia w teście dymnym poczty).
- Przepustnica organizacji liczy odbiorców wszystkich domen organizacji razem; limit skrzynki działa niezależnie i obowiązuje ostrzejszy z nich.
- Do czasu zadania `apply-limits` po dodaniu domeny organizacji nowa domena nie jest objęta limitem organizacji.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
