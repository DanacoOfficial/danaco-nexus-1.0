<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0107-panels-without-limits-sending-acceptance-and-allocation.md -->
<!-- Responsibility:   Documents 0107-panels-without-limits-sending-acceptance-and-allocation.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0107: Panele bez limitów wysyłki, odbioru i przydziału zależnych od planu

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/admin`, `aplikacja/apps/account-center`
- Zastępuje: ADR-0043 w części dotyczącej interfejsu (limity wysyłki organizacji i skrzynek w panelu administratora)
- Wynika z: decyzji właściciela z 12.10.2026 o poczcie bez limitów i o cenniku przestrzeni; po stronie serwera limity usunięto

## Kontekst

Decyzja właściciela z 12.10.2026: poczta e-mail jest bez limitów wysyłania i odbierania listów i bez limitów korzystania ze skrzynki — także w planie bezpłatnym. Przestrzeń wynika z planu konta
(cennik przestrzeni: Free 0, 100 MB, 1 GB, 2 GB), a plan wybiera się w Nexus Home. Panel administratora pokazywał i pozwalał edytować limity wysyłki organizacji i skrzynki oraz limit miejsca skrzynki;
Account Center pokazywał zajęte miejsce względem limitu.

## Decyzja

1. Z panelu administratora usunięte są: formularz „Limity wysyłki” w sekcji Zasady (odbiorcy na dobę, największa wiadomość, odbiorcy w wiadomości) i w karcie skrzynki, ustawianie
   i wyświetlanie limitu miejsca skrzynki oraz metody klienta i ścieżki proxy BFF (`limits`, `setLimits`, `mailboxLimits`, `setMailboxLimits`, `setQuota`).
2. Karta skrzynki w panelu i lista skrzynek w Account Center pokazują zajęte miejsce, bez limitu (`2,0 GB zajęte`). Przypisanie przestrzeni do planu jest sprawą Nexus Home.
3. Ustawienia organizacji niezależne od planu zostają: **retencja poczty** (liczba dni, puste = bez limitu czasu), **blokada prawna** i **wstrzymanie wysyłki skrzynki** (działania administracyjne
   na pojedynczej skrzynce, nie limity korzystania), role, domeny, grupy, skrzynki współdzielone.
4. Zostają techniczne ograniczenia ochronne bez związku z planem: limity prób dodawania i weryfikowania domen w Account Center (429 z `Retry-After`).

## Konsekwencje

- Interpretacja „przydziału zależnego od planu” jako także limitu miejsca skrzynki: jeśli właściciel chce nadal pokazywać zajęte miejsce względem przestrzeni planu, wystarczy przywrócić drugą liczbę
  w `MailboxList` i karcie skrzynki (pole `quotaBytes` odpowiedzi serwera nie zostało usunięte z kontraktu, tylko z typów paneli).
- Aktualizacja `operations.md` (rozdział o limitach wysyłki w portalu) i `architecture/data.md` (`sending_limits`) należy do części serwerowej razem z usunięciem limitów po stronie serwera.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
