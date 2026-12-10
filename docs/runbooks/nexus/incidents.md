<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus/incidents.md -->
<!-- Responsibility:   Documents incidents.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Incydenty, naruszenia ochrony danych i awarie

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Administrator danych** | Danaco Holding Group Sp. z o.o., ul. Gen. J. Hallera 81, 43-400 Cieszyn |
| **Status** | **Projekt procedury do akceptacji właściciela.** Role, wzór zawiadomienia i miejsce ewidencji naruszeń czekają na decyzję właściciela (sekcja „Role — czeka na decyzję właściciela”); brzmienie zawiadomień — na opinię radcy (pytanie 7 zlecenia przeglądu) |
| **Data** | 2026-09-28 |
| **Dotyczy** | production i staging na serwerze: aplikacja, API, proces roboczy, baza, Qdrant, Valkey, chmura, poczta |
| **Powiązane** | rotacja sekretów — `repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md` (w przygotowaniu); rejestr czynności — [`docs/architecture/nexus/compliance/registry-activities.md`](../../architecture/nexus/compliance/registry-activities.md); izolacja kont — [`docs/architecture/nexus/compliance/isolation-accounts.md`](../../architecture/nexus/compliance/isolation-accounts.md) |

Dokument mówi, co zrobić od chwili, w której ktoś zauważy, że coś poszło nie tak: jak odróżnić incydent od
naruszenia ochrony danych i od zwykłej awarii, kto co robi, jak zmieścić się w 72 godzinach i gdzie zapisać,
co się stało. Nie jest opinią prawną.

## 1. Pojęcia i kryteria

| Zdarzenie | Kiedy | Przykłady w Nexusie |
|---|---|---|
| **Incydent bezpieczeństwa** | zdarzenie, które narusza albo może naruszyć poufność, integralność lub dostępność usługi | wyciek sekretu (klucz Stripe, sekret webhooka, token konta silnika, klucz Google, hasło bazy); usługa dostępna bez uwierzytelnienia (na przykład Qdrant bez klucza); podatność wykorzystana z zewnątrz; agent konta klienta pracujący bez piaskownicy |
| **Naruszenie ochrony danych osobowych** (art. 4 pkt 12 RODO) | incydent, który **doprowadził** do zniszczenia, utraty, zmiany, nieuprawnionego ujawnienia albo nieuprawnionego dostępu do danych osobowych | konto widzi pliki, rozmowy albo bazę wiedzy innego konta; wiadomość portalu trafia do niewłaściwej osoby; utrata danych kont po awarii dysku bez kopii (naruszenie dostępności) |
| **Awaria** | usługa albo jej część nie działa, dane są całe i nikt niepowołany ich nie widział | nieudane wydanie, zatrzymana usługa, zapełniony dysk, wygasły certyfikat |

Zasady rozstrzygania:

- W razie wątpliwości zdarzenie traktujemy jako incydent i oceniamy — lepiej zamknąć ocenę wnioskiem „nie było
  naruszenia” niż przegapić termin.
- Luka, której nikt nie wykorzystał, to incydent bez naruszenia — ale **ustalenie**, że nikt jej nie wykorzystał,
  musi mieć dowód (zapytanie do bazy, dziennik), a nie przypuszczenie. Przykład: wpis o luce z 24.09.2026
  w `CHANGELOG.md` podaje, że w bazie produkcyjnej żaden agent klienta nie wywołał narzędzi chmury ani bazy wiedzy.
- Gdy Danaco przetwarza dane **w imieniu** użytkownika (dane osób trzecich w jego materiałach, skrzynki
  @nexus.mail.pl po uruchomieniu), naruszenie tych danych zgłaszamy **użytkownikowi** jako administratorowi, bez
  zbędnej zwłoki (art. 33 ust. 2 RODO; regulamin rozdz. 9 pkt 7).

## 2. Role — czeka na decyzję właściciela

| Rola | Zadanie | Kto | Zastępstwo |
|---|---|---|---|
| Zgłaszający | każdy: zespół, agent orkiestracji, klient (support@danaco-nexus.pl), dostawca | — | — |
| Operator | ograniczenie skutków, zabezpieczenie dowodów, przywrócenie usługi | do wskazania | do wskazania — dziś serwer obsługuje jedna osoba |
| Oceniający | czy to naruszenie ochrony danych i jakie ryzyko dla osób; decyzja o zgłoszeniu | do wskazania | do wskazania |
| Zawiadamiający | zgłoszenie do Prezesa UODO, zawiadomienie osób i klientów biznesowych | do wskazania | do wskazania |
| Doradca | konsultacja oceny ryzyka i brzmienia zawiadomień | radca prawny | — |

Rekomendacja do decyzji: właściciel produktu ocenia i zawiadamia, operator ogranicza skutki, radca konsultuje
ocenę. Bez wskazanego zastępstwa nieobecność jednej osoby może oznaczać przekroczenie 72 godzin.

## 3. Ścieżka 72 godzin

Zegar biegnie od chwili, w której administrator ma rozsądną pewność, że doszło do naruszenia — nie od chwili
zakończenia analizy.

| Kiedy | Co | Kto |
|---|---|---|
| od razu | ograniczenie skutków: wyłączenie funkcji, cofnięcie wydania (`sudo danaco-release rollback <element>`), zmiana sekretu według runbooka rotacji | operator |
| od razu | zabezpieczenie dowodów: kopia potrzebnych fragmentów dzienników poza rotację (dziennik dostępu serwera Caddy żyje 30 dni), zapytania tylko do odczytu, bez usuwania danych | operator |
| do 24 h | ocena: czy dotyczy danych osobowych, jakich kategorii i ilu osób; ryzyko: brak / ryzyko / wysokie ryzyko; wpis do ewidencji (sekcja „Ewidencja naruszeń”) | oceniający |
| do 72 h | zgłoszenie do Prezesa UODO, jeżeli naruszenie może powodować ryzyko naruszenia praw lub wolności osób (art. 33 ust. 1); gdy nie wszystko wiadomo — zgłoszenie etapami (art. 33 ust. 4); po terminie — z podaniem przyczyn opóźnienia | zawiadamiający |
| bez zbędnej zwłoki | zawiadomienie osób, których dane dotyczą, gdy ryzyko jest wysokie (art. 34) | zawiadamiający |
| bez zbędnej zwłoki | zawiadomienie użytkownika, gdy naruszenie dotyczy danych, które przetwarzamy w jego imieniu | zawiadamiający |
| po zamknięciu | przegląd: przyczyna, poprawka, test, który ją pilnuje; uzupełnienie ewidencji | operator i oceniający |

Zgłoszenie do Prezesa UODO składa się formularzem zgłoszenia naruszenia ochrony danych osobowych udostępnionym
przez Urząd drogą elektroniczną. Adres Urzędu: ul. Stawki 2, 00-193 Warszawa.

## 4. Wzór zawiadomienia — do akceptacji (właściciel, opinia radcy)

### 4.1 Zgłoszenie do Prezesa UODO — co musi zawierać (art. 33 ust. 3 RODO)

1. Charakter naruszenia: kategorie i przybliżona liczba osób oraz wpisów danych.
2. Dane kontaktowe: support@danaco-nexus.pl, a po powołaniu — inspektor ochrony danych (jeśli zostanie powołany).
3. Możliwe konsekwencje naruszenia.
4. Środki zastosowane lub proponowane, w tym ograniczające skutki.

### 4.2 Zawiadomienie osoby, której dane dotyczą (art. 34 ust. 2)

Temat: **Ważna informacja o Twoich danych w Danaco Nexus**

> Dzień dobry,
>
> [data] stwierdziliśmy [co się stało — jednym zdaniem, bez żargonu]. Dotyczyło to [jakich danych: na przykład plików
> i rozmów Twojego konta], [od kiedy do kiedy].
>
> Co to może oznaczać dla Ciebie: [możliwe konsekwencje].
>
> Podjęte działania: [środki — na przykład zamknięcie luki, zmiana kluczy, sprawdzenie, kto miał dostęp].
>
> Co radzimy zrobić: [na przykład zmień hasło w portalu; uważaj na wiadomości podszywające się pod Nexusa].
>
> Pytania kieruj na support@danaco-nexus.pl. Masz też prawo wnieść skargę do Prezesa Urzędu Ochrony Danych
> Osobowych.
>
> Danaco Holding Group Sp. z o.o.

Zawiadomienie wysyła się jako osobną wiadomość — wśród 23 wiadomości korespondencji stałej nie ma szablonu
na tę okoliczność.

## 5. Ewidencja naruszeń (art. 33 ust. 5 RODO)

Każde naruszenie — także niezgłoszone do UODO — trafia do ewidencji. Wpis zawiera:

| Pole | Treść |
|---|---|
| Numer i data stwierdzenia | kolejny numer, data i godzina |
| Opis | co się stało, od kiedy do kiedy, jak wykryto |
| Dane i osoby | kategorie danych i osób, przybliżona liczba |
| Skutki | możliwe konsekwencje dla osób |
| Ocena ryzyka | brak / ryzyko / wysokie ryzyko — z uzasadnieniem, także decyzji o niezgłaszaniu |
| Środki | co zrobiono i co pilnuje, żeby się nie powtórzyło (commit, test) |
| Zgłoszenia | data zgłoszenia do UODO i jego numer; data zawiadomienia osób albo uzasadnienie, dlaczego nie |

**Miejsce: poza repozytorium** — repozytorium jest współdzielone, a wpis może zawierać dane osobowe. Miejsce
i dostęp wskazuje właściciel; dostęp tylko osoby z sekcji „Role — czeka na decyzję właściciela” i radca.

Zdarzenia do oceny po odpowiedzi radcy na pytanie 7 zlecenia przeglądu — wpis do ewidencji albo zapis
rozstrzygnięcia, że nie jest wymagany:

| Data | Zdarzenie | Źródło faktów |
|---|---|---|
| 24.09.2026 | agent konta klienta mógł sięgać do danych innych kont (narzędzia chmury, baza wiedzy, pliki po numerze; kosz chmury w module Pliki) — według sprawdzenia w bazie niewykorzystane | `CHANGELOG.md` (Bezpieczeństwo), `docs/architecture/nexus/compliance/isolation-accounts.md` |
| 28.09.2026 | agent konta klienta mógł pracować bez piaskownicy, gdy `bwrap` nie działał | `CHANGELOG.md` (Bezpieczeństwo) |

## 6. Awaria

Wykrycie:

- zewnętrzny monitor dostępności i certyfikatów z powiadomieniem na telefon — zadanie z planu napraw;
- powiadomienia z serwera: `msmtp` jako `sendmail`, `OnFailure=` jednostek, cykliczna lekka kontrola;
- `nexus-cli doctor --online` i `--cykliczny` w production i stagingu.

Postępowanie:

1. Ocena, czy to tylko awaria (sekcja „Pojęcia i kryteria”) — przy jakiejkolwiek wątpliwości co do danych przejście do sekcji „Ścieżka 72 godzin”.
2. Nieudane wydanie: `sudo danaco-release rollback <element>` do poprzedniego wydania (operator).
3. Utrata danych: kopii zapasowych nie ma (decyzja właściciela z 11.10.2026; zadania kopii wykreślone z planu napraw 28.09.2026),
   a dyski stoją na RAID0 (zadanie wykreślone z planu napraw).
   Awaria dysku może więc oznaczać utratę danych wszystkich kont, czyli naruszenie
   dostępności — wtedy obowiązuje ścieżka z sekcji „Ścieżka 72 godzin”.
4. Przerwa planowana dłuższa niż dwie godziny — zapowiedź w portalu z wyprzedzeniem (regulamin, sekcja „Dostępność usługi i etap rozwoju”).
5. Po awarii — krótki przegląd: przyczyna, poprawka, kontrola, która ją wykryje następnym razem.

## 7. Sekrety

Wyciek albo podejrzenie wycieku sekretu to incydent. Wymianę opisuje runbook rotacji
`repozytorium/platforma/kontrole/ROTACJA-SEKRETOW.md` —
ten dokument nie powtarza procedury. Runbook obejmuje każdy sekret z katalogów konfiguracji production
i stagingu oraz każde konto silnika z `claude-profil/oauth-tokeny/`. W zgłoszeniach, w ewidencji
i w dziennikach nie zapisuje się wartości sekretów — tylko nazwę pliku, datę i to, że wymiana nastąpiła.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
