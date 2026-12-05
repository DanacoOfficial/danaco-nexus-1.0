<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0075-directories-texts-app.md -->
<!-- Responsibility:   Documents 0075-directories-texts-app.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0075: Katalogi tekstów aplikacji — własne w web i panelach, wspólny pakiet w aplikacjach natywnych

- Status: zastąpiona przez ADR-0088 w części dotyczącej Account Center i panelu administratora (decyzja koordynatora 15; ADR-0075 był decyzją wykonawcy, nie właściciela); webmail zostaje przy własnym katalogu do rozstrzygnięcia w zakresie klientów
- Data: 2026-10-11
- Dotyczy: `aplikacja/apps/web/src/i18n`, `aplikacja/apps/account-center/src/i18n`, `aplikacja/apps/admin/src/i18n`, `aplikacja/packages/i18n`
- Uzupełnia: ADR-0006 (aplikacje natywne)

## Kontekst

Pakiet `@nexus-mail/i18n` (tłumacz, liczba mnoga, formatowanie, `componentLabels`) obsługuje aplikacje natywne (`desktop`, `mobile`) i `client-core`.
Webmail, Account Center i portal administratora mają własne, ściśle typowane katalogi (`messages.ts` z kluczem `MessageKey` i testem zgodności pl/en),
renderowane po stronie serwera Next.js z językiem z nagłówka `Accept-Language` i wyborem osoby.

## Rozważone warianty

| Kryterium | A. Wszystkie aplikacje na `@nexus-mail/i18n` | B. Podział: web i panele własne katalogi, natywne wspólny pakiet |
|---|---|---|
| Ryzyko zmiany | wysokie: przepisanie wszystkich katalogów trzech aplikacji, pętla wyboru języka w renderowaniu serwerowym | brak zmian w działającym kodzie |
| Typowanie | trzeba odtworzyć kontrolę brakujących kluczy | zachowana (`MessageKey`, test pl/en) |
| Powtórzenia | wspólne formaty i liczba mnoga w jednym miejscu | formatowanie dat i liczby mnogiej w web korzysta z `Intl`, więc nie powtarza logiki pakietu |
| Komponenty systemu projektowego | `componentLabels` z pakietu | komponenty przyjmują `labels`; aplikacja składa je z własnego katalogu (przykład: `ThemeSwitcher`, `DnsRecords`) |

## Decyzja

Wybrany wariant: podział na własne katalogi i wspólny pakiet. Web, Account Center i portal administratora zostają przy własnych katalogach `src/i18n`; aplikacje natywne i `client-core` używają
`@nexus-mail/i18n`. Komponenty systemu projektowego nie zawierają tekstów, tylko `labels`. Przejście web na wspólny pakiet jest możliwe później,
osobnym ADR, gdy powstanie potrzeba wspólnych tekstów między web a natywnymi (na przykład szablony wiadomości).

## Skutki

- Nowy tekst w web lub panelu: klucz w obu językach w katalogu aplikacji (test zgodności pl/en przechodzi tylko z kompletem).
- Komunikaty techniczne serwera nie trafiają do interfejsu: aplikacja pokazuje klucz tekstu, a szczegóły zostają w dzienniku.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
