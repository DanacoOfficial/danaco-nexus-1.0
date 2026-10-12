# ADR-0071: Brak opłaty subskrypcji a dane Sync

- Status: zaakceptowana w części decyzji 36 (dane po 30 dniach usuwane, konto zostaje); odczytanie zakresu danych Sync
  jest interpretacją do potwierdzenia przez właściciela
- Data: 2026-10-12
- Powiązane: ADR-0043, ADR-0051, ADR-0062; rejestr decyzji 19, 20, 21, 36

## Kontekst
Decyzja 36: po braku opłaty dane konta są zachowane 30 dni; do 30. dnia można opłacić zaległość; po 30 dniach dane są
usuwane, a konto zostaje i przechodzi na plan bezpłatny. Home ma wysyłać aplikacjom zdarzenie „dane ponad plan bezpłatny
do usunięcia”. Pytanie dla Nexus One: które dane Sync wymagają planu płatnego.

## Odczytanie cennika i umowy
- Plan `free` w katalogu Home zawiera „Przeglądarkę Nexus One z synchronizacją zakładek i haseł”
  (`NH/backend/nexus_home/platnosci/plany.py`, wiersz planu `free`); limit `synchronizacja` w umowie kont (`LimityPlanu`)
  dotyczy synchronizacji plików z komputerem (Nexus Cloud), nie protokołu Chromium Sync
  (`sync/packages/service-kit/src/plans.ts`, komentarz przy `PlanLimits`).
- Sync nie odrzuca żadnego żądania według planu (ADR-0062): zakładki, hasła, historia, karty, kolekcje, przestrzenie
  robocze i rozszerzenia działają i zajmują miejsce tak samo na planie `free` (`przestrzen_mb` liczy pliki Nexusa, nie
  dane Sync).
- Kopia profilu z panelu Cloud (ADR-0055) to plik w plikach konta, więc podlega zdarzeniu po stronie Nexusa.

## Decyzja
Żadne dane Sync konta nie wymagają planu płatnego, więc zdarzenie „dane ponad plan bezpłatny do usunięcia” nie usuwa
w Nexus One nic: konto, sesje i dane Sync zostają (konto przechodzi na plan bezpłatny, a przeglądarka dalej synchronizuje).
Sync nie dostaje punktu do tego zdarzenia, bo byłby atrapą bez skutku. Przy zmianie cennika (np. limit liczby elementów
Sync w planie `free`) dodaje się wewnętrzny punkt `POST /wewnetrzne/konta/{sub}/dane-ponad-plan/usun` i kolejkę po
stronie Home, analogicznie do ADR-0070, a usuwanie ogranicza się do danych ponad limit planu bezpłatnego.

## Odbiornik zdarzeń konta w Sync (uzupełnienie 12.10.2026)
Home wysyła zdarzenia konta (`ZdarzenieKonta` w umowie kont; pole `zdarzenie`, nie `typ`) także do Sync:
`POST /wewnetrzne/zdarzenia-konta`, nagłówek `X-Nexus-Sekret`, osobny sekret tej aplikacji (plik Home `sekrety/zdarzenia-sync`, w Sync
`ZDARZENIA_KONTA_SEKRET_FILE`, w stosie `ZDARZENIA_KONTA_SEKRET_PLIK`), nie wspólny sekret pozostałych tras wewnętrznych
(`NEXUS_ONE_SYNC_SEKRET_FILE`, nagłówek `X-Nexus-One-Sekret`); porównanie stałoczasowe, sekret jednej trasy nie otwiera drugiej. Odbiornik jest w `InternalController` serwera Sync
(`sync/apps/api/src/sync/internal.controller.ts`, schemat `account-events.ts`):
- zły lub brakujący sekret: 401 przed sprawdzeniem treści; nieprawidłowa treść (nieznane zdarzenie, `sub` nie-UUID,
  brak `plan_docelowy` i `limity` przy `dane_ponad_plan_do_usuniecia`): 422;
- `konto_usuniete`: to samo co `POST /wewnetrzne/konta/{sub}/usun` (ADR-0070), 204, także przy powtórzeniu i dla nieznanego `sub`;
- `dane_ponad_plan_do_usuniecia`: 200 `{ "wykonano": false }` — zdarzenie dostarczone, dane Sync zostają (mieszczą się
  w planie bezpłatnym), Home nie ponawia.
Home traktuje 400, 404, 410 i 422 jako odmowę trwałą (kończy ponawianie), a 401 i 403 jako błąd sekretu do ponowienia, dlatego odbiornik
nie sprawdza formatu pól, których nie używa (np. `czas`), i odpowiada 422 tylko na treść, która łamie umowę.
Trasa jest wewnętrzna: brama odpowiada 404 na `/nexus-one2/konto/wewnetrzne/*` i `/nexus-one2/sync/wewnetrzne/*`
(`platforma/caddy/00-nexus-wspolne.caddy:44-56`), więc adres dla Home to pętla zwrotna serwera Sync
(`NEXUS_HOME_SYNC_URL`, port Sync stosu). Brama usuwa dziś z żądań tylko nagłówek `X-Nexus-One-Sekret`; usunięcie także
`X-Nexus-Sekret` jest zadaniem W7 (obrona w głąb, bo trasa i tak jest zablokowana).

## Konsekwencje
- Umowa zdarzeń (W6 i W7) powinna wymieniać Nexus One Sync jako odbiorcę „bez skutku”, a pliki w Nexusie jako dane
  usuwane po 30 dniach.
- Pozycja 21 (w przeglądarce działają tylko aktywne plany płatne) pozostaje czytana jak w ADR-0062: bramka planu to 402
  w API Nexusa, nie dostęp do Sync.
- Do potwierdzenia przez właściciela: że dane Sync na planie bezpłatnym zostają także po 30 dniach braku opłaty.
