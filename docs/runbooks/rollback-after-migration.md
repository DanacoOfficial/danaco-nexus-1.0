<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/rollback-after-migration.md -->
<!-- Responsibility:   Documents rollback-after-migration.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Cofnięcie wydania po migracji schematu

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Cofnięcie wydania po migracji schematu |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator wydań · autorzy migracji |
| **Przeznaczenie** | Mówi, co z cofnięcia kodu wynika dla każdej aplikacji, gdy nowa wersja zdążyła zmienić schemat bazy, i jaką regułę musi spełniać migracja, żeby cofnięcie było bezpieczne |
| **Zakres** | Nexus, Nexus Home, Nexus One, Nexus Mail: sposób zmiany schematu i skutek cofnięcia; reguła migracji; postępowanie po nieudanej promocji |
| **Poza zakresem** | polecenia wydań — [Wydania aplikacji](../../deploy/server-release/README.md); sposób sprawdzenia cofnięcia po migracji uruchomieniem: nie wykonano (zakaz uruchamiania testów z 2026-10-11), opis wynika z kodu wskazanego w tabeli |
| **Dokument nadrzędny** | [Wydania aplikacji](../../deploy/server-release/README.md) |
| **Dokumenty powiązane** | [Wydania aplikacji](../../deploy/server-release/README.md) |
| **Źródła normatywne** | `nexus/backend/nexus/db.py` · `nexus-home/backend/nexus_home/db.py` · `nexus-one/sync/apps/api/drizzle` · `nexus-mail/serwer/apps/control-plane/src/database/migrations.ts` |
| **Zasada nadrzędna** | Cofnięcie przywraca kod, nie dane; migracja jest zgodna z kodem poprzedniej wersji, dopóki ta jest w `rollback/1` |

---

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Reguła dla migracji](#4-reguła-dla-migracji)
5. [Postępowanie po nieudanej promocji ze zmianą schematu](#5-postępowanie-po-nieudanej-promocji-ze-zmianą-schematu)
6. [Sprzątanie](#6-sprzątanie)
7. [Kryteria odbioru](#7-kryteria-odbioru)

---

## 1. Cel

Skrypt `rollback.sh` (i automatyczne cofnięcie po nieudanym teście dymnym) przywraca kod: przestawia dowiązanie etapu na
wersję z `rollback/N`, restartuje jednostki i uruchamia test dymny. Nie dotyka danych ani schematu bazy. Dokument
opisuje, co z tego wynika dla każdej aplikacji, gdy nowa wersja zdążyła zmienić schemat, i jaką regułę musi spełniać
każda migracja, żeby cofnięcie było bezpieczne.

---

## 2. Kto korzysta

| Odbiorca | Do czego |
|---|---|
| Operator wydań | przed promocją aplikacji ze zmianą schematu i po nieudanej promocji |
| Autorzy migracji | reguła z rozdz. 4 |

---

## 3. Wykaz

| Aplikacja | Kto zmienia schemat i kiedy | Rodzaj zmian | Co po cofnięciu |
|---|---|---|---|
| Nexus | `Database.create_schema` przy starcie usług (`nexus/backend/nexus/db.py`: `create_all` i `ALTER TABLE ADD COLUMN` z listy `COLUMNS`) oraz hak `przed_przelaczeniem_aplikacji` — `schemat --indeksy` kodem nowej wersji przed przełączeniem | wyłącznie dodawanie: tabele, kolumny (każda `NOT NULL` ma `DEFAULT`), indeksy | poprzedni kod działa na schemacie nowszym: nie zna nowych tabel i kolumn, a domyślne wartości zasilają zapisy; indeksy zostają (zwalniają zapisy, nie blokują ich) |
| Nexus Home | rewizje Alembic `nexus-home/backend/nexus_home/migrations/versions` — hak wydania `tools/nexus-home/nexus-home-cli.sh <etap> schemat --migruj` kodem nowej wersji przed przełączeniem stagingu i produkcji; proces usługi tylko sprawdza rewizję (`SchematNieaktualny`); przy błędzie produkcja zostaje na dotychczasowej wersji | wyłącznie dodawanie; jednorazowe polecenia CLI usuwające kolumny (`move_plans.py`: `DROP COLUMN`) nie są częścią wydania i wolno je wykonać dopiero po wydaniu nieodwracalnym; wyjątek — usunięcie tabel kont (niżej) | jak wyżej |
| Program kont (`nexus-accounts`) | rewizje Alembic `nexus-home/backend/nexus_accounts/migrations/versions` — hak `tools/nexus-home/nexus-accounts-cli.sh <etap> schemat --migruj` przed przełączeniem | wyłącznie dodawanie | jak wyżej |
| Nexus One | kontener `account-migrate` stosu (`dist/database/migrate-main.js`, migracje SQL `0000…` w `sync/apps/api/drizzle`) przy każdym starcie `nexus-one@<etap>`, jeszcze przed `account-api` | migracje SQL przesuwane tylko do przodu | restart `nexus-one@<etap>` na obrazach poprzedniej wersji nie cofa migracji; poprzednie obrazy działają, jeśli migracje nowej wersji były dodające; wyjątek niżej |
| Nexus Mail | płaszczyzna sterowania i panel administratora przy starcie stosu (`serwer/apps/control-plane/src/database/migrations.ts`: „Forward-only schema migrations”, każda w jednej transakcji) | migracje tylko do przodu | jak Nexus One |

Wyjątek Nexus One: migracja Sync `0005_plans_nexus_home.sql` zmienia wartości typu enum `account.plan`
(`plus` prowadzi do `standard`, `pro` prowadzi do `professional`, `business` prowadzi do `ultra`, dochodzą `premium` i `bez_limitu`; typ jest usuwany i
tworzony od nowa), więc nie jest dodająca. Kod sprzed niej nie przyjmie wierszy z nowymi wartościami planu, a
cofnięcie samego kodu Sync po tej migracji wymaga ręcznego zapytania odwrotnego (decyzja właściciela, zapis w
dzienniku promocji) albo naprawy do przodu.

Wyjątek Nexus Home: usunięcie tabel kont z bazy `nexus_home` (P1 krok 4e, część 2c) nie jest dodające. Rewizja leży w
osobnym łańcuchu Alembic (`nexus_home/migrations/account_tables`, tabela rewizji `alembic_version_tabele_kont`), więc
hak wydania jej nie stosuje. Operator wykonuje ją raz, po przeniesieniu danych (`nexus-accounts-cli przenies-dane`) i
przełączeniu ruchu na program kont: `tools/nexus-home/nexus-home-cli.sh <etap> schemat --usun-tabele-kont --baza-kont <adres bazy
programu kont>` wypisuje porównanie liczby wierszy każdej tabeli kont i liczbę kont z Home nieobecnych w bazie programu
kont (kod 1 przy różnicy), a z `--wykonaj` usuwa tabele tylko przy zgodności (`--mimo-roznic` — świadome usunięcie, zapis
w dzienniku promocji). Po usunięciu kod Home sprzed części 2b oraz Home bez `DANACO_NEXUS_1_HOME_ACCOUNTS_URL` nie działają (start
kończy się błędem z poleceniem cofnięcia), więc `rollback/1` Home musi być wydaniem z częścią 2b. Cofnięcie:
`schemat --odtworz-tabele-kont --wykonaj` zakłada puste tabele kont; dane wracają tylko kopią z bazy programu kont
(polecenia kopii w kierunku Home nie ma — naprawa do przodu).

Nexus Mail nie ma jeszcze punktu przywracania na produkcji (brak etapu, `releases/nexus-mail/rollback` pusty);
pierwsze wydanie produkcyjne nie ma do czego wracać, a pierwszy punkt powstanie po drugim.

---

## 4. Reguła dla migracji

Zasada „rozszerz, potem zwęź”. Migracja nowej wersji ma być zgodna z kodem poprzedniej wersji, dopóki wersja ta jest w
`rollback/1`.

| Rodzaj zmiany | Postępowanie |
|---|---|
| dodanie tabeli, kolumny z `DEFAULT` albo dopuszczającej NULL, indeksu | bezpieczne |
| usunięcie, zmiana nazwy lub typu kolumny, `SET NOT NULL` bez wartości domyślnej, nowe ograniczenie unikalności na istniejących danych | dwa wydania: pierwsze przestaje używać kolumny (bez zmiany schematu), drugie, gdy pierwsze jest już `rollback/1`, usuwa ją |

Przed promocją należy sprawdzić migracje różniące nową wersję od produkcji. Dla Nexus One:

```bash
git -C <korzeń repozytorium> diff <commit produkcji>..<commit wersji> \
  -- nexus-one/sync/apps/api/drizzle | grep -nE 'DROP|RENAME|ALTER COLUMN|SET NOT NULL'
```

Wynik niepusty to migracja wymagająca dwóch wydań albo świadomej decyzji, że cofnięcie jest niemożliwe (wtedy
promocja idzie z `--pilne` i wpisem w dzienniku).

---

## 5. Postępowanie po nieudanej promocji ze zmianą schematu

| Krok | Czynność |
|---|---|
| 1 | Automatyczne cofnięcie (porażka testu dymnego na produkcji) przywraca poprzedni kod i uruchamia dla niego test dymny; wpis w `promocje.log` i powiadomienie pokazują wynik. Jeśli test dymny po cofnięciu też nie przechodzi, przyczyną jest najpewniej niezgodność poprzedniego kodu ze schematem: `journalctl -u <jednostka>` pokaże błąd SQL |
| 2 | Wtedy nie cofa się dalej: naprawa idzie do przodu — poprawka w nowej wersji (druga promocja z `--pilne`, jeśli testy E2E stagingu nie zdążą) albo ręczne zapytanie SQL przywracające zgodność (decyzja właściciela, bo zmienia dane produkcji). Kopii zapasowych bazy nie robi się (decyzja właściciela z 2026-10-11), więc treść zapytania zapisuje się najpierw w dzienniku promocji, a dopiero potem wykonuje |
| 3 | Po naprawie `versions.sh <aplikacja>` ma pokazywać zgodny stan: produkcja na wersji, która przeszła test dymny |

---

## 6. Sprzątanie

Dokument opisuje stan kodu. Po zmianie mechanizmu migracji którejś aplikacji (także po wprowadzeniu migracji w dół)
trzeba poprawić wiersz tej aplikacji w tabeli z rozdz. 3.

---

## 7. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Każda aplikacja ma wiersz w tabeli rozdz. 3 | porównanie z `wydania/*.conf` |
| Wiersze zgadzają się z kodem migracji | lektura plików z pola „Źródła normatywne” |
| Migracja nowej wersji nie niszczy zgodności z `rollback/1` | polecenie `git diff … | grep` z rozdz. 4 zwraca pusty wynik albo ma zapisaną decyzję |

---

*Koniec dokumentu. Cofnięcie wydania po migracji schematu — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
