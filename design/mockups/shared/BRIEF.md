# Brief: sceny mockupow identyfikacji (Danaco Nexus, serwer ns341156)

Budujesz sceny do biblioteki mockupow, ktorymi agent Nexusa pokazuje klientowi projekt (logo, identyfikacja, druk)
na realistycznych nosnikach. Poziom STUDIO: fotorealizm, swiatlo, materialy PBR, glebia ostrosci, kompozycja
jak w dobrym zdjeciu produktowym. NIE plaskie, kiczowate mockupy. Wynik ma wygladac jak zdjecie z sesji.

## Srodowisko
- Kod piszesz LOKALNIE w: /danaco-nexus/danaco-user/admin/tmp/claude-1001/-danaco-projekty-danaco-nexus/840899d2-1938-449b-9a97-9a51ef70c3c1/scratchpad/mockupy/
  - wspolne/mk.py  - wspolna biblioteka (PRZECZYTAJ CALA przed praca). Nie zmieniaj istniejacych sygnatur ani zachowania,
    bo korzystaja z niej inne sceny rownolegle. Pomocnicze funkcje trzymaj w swoim scena.py. Jesli znajdziesz BLAD w mk.py,
    zrob minimalna poprawke (Edit, jedna zmiana) i opisz ja w raporcie.
  - wizytowka/scena.py, papier-firmowy/scena.py - gotowe wzorce scen (przeczytaj oba).
  - przyklady/wejscia/ - grafiki testowe marki Nexus (logo PNG/SVG, papier-a4.png, koperta-dl.png, teczka-okladka.png,
    teczka-folia.png, identyfikator.png, billboard-6x3.png, plakat-a3.png, plakat-a3-praca.png, ekran-laptop.png, ekran-telefon.png).
    mark-white-2048.png = bialy znak (luk z kropka), mark-dark-2048.png = ciemny, monogram-2048.png = znak w gradiencie Aurora,
    logo-horizontal-on-light/-on-dark/-mono-white/-mono-dark-2048.png, logo-vertical-*, symbol.svg (znak w zaokraglonym kwadracie z gradientem).
    Kolory marki: Night #15131A, Ink #1D1B22, Cream #FBF9F7, tlo ciemne #0D0F17, Iris #7B5CFF, Aurora #FF8A5B→#F2528F→#7B5CFF→#3BA7FF.
- Render: skrypt /danaco-nexus/danaco-user/admin/tmp/claude-1001/-danaco-projekty-danaco-nexus/840899d2-1938-449b-9a97-9a51ef70c3c1/scratchpad/render.sh
    render.sh <scena> <nazwa-podgladu> [opcje mockup ...]
  wysyla scene + wspolne/ + przyklady/ na serwer (ssh admin@10.10.0.2), uruchamia `mockup` (Blender 5.2.1, Cycles CPU, 32 watki)
  i kopiuje PNG do /danaco-nexus/danaco-projects/danaco-nexus/.tmp/przeprowadzka/wp-dodatki/mockupy-podglad/<nazwa>[-calosc|-detal].png.
  Sciezki wejsc pisz jako '$W/plik.png' (w apostrofach; $W = przyklady/wejscia na serwerze). Przyklad:
    render.sh kubek kubek-proba --logo '$W/mark-white-2048.png' --kolor '#15131A' --ujecie oba --podglad
  --podglad = polowa rozdzielczosci, 32 probki (kilka sekund) - do iteracji. Koncowy render BEZ --podglad (1600x1067, 160 probek).
  Wydruk "ZAPISANO ... czas=XX s" - zapisz czasy koncowych renderow.
  Blad: skrypt pokazuje koniec dziennika Blendera. Bezposredni dostep: ssh -i /danaco-nexus/danaco-user/admin/.ssh/admin -o IdentitiesOnly=yes admin@10.10.0.2
  (katalog roboczy /danaco-nexus/danaco-user/admin/tmp/mockupy-dev; lib/ = kopia biblioteki, out/ = wyniki).
- Serwer jest wspoldzielony (instalacje innych programow, inni agenci renderuja rownolegle): nie przerywaj cudzych procesow,
  nie instaluj niczego. Nie ruszaj /danaco-nexus/danaco-programs (publikacje robi koordynator).
- OBEJRZYJ kazdy wynik narzedziem Read (PNG z katalogu podgladow). Laczenie obok siebie: magick a.png b.png +append -resize 2000x /tmp/x.png
  (uzyj katalogu scratchpad zamiast /tmp). Poprawiaj, az wyglada profesjonalnie. Typowo 4-8 iteracji na scene.

## Zasoby 3D na serwerze
- Tekstury: /danaco-nexus/danaco-programs/zasoby/3d/ambientcg/<Nazwa>/ (…_Color.jpg, _Roughness.jpg, _NormalGL.jpg) i
  /danaco-nexus/danaco-programs/zasoby/3d/polyhaven/tekstury/<nazwa>/ (_diff_, _rough_, _nor_gl_) - mk.material_pbr(nazwa_mat, "<katalog>") je laduje;
  gotowe presety w mk.POWIERZCHNIE (beton, tynk, dab, dab-jasny, orzech, ciemne-drewno, len, terrazzo, kraft, skora, marmur ...).
- Modele glTF Poly Haven: /danaco-nexus/danaco-programs/zasoby/3d/polyhaven/modele/<nazwa>/ -> mk.importuj_gltf("nazwa") (np. potted_plant_01,
  potted_plant_02, desk_lamp_arm_01, wine_bottles_01, cardboard_box_01, modern_coffee_table_01, tea_set_01, street_lamp_01,
  fancy_picture_frame_01, hanging_picture_frame_02, book_encyclopedia_set_01, modern_arm_chair_01, steel_frame_shelves_01 ...;
  lista: ssh ... ls /danaco-nexus/danaco-programs/zasoby/3d/polyhaven/modele). Rekwizyty dodawaj oszczednie, dla kompozycji i skali.
- HDRI: 997 plikow Poly Haven 2k: /danaco-nexus/danaco-programs/zasoby/media/blender/polyhaven-hdri-pelne/<nazwa>_2k.hdr (--hdri <nazwa>);
  np. studio_small_08, white_studio_02, ferndale_studio_08, photo_studio_loft_hall, modern_buildings_2, urban_street_01, potsdamer_platz,
  canary_wharf, office..., (ls na serwerze).
- Krojów pisma na serwerze prawie nie ma (DejaVu, Liberation) - tekst dawaj jako grafike, znak 3D z SVG/PNG przez mk.logo_3d().

## Wzorzec sceny (trzymaj sie go)
- Katalog <scena>/ z plikiem scena.py. Wiersz 1 pliku: docstring zaczynajacy sie od '"""Opis jednym zdaniem' (mockup wypisuje ten wiersz na liscie scen).
  Docstring = opis, skad grafika (proporcje w mm/px), ujecia, 2 przyklady wywolania. Potem sys.path + import mk jak w wzorcach.
- p = mk.parser(__doc__, <domyslne sceny>); wlasna grupa opcji; a = mk.argumenty(p); mk.nowa_scena(a).
- Grafika nosnika: wlasna opcja (np. --nadruk, --etykieta, --ekran) ALBO --logo + --kolor -> mk.sklad(...) (zwraca tez maske znaku
  dla --folia/--tloczenie/--lakier 'auto'). Scena ma dzialac z samym --logo.
- Wykonczenia jako parametry tam, gdzie to ma sens dla nosnika: --wykonczenie mat|satyna|polysk|softtouch, --folia, --kolor-folii,
  --tloczenie (+ --tloczenie-typ), --lakier - przez mk.material_druku(..., folia=mk.maska(a.folia, auto), ...). Materialy wlasne
  (ceramika, szklo, tkanina, metal, akryl) - Principled BSDF z realnymi wartosciami; parametr koloru/materialu nosnika (np. --szkliwo, --papier-torby).
- REALNA SKALA w metrach (kubek 0.095 m, A4 0.21x0.297, szyld kilka metrow). Swiatlo: HDRI (mk.swiat) + swiatlo kluczowe
  (mk.oswietlenie_stolowe albo wlasne mk.swiatlo); cienie kontaktowe (obiekt lezy/stoi na geometrii); lekka glebia ostrosci (mk.kamera / kamera_orbita, przyslona).
- DWA ujecia minimum: 'calosc' i 'detal' -> mk.renderuj(a, {"calosc": f1, "detal": f2}). Detal = zblizenie na znak/wykonczenie.
- Geometria: wymodeluj porzadnie (zaokraglone krawedzie przez BEVEL, grubosc materialu, realne proporcje, UV tak, by grafika nie byla
  rozciagnieta). Uzyj bmesh / mk.siatka / mk.kartka / mk.arkusz / mk.zaokraglony_prostopadloscian / modyfikatory.
- Zadnych bialych pustych tel: blat PBR, sciana, tlo studyjne (--blat studio + --kolor-tla) albo otoczenie.
- Czas renderu koncowego docelowo < 2 min na ujecie przy 1600x1067 (szklo/tkaniny moga dluzej - wtedy podaj).

## README sceny (<scena>/README.md, po polsku, krotko)
# <scena> ; 1 akapit co to jest; "## Opcje" - lista wlasnych opcji sceny (wspolne: odeslanie do README glownego);
"## Przyklad" - dokladne polecenia uzyte do podgladu (z nazwami plikow z przyklady/wejscia); "## Ujecia";
"## Czas renderu" - "28.09.2026, 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer współdzielony): całość NN s, detal NN s";
"## Zasoby" - uzyte tekstury/HDRI/modele (CC0).

## Raport koncowy (Twoja odpowiedz)
Dla kazdej sceny: nazwa, sciezki podgladow (calosc, detal), czasy renderu, pelne polecenie przykladu, lista opcji wlasnych,
ewentualne poprawki w mk.py, znane ograniczenia. Krotko.
