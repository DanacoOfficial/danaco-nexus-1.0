<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0053-rules-sieve-v2-and-autoresponder.md -->
<!-- Responsibility:   Documents 0053-rules-sieve-v2-and-autoresponder.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0053. Reguły Sieve z wieloma warunkami i autoresponder wewnętrzny/zewnętrzny

| | |
|---|---|
| **Status** | przyjęta (uzupełnia ADR-0003) |
| **Data** | 2026-10-11 |

## Kontekst

ADR-0003 przyjął regułę z jednym warunkiem. Użytkownicy potrzebują kilku warunków z operatorem „wszystkie
albo dowolny”, wyjątków, kolejności, okna dat i różnej odpowiedzi nieobecności dla nadawców z własnej
domeny i z zewnątrz. Odpowiedź ma działać także wtedy, gdy nikt nie jest zalogowany.

## Rozważone warianty

| Kryterium | Model strukturalny w komentarzu skryptu, Sieve generowany | Edycja surowego Sieve | Własny silnik reguł w kliencie |
|---|---|---|---|
| Działa bez otwartej aplikacji | tak (serwer) | tak | nie |
| Odczyt reguł do edytora bez parsowania Sieve | tak (JSON w pierwszej linii) | nie | tak |
| Zgodność z innymi klientami | skrypt ManageSieve zwykły | tak | nie |
| Ryzyko rozjazdu modelu i skryptu | niskie: skrypt powstaje z modelu | brak modelu | brak skryptu |

## Decyzja

- Model reguły (`packages/domain/src/sieve.ts`): warunki (`from`, `to`, `cc`, `subject`, `body`,
  dowolny nagłówek, rozmiar, domena nadawcy; negacja), `match: all|any`, wyjątki, akcje (przenieś,
  kopiuj, oflaguj, oznacz jako przeczytane, etykieta, przekaż, odrzuć, odeślij z komunikatem,
  odpowiedź nieobecności), `stop`, okno `activeFrom`/`activeTo`.
- Skrypt zapisuje reguły jako JSON w komentarzu `# nexus-rules` w pierwszej linii, a reszta to Sieve
  wygenerowany z modelu. Skrypt z poprzedniej wersji (jeden warunek) jest przy odczycie przekształcany.
- Akcje ustawiające flagi i etykiety wykonują się przed `fileinto`, aby miały zastosowanie do wiadomości
  w docelowym folderze. Etykieta to słowo kluczowe `$label-<id>` (ADR-0051).
- Autoresponder to dwie reguły „zarządzane” (`managed: 'vacation'`) rozróżniane warunkiem domeny
  nadawcy z negacją. Edytor reguł ich nie pokazuje, a panel nieobecności je tworzy i usuwa.
- Podgląd reguł w kliencie (`ruleMatches`) pozwala sprawdzić regułę na przykładowej wiadomości przed zapisem;
  to symulacja i nie zastępuje serwera.

## Konsekwencje

- Obsługa `vacation`, `editheader` i `imap4flags` w Stalwarcie dla pełnego zestawu akcji nie została
  potwierdzona uruchomieniem w tej pracy; do sprawdzenia na serwerze testowym przed wydaniem.
- Edycja skryptu w innym kliencie ManageSieve może usunąć komentarz z modelem; wtedy edytor pokazuje pustą listę.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
