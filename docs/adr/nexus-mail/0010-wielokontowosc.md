<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0010-wielokontowosc.md -->
<!-- Responsibility:   Documents 0010-wielokontowosc.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0010. Konta zewnętrzne: usługa serwerowa `connector`, Graph dla Exchange Online

| | |
|---|---|
| **Status** | przyjęta; miejsce usługi zmienia ADR-0070 (moduł płaszczyzny sterowania zamiast osobnej aplikacji `connector`) |
| **Data** | 2026-09-29 |

## Kontekst

Wielokontowość obejmuje Gmail, Microsoft 365 / Outlook.com, Exchange on-premises i dowolny IMAP/SMTP.
Stan EWS (weryfikacja 2026-09-29, Microsoft Learn „Deprecation of Exchange Web Services in Exchange
Online”, Exchange Team Blog 4492361): od **1.10.2026** EWS w Exchange Online jest domyślnie
wyłączony (`EWSEnabled=False`, wyjątek przez listę AppID), od **1.04.2027** wyłączony trwale.
EWS dotyczy więc wyłącznie Exchange Server on-premises.

## Rozważone warianty

| Kryterium | Synchronizacja w usłudze serwerowej | Synchronizacja w każdym kliencie |
|---|---|---|
| Web (przeglądarka nie ma TCP prowadzi do IMAP) | działa | niemożliwe bez proxy |
| Przechowywanie tokenów OAuth | jedno miejsce, szyfrowanie kopertowe (KEK w KMS/pliku, DEK per konto) | na każdym urządzeniu, w keychainie |
| Push | IMAP IDLE / Graph change notifications / Gmail `users.watch` (Pub/Sub) w jednym miejscu | per urządzenie, bateria |
| Prywatność | serwer widzi treść kont zewnętrznych w pamięci (bez utrwalania treści) | treść tylko na urządzeniu |
| Weryfikacja aplikacji Google (CASA) | jedna aplikacja serwerowa | ta sama wymagana |

## Decyzja

- Usługa `connector` w `serwer/apps/connector` (NestJS): adaptery `imap` (imapflow +
  nodemailer, autokonfiguracja: Thunderbird autoconfig/ISPDB, SRV RFC 6186, MX heurystyka),
  `gmail` (Gmail API; XOAUTH2 dla IMAP jako rezerwa), `microsoft-graph` (Graph `/me/messages`,
  delta query, subskrypcje), `ews` (Exchange on-premises, SOAP 2016 SP1).
- Treść wiadomości kont zewnętrznych nie jest utrwalana na serwerze — tylko metadane
  synchronizacji (kursory, UIDVALIDITY, deltaLink) i cache nagłówków w Valkey z TTL.
- Klienci widzą konta zewnętrzne przez to samo API domenowe (`packages/domain` prowadzi do `MailSource`),
  Unified Inbox scala źródła po stronie klienta.
- Tokeny: szyfrowanie AES-256-GCM, klucz danych per konto, klucz nadrzędny z `CONNECTOR_KEK`
  (w production z menedżera sekretów); odświeżanie z wyprzedzeniem 5 min; `invalid_grant` prowadzi do
  stan `reauth_required` i powiadomienie.

## Konsekwencje

Testy kontraktowe Graph i Gmail na nagranych odpowiedziach; testy na żywych kontach prowadzi do `docs/architecture/nexus/blokady.md`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
