<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# mockupy-archiwum

Archiwum niedokończonej biblioteki scen mockupów identyfikacji wizualnej (Blender 5.2, Cycles CPU), budowanej 28.09.2026 na serwerze. Prace zatrzymano decyzją właściciela. To **nie** jest biblioteka dla agenta Nexusa: nie trafiła do `$DANACO_NEXUS_1_PROGRAMS_DIR` ani do rejestru programów, nie jest w gicie. Na serwer w `$DANACO_NEXUS_1_PROGRAMS_DIR/zasoby/sceny-mockupow` i `$DANACO_NEXUS_1_PROGRAMS_DIR/bin/mockup` została pierwsza wersja (wizytówka w BlenderProc), której ta praca nie zmieniła.

Przegląd: `przeglad-calosc.jpg`, `przeglad-detal.jpg` (końcowe podglądy wszystkich scen).

## Sceny i stan

Każda scena to skrypt `scena.py`, który buduje całą scenę od zera. Plików `.blend` nie ma; można je zapisać opcją `--zapisz-blend`. Każda scena ma dwa ujęcia (`calosc`, `detal`) i działa z samym `--logo` + `--kolor`. Czasy zmierzono 28.09.2026 przy 1600×1067 i 160 próbkach, na serwerze współdzielonym (obciążenie 30–200), więc są zawyżone. Wizytówka na wolnym serwerze liczyła się ok. 40 s na ujęcie.

| Grupa | Scena | Stan | Czas: całość / detal |
|---|---|---|---|
| papier | wizytowka | gotowa | 51 s / 44 s |
| papier | papier-firmowy | gotowa | 89 s / 115 s |
| papier | koperta-dl | gotowa | 194 s / 163 s |
| papier | teczka | gotowa | 107 s / 139 s |
| papier | notes | gotowa | 108 s / 141 s |
| papier | pieczatka | gotowa | 197 s / 276 s |
| opakowania | kubek | gotowa | 267 s / 392 s |
| opakowania | torba | gotowa; ostatni render nieobejrzany | 223 s / 255 s |
| opakowania | pudelko | gotowa | 64 s / 137 s |
| opakowania | butelka | całość gotowa, detal ze starszym kadrem | 205 s / 177 s |
| przestrzen | szyld | gotowa, plama na ścianie o zmierzchu | 348 s / 191 s |
| przestrzen | recepcja | gotowa | 367 s / 445 s |
| przestrzen | citylight | gotowa | 80 s / 160 s |
| przestrzen | billboard | gotowa | 75 s / 282 s |
| przestrzen | plakat | tylko całość | 191 s / — |
| przedmioty | identyfikator | gotowa | 149 s / 179 s |
| przedmioty | urzadzenia | gotowa (laptop + telefon) | 260 s / 242 s |
| przedmioty | koszulka | tylko podglądy (p5 sitodruk, p6/p11 haft) | — |
| przedmioty | naklejka | tylko podglądy (p2, p4 holo) | — |

Szczegóły, opcje i dokładne polecenia są w `<grupa>/<scena>/README.md`. Końcowe obrazy leżą w `<grupa>/podglady/`.

## Układ

- `wspolne/mk.py` — wspólna biblioteka, z której korzysta każda scena:
  - render: Cycles CPU, odszumianie OIDN, AgX;
  - otoczenie HDRI, światło kluczowe i blenda, kamera z głębią ostrości;
  - materiał druku z wykończeniami: mat, satyna, połysk, softtouch, folia (złoto, srebro, miedź, holo), tłoczenie wypukłe i wklęsłe, lakier UV;
  - materiały PBR z ambientCG i Poly Haven, znak 3D z SVG/PNG, skład grafiki z logo.
- `wspolne/bin/mockup` — polecenie uruchamiające (lista scen, `--help`, render); `wspolne/przyklady/wejscia/` — grafiki testowe marki Nexus; `wspolne/grafiki-testowe-zrodla/` — HTML, z którego powstały.
- `wspolne/render.sh`, `wspolne/BRIEF.md` — narzędzie i brief, którymi budowano sceny.
- `<grupa>/wspolne` — dowiązanie do `../wspolne`, bo `scena.py` importuje `../wspolne/mk.py`.

## Jak odtworzyć render

Potrzebne:
- Blender 5.2 z `$DANACO_NEXUS_1_PROGRAMS_DIR/3d/blender/program/blender`.
- Na serwer zasoby CC0:
  - tekstury: `$DANACO_NEXUS_1_PROGRAMS_DIR/zasoby/3d/{ambientcg,polyhaven/tekstury}`;
  - modele: `$DANACO_NEXUS_1_PROGRAMS_DIR/zasoby/3d/polyhaven/modele`;
  - HDRI: `$DANACO_NEXUS_1_PROGRAMS_DIR/zasoby/media/blender/polyhaven-hdri-pelne`.
- Do znaku 3D: `potrace`, `resvg` albo `rsvg-convert`.

```bash
cd <katalog archiwum>
MOCKUP_KATALOG=$PWD wspolne/bin/mockup                     # lista scen
MOCKUP_KATALOG=$PWD wspolne/bin/mockup kubek --help        # opcje
W=$PWD/wspolne/przyklady/wejscia
MOCKUP_KATALOG=$PWD wspolne/bin/mockup kubek --logo $W/mark-white-2048.png --kolor '#15131A' --ujecie oba -o /tmp/kubek.png
# bez polecenia: blender -b --factory-startup --python opakowania/kubek/scena.py -- --logo ... -o wynik.png
```

`--podglad` daje połowę rozdzielczości i 32 próbki, czyli kilka sekund na ujęcie.

## Co zostało do zrobienia, gdyby wracać

- Dokończyć końcowe rendery: koszulka, naklejka, detal plakatu, nowy detal butelki.
- Usunąć plamę na ścianie szyldu o zmierzchu.
- Zmierzyć czasy seryjnie na wolnym serwerze: `wspolne/examples/build.sh` plus plik `polecenia.txt` do uzupełnienia.
- Opublikować w `$DANACO_NEXUS_1_PROGRAMS_DIR/zasoby/sceny-mockupow`, zastąpić `bin/mockup` i zaktualizować wpis `mockup` w rejestrze `dodatki-grafika.json`, jeśli właściciel wróci do tematu.
- Rozszerzenia: zestaw stationery (flat lay), torba materiałowa, czapka i bluza, ekran tabletu, pojazd firmowy, flaga lub roll-up, opakowanie typu kubek na wynos.

Licencja: skrypty własne (Danaco); zasoby ambientCG i Poly Haven — CC0.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
