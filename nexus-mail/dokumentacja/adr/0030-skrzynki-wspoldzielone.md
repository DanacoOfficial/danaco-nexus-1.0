# ADR-0030: Skrzynki współdzielone organizacji

Status: przyjęta, 2026-09-30

## Kontekst

Zlecenie (faza panelu administratora) wymaga, by administrator organizacji zarządzał skrzynkami współdzielonymi: adresem
w rodzaju `biuro@firma.pl`, z którego korzysta kilka osób. Stalwart 0.16.24 ma konta grupowe
(`x:Account` z `@type: Group`) oraz listy ACL folderów (RFC 4314), udostępniane w JMAP jako właściwość
`shareWith` obiektu `Mailbox`; webmail już otwiera skrzynki udostępnione innemu kontu
(`tests/e2e/shared-mailbox.spec.ts`). Portal odrzucał dotąd skrzynki bez właściciela (`ownedMailbox`
w `admin-api`), bo operacje na skrzynce wyznaczają organizację z właściciela.

| Wariant | Zalety | Wady |
|---|---|---|
| Konto grupowe + `shareWith` na każdym folderze, nadania w tabeli płaszczyzny sterowania (wybrany) | dwa poziomy praw (odczyt, odczyt i wysyłka), lista członków bez odpytywania serwera, organizacja z domeny skrzynki | foldery założone później nie dziedziczą praw |
| Członkostwo w grupie (`memberGroupIds`) | jedno pole na koncie użytkownika, nowe foldery objęte | tylko pełny dostęp, zmiana wymaga przepisania wszystkich grup użytkownika |
| Lista dystrybucyjna (`x:MailingList`) | już obsługiwana w portalu | brak wspólnej skrzynki i wysyłki jako adres |

## Decyzja

- Skrzynka współdzielona to konto grupowe Stalwarta bez hasła i bez właściciela; w tabeli `mailboxes`
  płaszczyzny sterowania ma `kind = 'shared'` i `owner_subject = NULL`. Organizację wyznacza domena
  skrzynki (`domains.organization_id`), nie ścieżka żądania.
- Zakładanie (`POST /v1/organizations/{id}/shared-mailboxes`) tylko w zweryfikowanej domenie tej
  organizacji; domena innej organizacji odpowiada 404 jak nieistniejąca. Obowiązują reguły składni
  adresu i rezerwacja adresów po usunięciu. Nazwy ról z listy zastrzeżonej (`biuro`, `kontakt`, `abuse`…)
  są dozwolone w domenach klienta (`kind = 'customer'`), w domenach systemowych nie. Skrzynka nie trafia
  na listę okresu próbnego nowych kont.
- Prawa: `read` = `mayReadItems`, `maySetSeen`, `maySetKeywords`; `read-send` = dodatkowo `mayAddItems`,
  `mayRemoveItems`, `maySubmit`. Nadanie (`PUT …/{mailboxId}/members` z adresem i prawami) ustawia
  `shareWith/{accountId członka}` na każdym folderze konta grupowego (`Mailbox/get` + `Mailbox/set`,
  capability `urn:ietf:params:jmap:mail:share`) i zapisuje wiersz w `shared_mailbox_grants`. Członkiem może
  być tylko skrzynka użytkownika (`kind = 'user'`) w domenie tej samej organizacji. Konto bez folderów
  jest odrzucane (409), żeby nie zapisać nadania, które niczego nie udostępnia.
- Odebranie (`DELETE …/members/{memberId}`) ustawia `shareWith/{id}` na `null`; usunięcie skrzynki
  (`DELETE …/{mailboxId}`) idzie ścieżką zwykłego usuwania (409 pod legal hold, adres zarezerwowany),
  a klucze obce `ON DELETE CASCADE` usuwają nadania, także przy usunięciu skrzynki członka.
- Audyt płaszczyzny sterowania: `organization.shared.create|grant|revoke|delete` z identyfikatorami
  i prawami; `mailbox.create` z `kind: 'shared'`.
- Portal (`admin-api`): lista wymaga `mailboxes.read`, każda zmiana istniejącego `shared.write`
  (owner, admin). Helpdesk i audytor widzą listę, nie zmieniają jej; odmowy trafiają do audytu portalu.
  Zakładka „Skrzynki współdzielone” w `apps/admin`, teksty pl/en.
- Limit, legal hold i blokada wysyłki skrzynki współdzielonej nie są jeszcze operacjami portalu
  (`ownedMailbox` nadal wymaga właściciela); zarządza nimi operator platformy.

## Konsekwencje

- Folder utworzony w skrzynce współdzielonej po nadaniu nie ma praw członków; ponowne nadanie
  (ten sam `PUT`) je uzupełnia. Trzeba to opisać administratorom (dokumentacja/operations.md).
- Wysyłka „jako” skrzynka wymaga po stronie klienta tożsamości (`Identity`) w koncie współdzielonym;
  `maySubmit` jest warunkiem koniecznym, ale zachowanie Stalwarta 0.16.24 przy wysyłce przez członka
  nie zostało sprawdzone na żywym serwerze.
- Nadania w tabeli mogą rozjechać się z ACL serwera, gdy ktoś zmieni `shareWith` poza portalem;
  źródłem prawdy dla dostępu jest serwer poczty, tabela służy do listy i audytu.
