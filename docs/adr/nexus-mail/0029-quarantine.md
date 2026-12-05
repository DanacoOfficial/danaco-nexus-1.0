<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0029-quarantine.md -->
<!-- Responsibility:   Documents 0029-quarantine.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0029: Kwarantanna z podglądem nagłówków

Status: przyjęta, 2026-09-30

## Kontekst

Zlecenie (faza serwera poczty i faza panelu administratora) wymaga kwarantanny z podglądem w panelu administratora. Filtr spamu Stalwarta
0.16.24 oznacza wiadomość (`X-Spam-Status`, słowo kluczowe `$junk`) i przy wyniku ponad `scoreSpam`
umieszcza ją w folderze Junk skrzynki odbiorcy; wynik ponad `scoreReject` kończy się odrzuceniem w SMTP
(w stosie deweloperskim `scoreReject: 0`, czyli bez odrzucania). Stalwart nie ma osobnej, centralnej
kwarantanny administratora w wersji bez funkcji Enterprise. Administrator organizacji nie powinien czytać
cudzej poczty tylko dlatego, że filtr uznał ją za spam.

| Wariant | Zalety | Wady |
|---|---|---|
| Folder Junk skrzynki jako kwarantanna, podgląd tylko nagłówków (wybrany) | brak nowego magazynu, użytkownik nadal widzi swój spam, zwolnienie to przeniesienie w tej samej skrzynce | lista wymaga zapytań do każdej skrzynki organizacji |
| Centralna skrzynka kwarantanny (Sieve `redirect`) | jedna lista, prosty odczyt | poczta opuszcza skrzynkę odbiorcy, administrator ma pełną treść, zwolnienie wymaga ponownego doręczenia |
| Podgląd pełnej treści w portalu | wygodna ocena fałszywych alarmów | dostęp administratora do treści korespondencji, ryzyko XSS przy renderowaniu, sprzeczne z minimalizacją danych |

## Decyzja

- Kwarantanną organizacji są foldery z rolą `junk` (RFC 8621) skrzynek w domenach organizacji.
- Płaszczyzna sterowania: `GET /v1/organizations/{id}/quarantine?limit=` zwraca najnowsze wiadomości
  (identyfikator, skrzynka, nadawca, temat, `receivedAt`, wynik z nagłówka `X-Spam-Status` pobranego
  jako `header:X-Spam-Status:asText`). Właściwości treści (`bodyValues`, `preview`, części) nie są
  pobierane z serwera w ogóle.
- `POST …/quarantine/{mailboxId}/{emailId}/release` przenosi wiadomość do Inbox, zdejmuje `$junk`
  i ustawia `$notjunk`; `DELETE …/quarantine/{mailboxId}/{emailId}` ją usuwa. Obie operacje sprawdzają,
  że wiadomość nadal leży w Junk, a skrzynka należy do organizacji.
- Skrzynka objęta legal hold: usunięcie jest odrzucane (409 `legal-hold`), zwolnienie jest dozwolone.
- Odczyt listy, zwolnienie i usunięcie trafiają do audytu płaszczyzny sterowania (liczby i identyfikatory,
  bez tematów i adresów); logi nie zawierają nagłówków wiadomości.
- Portal: `quarantine.read` (owner, admin, helpdesk, auditor), `quarantine.release` (owner, admin,
  helpdesk), nowe `quarantine.write` do usuwania (owner, admin). Zakładka „Kwarantanna” w `apps/admin`.

## Konsekwencje

- Nadawca i temat są danymi osobowymi widocznymi dla administratora; ograniczenie do nagłówków i audyt
  każdego odczytu to kompromis między obsługą fałszywych alarmów a poufnością korespondencji.
- Lista kosztuje trzy wywołania JMAP na skrzynkę; przy dużych organizacjach potrzebny będzie limit
  skrzynek na zapytanie albo stronicowanie.
- Wynik spamu jest dostępny tylko wtedy, gdy Stalwart dodał nagłówek `X-Spam-Status`; w przeciwnym razie
  portal pokazuje „—”.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
