<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0022-samoobsluga-mailboxes.md -->
<!-- Responsibility:   Documents 0022-samoobsluga-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0022: Samoobsługowe zakładanie skrzynek (Account Center)

- Status: zastąpiona w części zakładania skrzynki osobistej: skrzynkę zakłada Nexus Home razem z kontem (decyzje właściciela z 12.10.2026: konto zaczyna się w Nexus Home, skrzynki nie zakłada się osobno; ADR-0100 i ADR-0104 — serwer, ADR-0105 — Account Center); adres logowania i tokeny zmienione przez ADR-0031 (pierwsza skrzynka konta Home w płaszczyźnie sterowania).
- Data: 2026-09-30

## Kontekst

Faza Account Center wymaga ścieżki: konto Nexus prowadzi do wybór nazwy i domeny prowadzi do dostępność na żywo prowadzi do skrzynka na serwerze prowadzi do
przejście do Nexus Mail z sesją OIDC. Płaszczyzna sterowania ma już walidację adresów (RFC 5321, nazwy
zarezerwowane, homoglify, karencja) i endpointy `/v1/mailboxes` dostępne wyłącznie dla usług
(`mail:admin`). Stalwart weryfikuje tokeny Nexus Accounts w katalogu OIDC po oświadczeniu `email`,
a skrzynka musi istnieć przed pierwszym logowaniem (test kontraktu `oidc-directory.test.ts`).

## Decyzja

1. Account Center (Next.js, port 13101) działa jak webmail: BFF z sesją po stronie serwera (ADR-0021),
   token dla zasobu `urn:nexus:control-plane` z zakresem `mailboxes`.
2. Płaszczyzna sterowania dostaje trasy użytkownika `/v1/me/mailboxes` (lista, dostępność, utworzenie)
   chronione tokenem z zakresem `mailboxes`; właściciel = `sub` tokenu. Limity: liczba skrzynek na konto,
   niższy limit dla kont młodszych niż 7 dni, limity per IP i urządzenie w Valkey; domeny dostępne dla
   użytkowników pochodzą z konfiguracji.
3. Adres skrzynki jest adresem logowania do poczty: Nexus Accounts zapisuje go jako `mail_address`
   konta, a oświadczenie `email` tokenu dla zasobu `urn:nexus:mail` niesie adres skrzynki (nie adres
   kontaktowy), zgodnie z `claimUsername: email` katalogu OIDC Stalwarta.
4. Po utworzeniu skrzynki Account Center przekierowuje do webmaila; sesja SSO Nexus Accounts sprawia,
   że logowanie przechodzi bez ponownego podawania hasła.

## Konsekwencje

- Użytkownik bez skrzynki nie dostaje tokenu poczty z adresem w domenie pocztowej — webmail kieruje go
  do Account Center.
- Kontrola E2E fazy Account Center (rejestracja prowadzi do skrzynka prowadzi do wysyłka i odbiór w webmailu) korzysta z uprzęży `tests/e2e`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
