# Lokalizacja serwera ns341156

| | |
|---|---|
| **Status** | Ustalenie techniczne — **serwer stoi we Francji, w Unii Europejskiej**. Nazwę centrum danych potwierdza właściciel w panelu dostawcy (decyzja D42) |
| **Data** | 2026-09-29 |
| **Dokumenty powiązane** | [Umowy powierzenia](DPA.md) — wiersz „Dostawca serwera”; [Rejestr czynności](REJESTR-CZYNNOSCI.md) |
| **Zasada** | Każde zdanie dla klienta o tym, gdzie leżą dane, musi wynikać z tego dokumentu |

## 1. Dowody

| Źródło | Wynik z 29.09.2026 | Co z tego wynika |
|---|---|---|
| Trasa pakietów z serwera: `mtr -r -w -c 2 -m 12 1.1.1.1` | 1. skok `vss-9a-6k.fr.eu` — przełącznik sieci OVH we Francji; 6. skok `par-th2-sbb1-nc5.fr.eu` — szkielet OVH w Paryżu (TH2), po 4,3 ms | serwer pracuje w sieci OVH we Francji, w centrum danych kilka milisekund od Paryża |
| Rejestr adresów (RDAP RIPE) dla 5.39.69.152 | OVH SAS, kraj FR | adres z francuskiej puli OVH; sam rejestr nie przesądza o centrum danych |
| Odwrotny DNS 5.39.69.152 | `mail.danaco-nexus.pl.` | nazwa ustawiona przez nas, bez informacji o miejscu |

Trasa pakietów rozstrzyga kraj: urządzenie, z którym serwer łączy się bezpośrednio, należy do francuskiej części
sieci dostawcy. Nie rozstrzyga, które to centrum danych (4 ms do Paryża pasuje do kilku francuskich centrów
dostawcy) — to podaje panel dostawcy przy danych serwera.

## 2. Wnioski dla treści i dokumentów

| Miejsce | Stan | Wniosek |
|---|---|---|
| Aplikacja: strona produktu (`frontend/src/landing/tresc.ts`), główna strona portalu (`portal/strony/Glowna.tsx`), materiały portalu (`docs/portal/tresci-*`) | „Serwer stoi w Unii Europejskiej” (commit 8a73cc3, decyzja D4 z 28.09.2026) | zgodne z dowodami |
| Repozytorium aplikacji | `git grep -i -c 'serwer[a-z]* w Polsce'` → 0 | hasła „Serwer w Polsce” w aplikacji już nie ma |
| Repozytorium witryny (`/danaco-projects/danaco-nexus-1.0/nexus/witryna/repozytorium`) | „Serwer w Polsce” w 8 miejscach (`src/dane/nexus.js`, `src/pages/index.astro`, `src/pages/nexus.astro`) | **nieprawdziwe** — do poprawy w torze witryny przed jej publikacją, ta sama formuła co w aplikacji |
| Polityka prywatności | miejsca serwera nie podaje; rozdz. 7 dotyczy dostawców spoza EOG | serwer do nich nie należy — bez zmian |
| Umowa powierzenia z dostawcą serwera ([DPA.md](DPA.md)) | przekazania poza EOG nie ma | wiersz uzupełniony; sama umowa nadal czeka na D19 |

## 3. Do potwierdzenia przez właściciela (D42)

W panelu dostawcy, w danych serwera ns341156, odczytać nazwę centrum danych i wpisać ją tutaj z datą:

| Centrum danych | Kto sprawdził | Data |
|---|---|---|
| — | — | — |

Sprawdzenie ponowne: przy przeniesieniu serwera, zmianie dostawcy albo nowej maszynie (kolejny wiersz tabeli).
