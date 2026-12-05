<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0050-editor-html-tiptap.md -->
<!-- Responsibility:   Documents 0050-editor-html-tiptap.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0050. Edytor HTML wiadomości: TipTap

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Redaktor wiadomości potrzebuje formatowania (pogrubienie, listy, cytaty, łącza, tabele), obrazów w treści,
podpisu jako osobnego bloku oraz czyszczenia wklejanej treści z Worda i stron WWW. Wynik trafia do
wiadomości wysyłanej do cudzych programów pocztowych, więc musi być HTML-em, który da się oczyścić
(`sanitizeOutgoingHtml`) i zamienić na wersję tekstową (`htmlToText`).

## Rozważone warianty

| Kryterium | TipTap 3 (ProseMirror) | Lexical | Quill 2 | Własny `contenteditable` |
|---|---|---|---|---|
| Model dokumentu ze schematem | tak, rozszerzalny (własny węzeł podpisu) | tak | delty, słabszy schemat | brak |
| Tabele, obrazy, łącza | rozszerzenia oficjalne | częściowo, własne węzły | tabele przez wtyczki | do napisania |
| Czyszczenie wklejania | reguły parsowania schematu | ręcznie | ograniczone | ręcznie, kruche |
| Dostępność (role, klawiatura) | edytowalny obszar `contenteditable`, pełna kontrola nad paskiem | dobra | średnia | do napisania |
| Licencja | MIT (rdzeń i rozszerzenia użyte tutaj) | MIT | BSD | — |
| Koszt utrzymania | średni | średni | niski, ale ślepa uliczka dla tabel | wysoki |

## Decyzja

TipTap 3.31.4. Pasek narzędzi, okno łącza i etykiety są własne (i18n pl/en, role ARIA), biblioteka
dostarcza tylko model i obsługę edycji. Podpis tożsamości to osobny węzeł, który można wymienić po
zmianie nadawcy bez ruszania treści. Obrazy wklejone lub wstawione z dysku są w edytorze adresami
`data:`; przy wysyłce zamieniane na części `cid:` (`multipart/related`) po wgraniu bloba (`Blob/upload`).
Wynik zawsze przechodzi przez `sanitizeOutgoingHtml`, a wersja tekstowa powstaje z `htmlToText`.

## Konsekwencje

- Biblioteka wchodzi do paczki aplikacji web razem z oknem pisania; podział na ładowany osobno fragment nie jest zrobiony.
- Testy komponentu podstawiają atrapę edytora; zachowanie samej biblioteki nie jest tu powielane.
- Zmiana biblioteki dotyka jednego pliku (`rich-editor.tsx`) i funkcji z `packages/domain/src/editor-html.ts`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
