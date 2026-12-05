<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0131-log-security-in-panel-admin.md -->
<!-- Responsibility:   Documents 0131-log-security-in-panel-admin.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0131: Dziennik bezpieczeństwa serwera poczty w panelu administratora

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/admin` (sekcja Audyt, proxy BFF, klient `admin-api`, teksty), `administracja/apps/admin-api` (trasa `GET /v1/platform/security-events`)
- Uzupełnia: ADR-0093 (dziennik bezpieczeństwa serwera poczty), ADR-0025 (role portalu)

## Kontekst

ADR-0093 wprowadził zapis zdarzeń bezpieczeństwa serwera poczty i trasę odczytu w `admin-api` dla ról platformy, a widok zostawił zakresowi paneli. Panel nie miał ani ścieżki w proxy,
ani metody klienta, ani sekcji, więc dziennik był dostępny tylko przez wywołanie API.

## Rozważone warianty

| Kryterium | A. Osobna karta sekcji | B. Trzeci blok sekcji Audyt |
|---|---|---|
| Spójność z audytem usług, który też jest tylko dla ról platformy | nie (kolejna karta widoczna dla wszystkich ról) | tak (ten sam układ: wyjaśnienie odmowy zamiast ukrycia) |
| Liczba kart w pionowej liście sekcji | rośnie do dwunastu | bez zmian |
| Zakres | dziennik osobno od śladu wiadomości | dziennik obok audytu operacji i usług |

## Decyzja

Wybrany wariant: trzeci blok sekcji Audyt.

1. W sekcji Audyt, pod audytem organizacji i audytem usług, jest blok „Dziennik bezpieczeństwa serwera poczty”: tabela zdarzeń (czas, zdarzenie, konto, adres sieciowy, protokół), wybór okresu (ostatnia doba, 7 dni, 30 dni), filtry po koncie i zdarzeniu oraz eksport CSV z polem szczegółów.
2. Okres wybiera osoba; interfejs liczy jego początek i pyta serwer parametrem `from`, bez własnego limitu poza 500 wpisami. Serwer zwraca zdarzenia w okresie retencji śladu wiadomości.
3. Nazwy zdarzeń (`auth.failed`, `auth.too-many-attempts`, `auth.error`) mają teksty w katalogu językowym; pozostałe zdarzenia dostają jedną ogólną nazwę, a surowy typ jest osobną kolumną eksportu CSV.
4. Proxy przepuszcza `GET platform/security-events` i nic poza tym; rola platformy jest rozstrzygana w `admin-api`, a odmowa jest wyjaśniona zdaniem w bloku, bez komunikatu o błędzie.

## Konsekwencje

- Nazwy pól zdarzeń Stalwarta (`remoteIp`, `accountName`, `protocol`) nie zostały potwierdzone na działającym serwerze (ADR-0093); brakujące pola panel pokazuje jako „—”.
- Okres dłuższy niż retencja daje tylko zdarzenia, które serwer jeszcze przechowuje.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
