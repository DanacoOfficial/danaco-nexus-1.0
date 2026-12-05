<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md -->
<!-- Responsibility:   Documents 0082-encryption-mail-on-zyczenie-people.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0082: Szyfrowanie poczty w spoczynku kluczem osoby (opcja Stalwarta)

- Status: przyjęta; decyzja właściciela z 12.10.2026: bez szyfrowania dysku serwera, zostaje szyfrowanie poczty na życzenie osoby
- Data: 2026-10-11 (uzupełniona 2026-10-12)
- Uzupełnia: ADR-0011
- Dotyczy: `serwer/packages/stalwart-plan` (`Email.encryptAtRest`, pole `encryptionAtRest`), `serwer/stalwart/environments/host-production.json`

## Kontekst

ADR-0011 przewidywał dwie warstwy: szyfrowanie dysków (LUKS lub dostawca) oraz opcjonalne `encryptionAtRest` Stalwarta per konto. Szyfrowanie dysku było decyzją otwartą
właściciela. Właściciel rozstrzygnął ją 12.10.2026: dysk serwera nie jest szyfrowany. Kopii zapasowych też nie ma (ADR-0034).

## Rozważone warianty

| Kryterium | Szyfrowanie dysków | Opcja Stalwarta (klucz publiczny osoby) | Brak szyfrowania |
|---|---|---|---|
| Chroni przed odczytem nośnika | tak | tak (tylko wiadomości osób, które włączyły) | nie |
| Chroni przed administratorem serwera | nie | tak, dla wiadomości zaszyfrowanych | nie |
| Wyszukiwanie po stronie serwera | tak | nie dla zaszyfrowanych wiadomości | tak |
| Wybór właściciela z 12.10.2026 | odrzucone | przyjęte | odrzucone jako jedyna ochrona |

## Decyzja

1. Dysk serwera nie jest szyfrowany (ani LUKS, ani szyfrowanie dostawcy). Dokumentacja nie twierdzi, że magazyn poczty jest szyfrowany.
2. Plan serwera ustawia `Email.encryptAtRest: true` (pole `encryptionAtRest`, w kontenerze `ENCRYPTION_AT_REST`, domyślnie włączone): osoba może zapisać klucz publiczny
   OpenPGP lub S/MIME i wtedy jej nowe wiadomości są szyfrowane w spoczynku. Ustawienie samo niczego nie szyfruje; bez klucza osoby poczta leży jak dotąd.

## Konsekwencje

- Ochrona przed odczytem nośnika dotyczy wyłącznie poczty osób, które włączyły szyfrowanie kluczem własnym; reszta poczty leży bez szyfrowania.
- Wiadomości zaszyfrowanych kluczem osoby serwer nie przeszuka; wyszukiwanie dla nich działa w kliencie (ADR-0011).
- Interfejs wyboru klucza należy do zakresu klientów.
- Nazwa pola `Email.encryptAtRest` nie została potwierdzona na serwerze (rejestr blokad).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
