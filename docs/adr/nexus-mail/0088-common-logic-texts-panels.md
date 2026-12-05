<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0088-common-logic-texts-panels.md -->
<!-- Responsibility:   Documents 0088-common-logic-texts-panels.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0088: Wspólna logika tekstów w Account Center i panelu administratora

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/apps/account-center/src/i18n`, `aplikacja/apps/admin/src/i18n`, `aplikacja/packages/i18n/src/text.ts`
- Zastępuje: ADR-0075

## Kontekst

Zlecenie (faza marki, struktura monorepo) wymienia pakiet `i18n` wśród pakietów wspólnych klientów. ADR-0075 zostawił Account Center
i panel administratora przy własnych katalogach tekstów razem z własnymi kopiami logiki: wyboru języka z `Accept-Language`, wstawiania parametrów
i formatowania liczb. Skutki: dwie identyczne funkcje `fill` i `localeFromLanguage`, wybór języka po pierwszej literze nagłówka (odrzucał
`de, en;q=0.8`), brak odmiany polskich liczebników („wygasa za 1 dni”) i jednostki wpisane w komponentach („KB”, „GB”, „min”).
ADR-0075 nie był decyzją właściciela; wymaganie pozostaje w mocy. Decyzja koordynatora z 11.10.2026 (nr 15) przyjmuje wspólny pakiet.

## Rozważone warianty

| Kryterium | A. Panele z własną logiką (ADR-0075) | B. Pełne przejście paneli na `createTranslator` | C. Wspólna logika w pakiecie, typowane katalogi kluczy w aplikacjach |
|---|---|---|---|
| Zgodność ze zleceniem (wspólny pakiet) | nie | tak | tak |
| Zmiana w kodzie komponentów | brak | każdy `t.klucz` przepisany na wywołanie funkcji (setki miejsc) | tylko miejsca z liczbą, rozmiarem i czasem |
| Kontrola brakujących kluczy pl i en | typy aplikacji | trzeba odtworzyć dla kluczy aplikacji | zachowana (typy aplikacji) |
| Odmiana liczebników i formaty | brak | tak | tak (`countText`, `formatSize`, `formatDuration`) |
| Ryzyko | utrwalone błędy | wysokie | niskie |

## Decyzja

Wybrany wariant: wspólna logika w pakiecie i typowane katalogi kluczy w aplikacjach.

1. Pakiet `@nexus-mail/i18n` udostępnia `localeFromAcceptLanguage` (kolejność według `q`, nieobsługiwane tagi pomijane, polski jako wartość domyślna),
   `formatText` (parametry z formatowaniem liczb dla języka), `countText` (forma według reguł języka, `{count}` w tekście), `formatSize` i `formatDuration`.
2. Aplikacje zostają przy własnych typowanych katalogach `pl` i `en` o identycznych kluczach. Tekst z parametrami czyta się przez `format(t, klucz, parametry)`,
   tekst zależny od liczby przez `count(t, klucz, liczba)`; oba odczytują język z katalogu zwróconego przez `messages(język)`.
3. Teksty zależne od liczby nie leżą w katalogu kluczy jako łańcuchy, tylko jako formy (`one`, `few`, `many`, `other`) obok niego; typ kluczy liczebnikowych
   jest zamknięty (`CountKey`), więc użycie klucza bez odmiany nie przejdzie kompilacji.
4. Panele nie mają własnych funkcji `fill` ani `localeFromLanguage`.

## Konsekwencje

- Zależność `@nexus-mail/i18n` w `package.json` obu aplikacji wymaga uzupełnienia `aplikacja/pnpm-lock.yaml` (wykonuje zespół klientów).
- Webmail zostaje przy własnym katalogu (zakres klientów); jego przejście na tę samą logikę jest możliwe bez zmiany kluczy.
- Nowy tekst z liczbą w panelu: formy pl i en w `counts` danej aplikacji i test odmiany dla 1, 2, 5 i 22.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
