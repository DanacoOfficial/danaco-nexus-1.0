<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/payments/measurement-cart.md -->
<!-- Responsibility:   Documents measurement-cart.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pomiar koszyka zadań wzorcowych

Ile kredytów, ile kosztu silnika i ile czasu zajętego miejsca kosztuje typowa praca klienta
— zmierzone, a nie szacowane. Wynik zasila decyzje o ofercie i przydziałach: model dostępu
do silnika, obietnice „zadań naraz”, zakres okresu próbnego, wycenę modułów i marżę planów
(wycena kredytów i kosztu silnika w planie lejka). Pomiar powtarza się po wycenie całej pracy
(zmiana cennika) i po każdej zmianie modelu albo sposobu dostępu do silnika.

Stan: metoda, koszyk i narzędzie gotowe (28.09.2026); **pomiaru jeszcze nie wykonano** —
wyniki wpisze krok „zbierz” w sekcję na końcu dokumentu.

## Koszyk

Dziewięć rodzajów pracy, każdy dwa razy — 18 przebiegów. Definicja maszynowa:
`tools/nexus/measurement/cart.json`; pliki wejściowe to pliki pokazu (`services/nexus-api/nexus/demo/examples`)
i pliki składane z nich przez `tools/nexus/measurement/cart.py przygotuj`.

| Zadanie | Tryb | Wejście |
|---|---|---|
| Skan 2 stron umowy do DOCX | agent | `contract-page-1.jpg`, `contract-page-2.jpg` |
| 10 faktur do arkusza | agent | 10 skanów faktur (różne numery, strony, pozycje i kwoty) |
| Odnowienie starego zdjęcia | agent | `photo-1974.jpg` |
| Transkrypcja 1 h bez streszczenia | agent | nagranie 1 h (MP3 64 kb/s mono) |
| Transkrypcja 1 h ze streszczeniem | agent | to samo nagranie |
| Tłumaczenie 10 stron przez agenta | agent | umowa ramowa po angielsku, ok. 10 stron A4 (DOCX) |
| Tłumaczenie 10 stron w module Tłumacz | moduł | ten sam dokument, EN prowadzi do PL, styl neutralny |
| Powiększenie zdjęcia | agent | `photo-1974.jpg`, ×4 |
| Krótkie pytanie | agent | bez plików |

Ograniczenia wejścia, o których trzeba pamiętać przy odczycie wyników:

- Nagranie 1 h to 30-sekundowe nagranie narady pokazu powtarzane do godziny: transkrypcja
  kosztuje tyle co prawdziwa godzina, ale streszczenie powtarzającej się treści jest łatwiejsze
  niż streszczenie prawdziwej narady. Gdy właściciel ma godzinne nagranie bez danych osobowych,
  wystarczy podmienić plik `nagranie-1h.mp3` w katalogu roboczym.
- Faktury i umowa są wygenerowane (czytelne skany bez pieczątek i odręcznych dopisków).
- Moduł Tłumacz nie nalicza dziś kredytów i nie zapisuje przebiegu w `runs`: w tabeli ma
  0 kredytów, czas liczony po stronie klienta, a koszt silnika — tylko jeśli moduł go zwróci.

## Co mierzymy

| Wielkość | Źródło (baza etapu, tylko do odczytu) |
|---|---|
| kredyty | `obciazenia_home`, suma obciążeń przebiegu zgłoszonych do Nexus Home |
| koszt silnika [USD] | `runs.usage.total_cost_usd` |
| żetony wejścia, wyjścia, pamięci podręcznej; tury | `runs.usage` |
| czas w kolejce | `runs.started_at − runs.created_at` |
| czas zajęcia miejsca | `runs.finished_at − runs.started_at` |
| narzędzia | `tool_calls.name` przebiegu |

„Ile mieści się w przydziale” to przydział kredytów (próba — `probny_kredyty` planu
domyślnego, plany — `kredyty_okresowo` z katalogu) podzielony przez medianę kredytów zadania.
Koszt w złotych to koszt silnika razy kurs USD/PLN podany przy zbieraniu (na przykład z `nbp-kursy`).

Zadania idą **po kolei**, nie równolegle: czas zajęcia miejsca ma być czasem jednego zadania,
a nie zadania czekającego na inne.

## Procedura (koordynator)

Pomiar zużywa limit silnika wspólny z production (18 przebiegów, w tym dwie godziny nagrań
i dwa tłumaczenia po 10 stron) — **uruchamiać poza godzinami pracy klientów**, gdy w kolejce
production nic nie czeka. Staging musi mieć silnik skonfigurowany jak production (ten sam
model). Czas: kilka godzin, głównie transkrypcje.

1. Konto testowe `pomiar-koszyka@danaco-nexus.pl` w Nexus Home stagingu z planem Pro i kredytami
   z zapasem, żeby pomiar nie stanął na wyczerpanym saldzie. Po zalogowaniu w stagingu Nexusa
   klucz urządzenia z modułu Sprzęt (`nxd_…`) — nim skrypt loguje się do API.

2. Pliki wejściowe (katalog roboczy poza repozytorium):

   ```bash
   PY=$DANACO_NEXUS_1_PROJECT_DIR/environments/staging/nexus/current/.venv/bin/python
   $PY tools/nexus/measurement/cart.py przygotuj --katalog "$TMPDIR/pomiar-koszyka"
   ```

3. Przebiegi przez API stagingu (bez serwera Caddy, więc bez hasła stagingu); klucz urządzenia
   z pytania albo ze zmiennej `DANACO_NEXUS_1_MEASUREMENT_KEY`. Przerwany pomiar wznawia się tym samym
   poleceniem — przebiegi zakończone `done` są pomijane:

   ```bash
   $PY tools/nexus/measurement/cart.py uruchom \
     --katalog "$TMPDIR/pomiar-koszyka" --wyniki "$TMPDIR/pomiar-koszyka/wyniki.json"
   ```

   Pojedyncze zadania: `--zadania krotkie-pytanie,skan-docx`; limit czasu jednego zadania
   `--limit-s` (domyślnie 3 h; po nim przebieg jest anulowany, żeby nie zajmował miejsca).

4. Zbiór danych jako konto usług (konfiguracja stagingu ma prawa 600); skrypt czyta z plików
   zmiennych wyłącznie `DANACO_NEXUS_1_DATABASE_URL` i `DANACO_NEXUS_1_CLAUDE_MODEL`, a z bazą łączy się w trybie
   tylko do odczytu (`default_transaction_read_only=on`):

   ```bash
   K=$DANACO_NEXUS_1_SECRETS_DIR/nexus/staging
   sudo -u <konto-usług> $PY tools/nexus/measurement/cart.py zbierz --wyniki "$TMPDIR/pomiar-koszyka/wyniki.json" \
     --konfiguracja "$K/nexus.env:$K/przedsionek.env" --kurs-usd <kurs NBP z dnia pomiaru> > wyniki.md
   ```

   `--do-dokumentu` wpisuje wynik w sekcję niżej zamiast wypisywać go na ekran. Plik wyników
   musi być czytelny dla konta usług (na przykład skopiowany do katalogu tymczasowego z prawami 644).

5. Po pomiarze: wyniki w tym dokumencie (commit), klucz urządzenia cofnięty w module Sprzęt;
   przebiegi i pliki pomiaru można usunąć z konta testowego w aplikacji.

## Wyniki

Kryterium akceptacji pomiaru: data, model, wersja wydania i tabela (kredyty, koszt silnika, czas)
dla co najmniej 16 przebiegów konta testowego.

<!-- wyniki-pomiaru:start -->
Pomiaru jeszcze nie wykonano.
<!-- wyniki-pomiaru:koniec -->

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
