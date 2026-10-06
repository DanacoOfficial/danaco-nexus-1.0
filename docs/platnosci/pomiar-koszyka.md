# Pomiar koszyka zadań wzorcowych

Ile kredytów, ile kosztu silnika i ile czasu zajętego miejsca kosztuje typowa praca klienta
— zmierzone, a nie szacowane. Wynik zasila decyzje o ofercie i przydziałach: model dostępu
do silnika, obietnice „zadań naraz”, zakres okresu próbnego, wycenę modułów i marżę planów
(plan lejka: S01, S21, S26, S35, S36, S48, S51). Pomiar powtarza się po wycenie całej pracy
(S35) i po każdej zmianie modelu albo sposobu dostępu do silnika.

Stan: metoda, koszyk i narzędzie gotowe (28.09.2026); **pomiaru jeszcze nie wykonano** —
wyniki wpisze krok „zbierz” w sekcję na końcu dokumentu.

## Koszyk

Dziewięć rodzajów pracy, każdy dwa razy — 18 przebiegów. Definicja maszynowa:
`tools/pomiar/koszyk.json`; pliki wejściowe to pliki pokazu (`backend/nexus/demo/przyklady`)
i pliki składane z nich przez `tools/pomiar/koszyk.py przygotuj`.

| Zadanie | Tryb | Wejście |
|---|---|---|
| Skan 2 stron umowy do DOCX | agent | `umowa-strona-1.jpg`, `umowa-strona-2.jpg` |
| 10 faktur do arkusza | agent | 10 skanów faktur (różne numery, strony, pozycje i kwoty) |
| Odnowienie starego zdjęcia | agent | `zdjecie-1974.jpg` |
| Transkrypcja 1 h bez streszczenia | agent | nagranie 1 h (MP3 64 kb/s mono) |
| Transkrypcja 1 h ze streszczeniem | agent | to samo nagranie |
| Tłumaczenie 10 stron przez agenta | agent | umowa ramowa po angielsku, ok. 10 stron A4 (DOCX) |
| Tłumaczenie 10 stron w module Tłumacz | moduł | ten sam dokument, EN → PL, styl neutralny |
| Powiększenie zdjęcia | agent | `zdjecie-1974.jpg`, ×4 |
| Krótkie pytanie | agent | bez plików |

Ograniczenia wejścia, o których trzeba pamiętać przy odczycie wyników:

- Nagranie 1 h to 30-sekundowe nagranie narady pokazu powtarzane do godziny: transkrypcja
  kosztuje tyle co prawdziwa godzina, ale streszczenie powtarzającej się treści jest łatwiejsze
  niż streszczenie prawdziwej narady. Gdy właściciel ma godzinne nagranie bez danych osobowych,
  wystarczy podmienić plik `nagranie-1h.mp3` w katalogu roboczym.
- Faktury i umowa są wygenerowane (czytelne skany bez pieczątek i odręcznych dopisków).
- Moduł Tłumacz nie nalicza dziś kredytów (S35) i nie zapisuje przebiegu w `runs`: w tabeli ma
  0 kredytów, czas liczony po stronie klienta, a koszt silnika — tylko jeśli moduł go zwróci.

## Co mierzymy

| Wielkość | Źródło (baza etapu, tylko do odczytu) |
|---|---|
| kredyty | `platnosci_kredyty_ruchy`, suma wpisów `przebieg` przebiegu (ze znakiem odwróconym) |
| koszt silnika [USD] | `runs.usage.total_cost_usd` |
| żetony wejścia, wyjścia, pamięci podręcznej; tury | `runs.usage` |
| czas w kolejce | `runs.started_at − runs.created_at` |
| czas zajęcia miejsca | `runs.finished_at − runs.started_at` |
| narzędzia | `tool_calls.name` przebiegu |
| konto testowe | wpis `konto-testowe` w księdze właściciela przebiegów |

„Ile mieści się w przydziale” to przydział kredytów (próba — `probny_kredyty` planu
domyślnego, plany — `kredyty_okresowo` z katalogu) podzielony przez medianę kredytów zadania.
Koszt w złotych to koszt silnika razy kurs USD/PLN podany przy zbieraniu (np. z `nbp-kursy`).

Zadania idą **po kolei**, nie równolegle: czas zajęcia miejsca ma być czasem jednego zadania,
a nie zadania czekającego na inne.

## Procedura (koordynator)

Pomiar zużywa limit silnika wspólny z produkcją (18 przebiegów, w tym dwie godziny nagrań
i dwa tłumaczenia po 10 stron) — **uruchamiać poza godzinami pracy klientów**, gdy w kolejce
produkcji nic nie czeka. Przedsionek musi mieć silnik skonfigurowany jak produkcja (ten sam
model). Czas: kilka godzin, głównie transkrypcje.

1. Konto testowe w przedsionku (przydział `konto-testowe` oznacza je w księdze; kredyty
   z zapasem, żeby pomiar nie stanął na wyczerpanym saldzie):

   ```bash
   deploy/nexus-cli.sh --przedsionek konto-testowe --email pomiar-koszyka@danaco-nexus.pl --plan pro --kredyty 50000
   ```

2. Pliki wejściowe (katalog roboczy poza repozytorium):

   ```bash
   PY=/danaco-projects/danaco-nexus-1.0/nexus/przedsionek/wersja/.venv/bin/python
   $PY tools/pomiar/koszyk.py przygotuj --katalog "$TMPDIR/pomiar-koszyka"
   ```

3. Przebiegi przez API przedsionka (bez bramy Caddy, więc bez hasła przedsionka); hasło konta
   testowego z pytania albo ze zmiennej `NEXUS_POMIAR_HASLO`. Przerwany pomiar wznawia się tym
   samym poleceniem — przebiegi zakończone `done` są pomijane:

   ```bash
   $PY tools/pomiar/koszyk.py uruchom --email pomiar-koszyka@danaco-nexus.pl \
     --katalog "$TMPDIR/pomiar-koszyka" --wyniki "$TMPDIR/pomiar-koszyka/wyniki.json"
   ```

   Pojedyncze zadania: `--zadania krotkie-pytanie,skan-docx`; limit czasu jednego zadania
   `--limit-s` (domyślnie 3 h; po nim przebieg jest anulowany, żeby nie zajmował miejsca).

4. Zbiór danych jako konto usług (konfiguracja przedsionka ma prawa 600); skrypt czyta z plików
   zmiennych wyłącznie `NEXUS_DATABASE_URL` i `NEXUS_CLAUDE_MODEL`, a z bazą łączy się w trybie
   tylko do odczytu (`default_transaction_read_only=on`):

   ```bash
   K=/danaco-projects/danaco-nexus-1.0/nexus/przedsionek/konfiguracja
   sudo -u danaco-nexus $PY tools/pomiar/koszyk.py zbierz --wyniki "$TMPDIR/pomiar-koszyka/wyniki.json" \
     --konfiguracja "$K/nexus.env:$K/przedsionek.env" --kurs-usd <kurs NBP z dnia pomiaru> > wyniki.md
   ```

   `--do-dokumentu` wpisuje wynik w sekcję niżej zamiast wypisywać go na ekran. Plik wyników
   musi być czytelny dla konta usług (np. skopiowany do katalogu tymczasowego z prawami 644).

5. Po pomiarze: wyniki w tym dokumencie (commit), konto testowe zostaje oznaczone w księdze;
   przebiegi i pliki pomiaru można usunąć z konta testowego w aplikacji.

## Wyniki

Kryterium akceptacji S07: data, model, wersja wydania i tabela (kredyty, koszt silnika, czas)
dla co najmniej 16 przebiegów, konto testowe rozpoznawalne po wpisie „konto-testowe”.

<!-- wyniki-pomiaru:start -->
Pomiaru jeszcze nie wykonano.
<!-- wyniki-pomiaru:koniec -->
