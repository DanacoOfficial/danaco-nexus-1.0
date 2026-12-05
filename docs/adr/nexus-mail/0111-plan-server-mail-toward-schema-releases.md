<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0111-plan-server-mail-toward-schema-releases.md -->
<!-- Responsibility:   Documents 0111-plan-server-mail-toward-schema-releases.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0111: Plan serwera poczty i klient zarządzania sprawdzone ze schematem Stalwarta 0.16.24

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `serwer/packages/stalwart-plan`, `serwer/packages/stalwart-client`, `serwer/stalwart/environments/host-production.json`, `docs/architecture/nexus/blokady.md`
- Uzupełnia: ADR-0033, ADR-0081, ADR-0082, ADR-0083, ADR-0093 (nazwy pól, które do tej pory czekały na potwierdzenie)

## Kontekst

Plan hosta i generator planu dla stosów z kontenerami używają obiektów i pól, których nazwy nie były potwierdzone na schemacie serwera (`Http.useXForwarded`, `Email.encryptAtRest`,
`MtaTlsStrategy`, `MtaRoute`, zdarzenia `auth.*` i `security.*`, pieczętowanie ARC, wersje TLS, progi blokad po nieudanych logowaniach). Wpis w rejestrze blokad odsyłał do próby
na żywym serwerze. Serwer poczty hosta (0.16.24) jest uruchomiony, ale jego interfejs `/api/schema` wymaga klucza API, więc zamiast niego użyto schematu opublikowanego z wydaniem.

## Rozważone warianty

| Kryterium | Próba na żywym serwerze hosta | Schemat z wydania 0.16.24 (wybrany) | Brak potwierdzenia |
|---|---|---|---|
| Wymaga klucza API i sesji z uprawnieniami | tak | nie | nie |
| Obejmuje nazwy obiektów, pól, wariantów i wartości wyliczeń | tak | tak | nie |
| Obejmuje zachowanie serwera przy nakładaniu | tak | nie | nie |
| Można powtórzyć bez dostępu do hosta | nie | tak | nie |

## Decyzja

1. Wzorcem jest plik `resources/schema/schema.json.gz` z tagu `v0.16.24` repozytorium Stalwarta; jego suma SHA-256 zgadza się z opublikowaną w `schema.json.sha256` tego tagu.
   Niezmodyfikowane wydanie 0.16.24 jest też uruchomione w obrazie stagingu (`stalwart-init`), w którego pliku wykonywalnym występują te same nazwy.
2. Plan hosta (`konfiguracja-start.ndjson`, `konfiguracja.ndjson` w repozytorium Nexusa) i plan wygenerowany dla stosu z przekaźnikiem, resolverem własnym, kluczami DKIM, milterem
   antywirusa, rozgrzewaniem i zaufanymi sieciami przeszły kontrolę `plan.py sprawdz --schemat`: wszystkie obiekty, pola, warianty i wartości wyliczeń istnieją, a typy i kodowanie zbiorów
   i list są zgodne. Zdarzenia webhooka (`auth.failed`, `auth.too-many-attempts`, `security.authentication-ban`, `security.abuse-ban`, `security.scan-ban` i pozostałe) są wartościami wyliczenia `EventType`.
3. Ciała wywołań klienta zarządzania (domena, konto, grupa, aliasy, ograniczenia, lista dystrybucyjna, hasło aplikacji, klucz wyszukiwania, klucze DKIM, `DataRetention`) przeszły
   to samo sprawdzenie; nazwy uprawnień zawieszenia (20) i blokady prawnej (5) należą do wyliczenia `Permission`. Klucze danych zdarzeń czytane z webhooka (`queueId`, `messageId`, `from`, `to`,
   `hostname`, `remoteIp`, `accountName`, `listenerId`, `code`, `result`, `reason`) są nazwami kluczy zdarzeń serwera (wyliczenie `Key` w źródłach 0.16.24, zapis camelCase).
4. Wnioski ze schematu:

| Sprawa | Ustalenie |
|---|---|
| `Http.useXForwarded`, `Email.encryptAtRest`, `MtaTlsStrategy`, `MtaRoute` | istnieją; `Email.encryptAtRest` to opcja szyfrowania kluczem publicznym osoby, nie szyfrowanie magazynu |
| `Domain.directoryId` | pole Enterprise: wydanie bez licencji SEL ignoruje je przy logowaniu i używa katalogu domyślnego (`Authentication.directoryId`), który plan ustawia (ADR-0008, ADR-0032); wartość `null` dla domen wewnętrznych jest dozwolona |
| pieczętowanie ARC | w schemacie nie ma obiektu pieczętowania, jest tylko `SenderAuth.arcVerify`; nie ma go też w wydaniu 0.16.26 z 11.10.2026 (schemat obu wydań ma te same obiekty i pola co 0.16.24); Nexus Mail weryfikuje ARC i go nie pieczętuje (ADR-0033), więc ta część wymagania zależy od wydania serwera poczty z pieczętowaniem |
| wersje TLS | `NetworkListener.tlsDisableProtocols` przyjmuje wyłącznie `tls12` i `tls13`; serwer jest zbudowany na bibliotece rustls, która nie obsługuje starszych wersji, więc „TLS 1.2 lub nowszy” wynika z wydania i nie wymaga ustawienia |
| blokada po nieudanych logowaniach | `Security.authBanRate` domyślnie 100 niepowodzeń na dobę z jednego adresu; nadużycia (przekazywanie, błędni adresaci) 35 na dobę; skanowanie portów 30 na dobę; czas blokady nie jest ustawiony; ustawienia domyślne zostają |
| klasyfikator spamu (model FTRL z haszowaniem cech; ADR-0033 nazywa go klasyfikatorem Bayesa) | włączony domyślnie, uczy się z książki adresowej, odpowiedzi i pułapek, trenuje co 12 godzin po zebraniu co najmniej 100 próbek spamu i poczty prawdziwej |
| usunięte konta | `DataRetention.archiveDeletedAccountsFor` (Enterprise) puste: usunięcie jest bez archiwum |

5. Nie potwierdzono i zostaje w rejestrze blokad: zachowanie serwera przy pierwszym nałożeniu planu na host, odpytywanie list DNSBL (zestaw serwerów przychodzi z regułami `spam-filter` v3.0.2),
   przebieg JMAP push i pobranie `/api/schema` z działającego hosta kluczem API (`zastosuj.sh --sprawdz` robi to samo sprawdzenie na żywym serwerze).

## Konsekwencje

- Do chwili nałożenia planu na host rejestr blokad nie ma już wpisu o nazwach pól i obiektów, a tylko o zachowaniu na żywym serwerze.
- Kontrola `plan.py sprawdz --schemat` odrzuca dziś plany z `directoryId: null`, bo nie uwzględnia pola `nullable` typu `objectId` w `_typ_zgodny` (`nexus/deploy/poczta/plan.py`);
  zakres Nexusa musi to poprawić, zanim `zastosuj.sh --sprawdz` zadziała wobec schematu (zobacz raport rundy).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
