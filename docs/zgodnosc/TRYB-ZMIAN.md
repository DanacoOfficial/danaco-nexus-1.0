# Tryb zmian dokumentów prawnych

| | |
|---|---|
| **Status** | **Projekt do akceptacji.** Mechanizm (osobne wersje, archiwum, jedno źródło dla serwera, blokada zmiany treści bez nowego numeru) działa w kodzie; definicja zmiany istotnej czeka na decyzję D40 i opinię radcy (Z02) |
| **Data** | 2026-09-29 |
| **Dokumenty powiązane** | `frontend/src/portal/tresc-prawna.ts` (`WERSJE`), `frontend/src/portal/archiwum-prawne.json`, [PROJEKT-1.4.md](PROJEKT-1.4.md), regulamin rozdz. 14 |
| **Zasada** | Obowiązujący dokument zmienia się wyłącznie przez nowy numer; poprzednie brzmienie zostaje dostępne w archiwum |

## 1. Zasady

1. **Każdy dokument ma własny numer i datę** — regulamin, polityka prywatności i informacja o plikach cookie
   (`WERSJE` w `tresc-prawna.ts`). Zmiana jednego nie zmienia numeru pozostałych.
2. **Zmiana treści obowiązującego dokumentu = nowy numer.** Skrót SHA-256 rozdziałów każdego dokumentu leży
   w `backend/nexus/portal/dokumenty_prawne.json`; test `wersje-dokumentow.test.ts` i polecenie
   `node tools/dokumenty/wersje.mjs` odrzucają zmienioną treść pod starym numerem.
3. **Zmiana istotna** wchodzi w życie najwcześniej 14 dni po zawiadomieniu klientów (regulamin rozdz. 14) —
   zapowiedź wysyła `nexus-cli zmiana-dokumentow`. Co jest zmianą istotną — rozdz. 4 (propozycja, D40).
4. **Poprzednia wersja trafia do archiwum** w dniu wejścia w życie nowej: plik
   `frontend/public/prawne/<dokument>-<wersja>.json` z ostatnim brzmieniem, pokazywany na stronie dokumentu
   pod `?wersja=` (wykaz „Wcześniejsze wersje” pod każdym dokumentem).

## 2. Kroki

| Krok | Kiedy | Polecenie albo miejsce | Sprawdzenie |
|---|---|---|---|
| 1. Projekt zmian | przed zapowiedzią | lista „stare → nowe” w `tresc-prawna-projekt.ts` i opis w `PROJEKT-<wersja>.md`; przegląd radcy, akceptacja właściciela | `npx vitest run src/portal/tresc-prawna-projekt.test.ts` |
| 2. Zapowiedź zmiany istotnej | ≥ 14 dni przed datą wejścia | `nexus-cli zmiana-dokumentow --od RRRR-MM-DD --dokument regulamin=1.4 --dokument prywatnosc=1.4 --zmiana "…" --wyslij` (bez `--wyslij` — sam podgląd liczby odbiorców) | wiadomości w kolejce poczty, jedna na konto |
| 3. Archiwum wersji odchodzącej | w dniu wejścia w życie | wpis w `archiwum-prawne.json` (wersja, od, do, commit z ostatnim brzmieniem, dokumenty), potem `node tools/dokumenty/archiwum.mjs` | `node tools/dokumenty/archiwum.mjs --sprawdz` |
| 4. Nowe brzmienie i numer | w dniu wejścia w życie | treść w `tresc-prawna.ts`, `WERSJE` zmienionych dokumentów (wersja, data), `node tools/dokumenty/wersje.mjs` | vitest `src/portal`; pytest `test_dokumenty_prawne.py`, `test_zgody.py`, `test_korespondencja.py` |
| 5. Wydanie aplikacji | w dniu wejścia w życie | bramka i wydanie (koordynator) | strona dokumentu pokazuje nowy numer, wykaz — poprzedni |
| 6. Witryna | po wydaniu | `node narzedzia/przenies-tresc-prawna.mjs` w repozytorium witryny | wersje na witrynie = `WERSJE` |

Nowe konta akceptują nową wersję (rejestr zgód zapisuje numer regulaminu i polityki). Co z kontami
istniejącymi — według rozdz. 14 regulaminu (sprzeciw, wypowiedzenie); brzmienie do opinii radcy.

## 3. Historia wersji do 29.09.2026

Do wprowadzenia tego trybu wszystkie trzy dokumenty miały jeden numer, a treść zmieniała się także bez zmiany
numeru. Archiwum pokazuje **ostatnie brzmienie** każdej wersji (stan tuż przed zmianą numeru) — daty wdrożeń
sprzed 28.09.2026 11:11 nie zachowały się, więc nie da się odtworzyć, które pośrednie brzmienie widział
który klient.

| Wersja | Obowiązywała | Ostatnie brzmienie (commit) | Zmiany pliku pod tym numerem |
|---|---|---|---|
| 1.0 | 20.09–28.09.2026 | `20504df` | `f0a53ff` (20.09), `3da223c` (21.09), `12aa3ee`, `5618d0f`, `89050fa` (24.09), `0f2d19e` (28.09) |
| 1.1 | 28.09.2026 | `44ac715` | `b28d625` (28.09 — adres kontaktowy) |
| 1.2 | 28.09.2026 | `e9ceffe` | — |
| 1.3 | od 28.09.2026 (obowiązuje) | — | `5e07acb` (28.09, Z36 — dane rejestrowe usługodawcy; do akceptacji: PROJEKT-1.4 pytanie 4) |

## 4. Do decyzji (D40) i opinii radcy (Z02)

1. **Co jest zmianą istotną.** Propozycja: istotna — zakres usługi, ceny i sposób ich zmiany, okres próbny,
   odpowiedzialność, reklamacje, odstąpienie, nowe kategorie danych, cele i odbiorcy; redakcyjna — pisownia,
   numeracja, odsyłacze, dane kontaktowe i identyfikacyjne bez zmiany praw i obowiązków. Zmiana redakcyjna też
   dostaje nowy numer (np. 1.3.1), ale bez 14 dni wyprzedzenia.
2. **Zmiany bez nowego numeru w wersjach 1.0 i 1.1** (tabela w rozdz. 3) — czy wymagają działań wobec klientów,
   którzy zawarli umowę w tym czasie.
3. **Informacja o plikach cookie** — `nexus-cli zmiana-dokumentow` zna tylko regulamin i politykę prywatności.
   Czy zmiana informacji o cookies wymaga zapowiedzi? Dziś polecenie nie ma na nią drogi.
4. **Zakres archiwum** — czy „ostatnie brzmienie wersji” wystarcza, czy archiwizować każde opublikowane brzmienie.
