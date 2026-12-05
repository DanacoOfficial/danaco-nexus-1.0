# Mockupy – grupa PRZEDMIOTY (stan 28.09.2026, prace zakończone decyzją właściciela)

Każda scena: `<scena>/scena.py` (Blender 5.2, korzysta z `wspolne/mk.py` bez zmian) i `<scena>/README.md` (opcje, przykłady, zasoby CC0). Plików .blend nie ma – sceny budowane w całości ze skryptu. Podglądy w `podglady/`.

| Scena | Stan | Podglądy |
|---|---|---|
| identyfikator | gotowa, render końcowy 1600×1067/160 próbek (149 s + 179 s) | identyfikator-calosc/-detal.png; wariant etui + `--logo`: identyfikator-p7-calosc.png (podgląd) |
| urzadzenia | gotowa, render końcowy (260 s + 242 s) | urzadzenia-calosc/-detal.png; wariant grafit + `--logo`: urzadzenia-p3-calosc.png (podgląd) |
| koszulka | gotowa w podglądzie; render końcowy przerwany (proces zatrzymany) | sitodruk: koszulka-p5-calosc/-detal.png; haft + melanż: koszulka-p6-calosc.png, koszulka-p11.png (detal haftu) |
| naklejka | gotowa w podglądzie; render końcowy przerwany | naklejka-p2-calosc/-detal.png (monogram), naklejka-p4-calosc/-detal.png (holo, 3 wzory) |

Znane ograniczenia: koszulka tylko flat lay (bez wieszaka), haft jako relief z mapy wysokości; w naklejce jasny znak na białym marginesie jest niewidoczny (użyć `--kolor-marginesu` albo holo); karabińczyk identyfikatora uproszczony (drut przez otwór, karta nie jest unoszona).
