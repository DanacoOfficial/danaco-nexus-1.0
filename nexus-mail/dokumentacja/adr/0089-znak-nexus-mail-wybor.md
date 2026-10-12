# ADR-0089: Znak Nexus Mail — wybór kierunku (następca ADR-0013)

- Status: **proponowana**; wybór należy do właściciela, żaden kierunek nie jest przyjęty
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/brand`, `dokumentacja/system-projektowy/znak-kierunki.md`, `znak-zasady-uzycia.md`
- Zastąpi: ADR-0013 po decyzji właściciela

## Kontekst

Właściciel stwierdził, że Nexus Mail nie ma logotypu. Gradient Aurora jest zatwierdzony wyłącznie dla znaku Danaco Nexus (koncepcja C3), więc znak z ADR-0013
(dwa łuki jako m na Aurorze) nie obowiązuje. Zlecenie (F3) wymaga wyboru według kryteriów: czytelność 16 px, ikona mobilna, jeden kolor, spójność z Nexusem,
odrębność. Do czasu decyzji w aplikacjach jest w użyciu kierunek tymczasowy `neutralny` (litery NM na jednolitym szarym kaflu, bez gradientu i symbolu), który nie jest kandydatem.

## Kandydaci

Pięć kierunków w `aplikacja/packages/brand/dokumentacja/kierunki-2026-10/` (plansze, SVG, test 16, 32 i 64 px, makiety) i definicje w `aplikacja/packages/brand/directions/`.

| Kryterium | 1 Adres | 2 Odebrane | 3 Gołąb powrotny | 4 Znaczek | 5 Dwa kafle |
|---|---|---|---|---|---|
| Czytelność 16 px | z ubytkami | z ubytkami | czytelny | z ubytkami | czytelny |
| Ikona mobilna | dobra | dobra | dobra | dobra | dobra |
| Jeden kolor | dobra | dobra | dobra | średnia | dobra |
| Spójność z Nexusem | wysoka | wysoka | niska (celowo) | niska | średnia |
| Odrębność | średnia (Nexus One) | średnia (łuk rodzica) | wysoka | wysoka | niska (ikona kopiowania) |
| Wobec gradientu Aurora | własny gradient, wymaga zgody | własny gradient, wymaga zgody | niezależny | niezależny | niezależny |

Źródło ocen: `dokumentacja/system-projektowy/znak-kierunki.md` (pomiary na arkuszu podglądu) i plansze kierunków. Rekomendacja robocza z `kierunki-2026-10/README.md` nie jest decyzją.

## Decyzja

**Brak.** Pole wyboru: ______ (wypełnia właściciel). Pytania do rozstrzygnięcia: który kierunek lub kolejna runda; czy Nexus Mail zostaje w rodzinie formalnej (kafel, linia, punkt);
zgoda na własny gradient kierunków 1 i 2; zatwierdzenie księgi znaku.

## Po decyzji (kolejność)

1. W `aplikacja/packages/brand/directions/` ustawić status wybranego kierunku `zatwierdzony` i wpisać jego identyfikator w `aktywny.txt`.
2. Zbudować zasoby (`pnpm --filter @nexus-mail/brand build`) i ponownie zbudować aplikacje (web: `pnpm sync-brand`; desktop i mobile: własne skrypty).
3. Zatwierdzić księgę znaku (`znak-zasady-uzycia.md`), potwierdzić wartości liczbowe na wybranym znaku.
4. Zmienić status tego ADR na „przyjęta”, ADR-0013 na „zastąpiona”, zaktualizować `DECYZJE.md`.
5. Stare artefakty z niezatwierdzonym znakiem (instalatory, paczki) usunąć przy następnej budowie.

## Konsekwencje

- Do decyzji kod i dokumenty nie wskazują żadnego z pięciu kierunków jako docelowego.
- Wybór nie wymaga zmian w komponentach: `Logo` przyjmuje znak jako parametr.
