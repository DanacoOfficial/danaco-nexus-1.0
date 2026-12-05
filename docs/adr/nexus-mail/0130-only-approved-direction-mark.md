<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0130-only-approved-direction-mark.md -->
<!-- Responsibility:   Documents 0130-only-approved-direction-mark.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0130: W aplikacjach tylko zatwierdzony kierunek znaku — bez kierunku zapasowego

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/brand/scripts/mark.py`, `aplikacja/packages/brand/scripts/build-assets.py`, `aplikacja/packages/brand/directions/`, `aplikacja/packages/brand/README.md`
- Uzupełnia: ADR-0089 (wybór znaku), ADR-0091 (zasoby znaku w aplikacjach web)
- Wynika z: decyzji właściciela z 12.10.2026 o zatwierdzeniu znaku „Wysyłka” w palecie „Głębia”

## Kontekst

Do wyboru znaku aplikacje pobierały zasoby kierunku tymczasowego `neutralny` (litery NM na szarym kaflu, bez symbolu i gradientu). Po zatwierdzeniu znaku ten kierunek nie ma roli:
nie jest kandydatem ani znakiem w użyciu, a generator nadal przyjmował status „tymczasowy” i podpowiadał `neutralny` w komunikacie o błędzie. Nic poza dokumentacją i generatorem go nie używa.

## Rozważone warianty

| Kryterium | A. Zostawić kierunek zapasowy | B. Usunąć kierunek i status „tymczasowy” |
|---|---|---|
| Ryzyko wdrożenia znaku, którego właściciel nie wybrał | zostaje (po pomyłce w `active.txt`) | znika: generator i skrypty aplikacji przyjmują tylko status „zatwierdzony” |
| Zgodność z zasadą jednego znaku produktu | nie | tak |
| Koszt | zero | usunięcie jednego pliku, zmiana stałej i dwóch komunikatów |

## Decyzja

Wybrany wariant: usunięcie kierunku zapasowego i statusu „tymczasowy”.

1. Usunięty jest plik `directions/neutralny.json`.
2. Generator i skrypty aplikacji przyjmują wyłącznie kierunek o statusie „zatwierdzony” (`USABLE_STATUSES` w `mark.py`); kierunek bez statusu, odrzucony albo będący kandydatem buduje się tylko jawnym `--direction` i `--out` poza `dist/`.
3. Kierunki odrzucone z wcześniejszych rund (w tym poprzedni znak z gradientem Aurora) zostają jako historia wyboru; generator ich nie buduje do aplikacji, a gradient Aurora pozostaje znakiem Danaco Nexus.

## Konsekwencje

- Zmiana znaku wymaga nowej decyzji właściciela i nowego kierunku o statusie „zatwierdzony”; do tego czasu `active.txt` wskazuje `dispatch-depth`.
- Skrypty desktopu i telefonu (zakres klientów) sprawdzają status kierunku; przy statusie „zatwierdzony” działają bez zmian.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
