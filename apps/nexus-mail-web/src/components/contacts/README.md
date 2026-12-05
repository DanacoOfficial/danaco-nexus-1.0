<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/components/contacts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kontakty w webmailu

## Cel

Moduł kontaktów (`#/contacts`): wyszukiwanie, grupy, katalog organizacji, edycja karty ze zdjęciem, import i eksport vCard lub CSV oraz scalanie duplikatów.

## Kto korzysta

Powłoka `../mail-app.tsx`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `contacts-page.tsx` | strona kontaktów: lista, wyszukiwanie, import i eksport | zespół (git) | tak |
| `contact-editor.tsx`, `contact-form.ts` | edycja karty i logika formularza | zespół (git) | tak |
| `contact-avatar.tsx`, `contact-photo.ts` | awatar i zdjęcie kontaktu | zespół (git) | tak |
| `group-dialog.tsx` | zakładanie i zmiana grup | zespół (git) | tak |
| `duplicates-dialog.tsx` | wskazanie i scalenie duplikatów | zespół (git) | tak |
| `*.test.tsx`, `*.test.ts` | testy obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
