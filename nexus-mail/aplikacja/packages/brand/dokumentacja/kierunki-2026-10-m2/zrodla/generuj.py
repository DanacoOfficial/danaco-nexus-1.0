#!/usr/bin/env python3
"""Generates the four direction definitions of the second set of the letter m (the new constructions) into this folder.

The glyphs of two directions (Wstęga, Pióro) are swept by a flat nib along a skeleton, so their outlines are computed
here, not drawn by hand; the others are written out. Run it to refresh the JSON files after changing a parameter:

    python3 generuj.py            # writes *.json next to this script

The JSON files are the only input of `scripts/build-directions.py --directions`.
"""
import json
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent
TILE = 84.0
OFFSETS = (0, 0.38, 0.72, 1)

# Machine reading of the sheet (SSIM of the plain mark at 16 and 32 px, filled in after the build).
SSIM = {
    "wstega": ("0,69", "0,84"),
    "pioro": ("0,64", "0,80"),
    "ciecie": ("0,59", "0,79"),
    "matryca": ("0,63", "0,81"),
}

PALETTES = {
    "Kraft": ("papier pakowy: brąz, bursztyn i ochra", ["#6B4421", "#946027", "#B07429", "#BD7F2D"]),
    "Mgła": ("poranna mgła: granat, szarofiolet i jasny fiolet w niskim nasyceniu", ["#2D2C5C", "#47478C", "#6867B0", "#8280C4"]),
    "Atrament": ("atrament: prawie czarny granat przechodzący w indygo", ["#0B1030", "#1B2466", "#2F3596", "#4A44BC"]),
    "Sepia": ("stary list: ciemny brąz, kawa i karmel", ["#2B1D18", "#573728", "#845337", "#A06A42"]),
    "Miedź": ("miedź: grafit przechodzący w miedź", ["#22232B", "#47353A", "#8A4932", "#B9623A"]),
    "Wino": ("wino: burgund, malina i róż", ["#3A102E", "#6A1D4B", "#9B2A5E", "#BF3F6B"]),
    "Mech": ("fosfor monitora: ciemna zieleń, szmaragd", ["#0F2E24", "#1B5240", "#2D7A5B", "#3F8F6A"]),
    "Bursztyn": ("terminal: rdza, cegła i bursztyn", ["#5A1E10", "#932F18", "#BF4A1A", "#CF6A1E"]),
}


def luminance(color: str) -> float:
    channels = [int(color.lstrip("#")[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(color: str) -> float:
    return 1.05 / (luminance(color) + 0.05)


def gradient(name: str, role: str) -> dict:
    description, colors = PALETTES[name]
    worst = min(contrast(c) for c in colors)
    return {
        "name": name,
        "opis": f"{description}. {role} Biel znaku ma na każdym przystanku kontrast co najmniej {str(round(worst, 1)).replace('.', ',')}:1.",
        "stops": [[o, c] for o, c in zip(OFFSETS, colors)],
    }


# ---------- geometry helpers ----------
def area(q):
    return sum(q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1] for i in range(4)) / 2


def nib(points, angle, length):
    """Outline of a flat nib of the given length and angle swept along the points (quads of one orientation)."""
    th = math.radians(angle)
    dx, dy = math.cos(th) * length / 2, -math.sin(th) * length / 2
    quads = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        q = [(x0 - dx, y0 - dy), (x0 + dx, y0 + dy), (x1 + dx, y1 + dy), (x1 - dx, y1 - dy)]
        quads.append(q[::-1] if area(q) < 0 else q)
    return quads


def bbox(quads):
    xs = [x for q in quads for x, _ in q]
    ys = [y for q in quads for _, y in q]
    return min(xs), min(ys), max(xs), max(ys)


def quads_path(quads, shift=(0.0, 0.0)):
    sx, sy = shift
    return "".join("M" + "L".join(f"{x + sx:.1f} {y + sy:.1f}" for x, y in q) + "Z" for q in quads)


def bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append(
            (
                u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
            )
        )
    return out


def line(a, b, n):
    return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]


def arc(cx, cy, r, a0, a1, n=30):
    return [
        (cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy - r * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
        for i in range(n + 1)
    ]


def centred(quad_groups):
    """Shift that puts the bounding box of all quads in the middle of the 84 x 84 box."""
    x0, y0, x1, y1 = bbox([q for group in quad_groups for q in group])
    return (TILE / 2 - (x0 + x1) / 2, TILE / 2 - (y0 + y1) / 2)


# ---------- the four constructions ----------
def wstega():
    """One ribbon folded twice: flat cross-section 12, seen at 6 degrees, so it narrows to a line at every fold."""
    a, radius, y0, foot, width, angle = 18.0, 12.5, 40.0, 68.0, 12.0, 6.0
    b, c = a + 2 * radius, a + 4 * radius
    up1 = line((a, foot), (a, y0), 18) + arc(a + radius, y0, radius, 180, 90)[1:]
    dn1 = arc(a + radius, y0, radius, 90, 0) + line((b, y0), (b, foot), 18)[1:]
    up2 = arc(b + radius, y0, radius, 180, 90)
    dn2 = arc(b + radius, y0, radius, 90, 0) + line((c, y0), (c, foot), 18)[1:]
    front = [nib(p, angle, width) for p in (up1, up2)]
    back = [nib(p, angle, width) for p in (dn1, dn2)]
    shift = centred(front + back)
    front_path = "".join(quads_path(g, shift) for g in front)
    back_path = "".join(quads_path(g, shift) for g in back)
    glyph = [
        f'<path d="{front_path}" fill="{{ink}}"/>',
        f'<path d="{back_path}" fill="{{ink}}" fill-opacity="0.55"/>',
    ]
    knock = [f'<path d="{front_path}{back_path}" fill="{{ink}}"/>']
    return glyph, None, knock


def pioro():
    """A cursive italic m written with a flat nib (12 wide, 15 degrees): thick down, thin up and along the arch."""
    def skeleton():
        p = []
        p += bezier((13, 40), (14, 37), (16, 35), (18, 34), 8)
        p += line((18, 34), (18, 64), 18)[1:]
        p += line((18, 64), (18, 46), 8)[1:]
        p += bezier((18, 46), (19, 34), (40, 32), (41, 42), 16)[1:]
        p += line((41, 42), (41, 64), 14)[1:]
        p += line((41, 64), (41, 46), 8)[1:]
        p += bezier((41, 46), (42, 34), (63, 32), (64, 42), 16)[1:]
        p += line((64, 42), (64, 60), 10)[1:]
        p += bezier((64, 60), (64, 65), (68, 66), (72, 61), 10)[1:]
        return p

    sk = skeleton()
    big = nib(sk, 15, 12)
    small = nib(sk, 28, 14)
    shift = centred([big])
    shift_small = centred([small])
    glyph = [f'<path d="{quads_path(big, shift)}" fill="{{ink}}"/>']
    glyph_small = [f'<path d="{quads_path(small, shift_small)}" fill="{{ink}}"/>']
    return glyph, glyph_small, None


def ciecie():
    """A white card (the family tile at 75 %) cut by one slit of 8 in the shape of an m; the slit opens at the bottom edge."""
    # Centre line: legs x = 22, 42, 62, arcs R 10 with the spring line at y = 48; half width 4 -> radii 14 and 6.
    outer, inner = 14.0, 6.0
    cy = 48.0
    top = cy - outer
    # One closed outline of the slit (no self-overlap): around the left leg, over arch 1 and 2, down the right leg and back
    # up along the inner edges.
    cross = cy - math.sqrt(outer**2 - 10.0**2)  # where the two outer arcs meet above the middle leg
    outline = (
        f"M18 90V{cy}A{outer} {outer} 0 0 1 42 {cross:.2f}A{outer} {outer} 0 0 1 66 {cy}V90H58V{cy}"
        f"A{inner} {inner} 0 0 0 46 {cy}V90H38V{cy}A{inner} {inner} 0 0 0 26 {cy}V90Z"
    )
    card = '<path d="{squircle}" transform="translate(10.5 8) scale(0.75)" fill="{ink}"/>'
    glyph = [
        f'<defs><mask id="{{uid}}-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="{TILE}" height="{TILE}">'
        f'<rect width="{TILE}" height="{TILE}" fill="#FFFFFF"/><path d="{outline}" fill="#000000"/></mask></defs>',
        f'<g mask="url(#{{uid}}-cut)">{card}</g>',
    ]
    knock = [
        '<path d="{squircle}" transform="translate(10.5 8) scale(0.75)" fill="#000000"/>',
        f'<path d="{outline}" fill="#FFFFFF"/>',
    ]
    return glyph, None, knock, top


def matryca():
    """A 7 x 4 matrix of small tiles (the family superellipse); the empty cell between the humps holds the round module."""
    bitmap = [".XX.XX.", "X..X..X", "X..X..X", "X..X..X"]

    def build(cell, gap, rows):
        width = 7 * cell + 6 * gap
        height = len(rows) * cell + (len(rows) - 1) * gap
        x0, y0 = TILE / 2 - width / 2, TILE / 2 - height / 2
        parts = []
        dot = None
        for r, row in enumerate(rows):
            for i, ch in enumerate(row):
                x, y = x0 + i * (cell + gap), y0 + r * (cell + gap)
                if ch == "X":
                    parts.append(f"M{x + 2.3:.2f} {y:.2f}H{x + cell - 2.3:.2f}A2.3 2.3 0 0 1 {x + cell:.2f} {y + 2.3:.2f}V{y + cell - 2.3:.2f}A2.3 2.3 0 0 1 {x + cell - 2.3:.2f} {y + cell:.2f}H{x + 2.3:.2f}A2.3 2.3 0 0 1 {x:.2f} {y + cell - 2.3:.2f}V{y + 2.3:.2f}A2.3 2.3 0 0 1 {x + 2.3:.2f} {y:.2f}Z")
                elif ch == "o":
                    dot = (x + cell / 2, y + cell / 2, cell / 2)
        circle = f'<circle cx="{dot[0]:.2f}" cy="{dot[1]:.2f}" r="{dot[2]:.2f}" fill="{{ink}}"/>'
        return [f'<path d="{"".join(parts)}" fill="{{ink}}"/>', circle]

    main = build(7.8, 1.6, [".XXoXX.", "X..X..X", "X..X..X", "X..X..X"])
    return main, None, None


def definitions():
    return [
        {
            "id": "wstega",
            "name": "Wstęga",
            "build": wstega,
            "idea": "Litera m z jednej wstęgi, złożonej dwa razy: idzie w górę, zakręca nad garbem, wraca i zakręca jeszcze raz. W zgięciach wstęga zwęża się do linii, a jej druga strona jest półprzezroczysta.",
            "konstrukcja": "wstęga o płaskim przekroju 12 j. (grubość rodziny), oglądana pod kątem 6°; dwie strony wstęgi: biel i biel 55%",
            "rodzina": "W rodzinie: kafel, 135°, blask, wstęga o grubości 12; bez punktu",
            "uzasadnienie": "Znak nie jest kreską o stałej grubości z zaokrąglonymi końcami, tylko wstęgą: ma przód, tył i zgięcia, w których widać ją od brzegu. Stąd lekkie wcięcia i cień pod garbami zamiast dwóch pełnych łuków. Przekrój wstęgi 12 j. to grubość linii rodziny, a siatka, kafel, blask i krój napisu są bez zmian. Punkt „Twoja AI” nie występuje, bo wstęga nie ma środka okręgu, z którego mógłby wynikać; to jedyny niezmiennik znaczeniowy, którego ten kierunek nie niesie (odstępstwo do decyzji właściciela). Idea: list złożony w harmonijkę, jedna kartka, dwa zgięcia.",
            "zalety": [
                "jedyna konstrukcja z głębią: przód i tył wstęgi, światło i cień bez filtrów",
                "sylwetka lekka, odległa od zaokrąglonych garbów z grubej kreski",
                "ma wprost sens poczty: złożona kartka, wstęga przesyłki",
            ],
            "ryzyka": [
                "w jednym kolorze obie strony wstęgi są jednakowe, więc zostaje sam kształt (m z zwężeniami na zgięciach)",
                "zwężenia na zgięciach są cienkie w 16 px; tam pomaga pełny rysunek bez cienia",
                "bez punktu rodziny (odstępstwo od niezmiennika znaczeniowego)",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "dobra (wstęga bez cienia)",
                "Spójność z Nexusem": "średnia (kafel, grubość 12, gradient; bez punktu)",
                "Odrębność": "bardzo wysoka",
                "Znak bez nazwy": "czyta się jako m zrobione ze wstęgi",
            },
            "palettes": [("Kraft", "Ciepły i papierowy, jak opakowanie przesyłki."), ("Mgła", "Chłodny i cichy: jedyny fioletowo-szary, bez jaskrawości rodziny.")],
        },
        {
            "id": "pioro",
            "name": "Pióro",
            "build": pioro,
            "idea": "Litera m napisana piórem o płaskiej stalówce: pełne pociągnięcia w dół, cienkie w górę i w łuku, wejście z zawijasem. List napisany ręką, a nie wydrukowany.",
            "konstrukcja": "szerokość stalówki 12 j. (grubość rodziny) pod kątem 15°, jedno ciągłe pociągnięcie z powrotami; wynik to obrys, nie linia",
            "rodzina": "W rodzinie: kafel, 135°, blask, szerokość pióra 12; bez punktu",
            "uzasadnienie": "Znak ma modulację grubości, której nie ma żaden znak rodziny, więc litera wygląda na napisaną, a nie narysowaną z kółek. Szerokość stalówki to 12 j., czyli grubość linii rodziny: pełne pociągnięcie w dół ma dokładnie tyle, co linia łuku Nexusa. Kształt litery wynika z ruchu ręki, nie z dwóch łuków: wejście z zawijasem, powrót po lewej nodze, dwa garby, wyjście. Punkt „Twoja AI” nie występuje, bo konstrukcja go nie wymaga; kierunek niesie rodzinę kaflem, kątem 135° i szerokością pióra.",
            "zalety": [
                "najbardziej osobisty znak z czterech: pismo ręczne mówi „list od kogoś”",
                "kontrast grubości daje elegancką sylwetkę, której nie ma dwa garby z kreski",
                "szerokość pióra równa grubości linii rodziny: techniczna spójność z Nexusem",
            ],
            "ryzyka": [
                "cienkie pociągnięcia (ok. 3 j.) w 16 px zlewają się z tłem; dlatego osobny rysunek ze stalówką 14 j. pod kątem 28°",
                "kojarzenie z kaligrafią może sugerować produkt „wytworny” zamiast „codzienny”",
                "bez punktu rodziny (odstępstwo od niezmiennika znaczeniowego)",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "bardzo dobra",
                "Spójność z Nexusem": "średnia (kafel, grubość 12 jako szerokość pióra; bez punktu)",
                "Odrębność": "bardzo wysoka",
                "Znak bez nazwy": "czyta się jako m pisane piórem",
            },
            "palettes": [("Atrament", "Najciemniejszy i najbardziej nasycony, jak atrament."), ("Sepia", "Ciepły i spokojny, jak stary list.")],
        },
        {
            "id": "ciecie",
            "name": "Cięcie",
            "build": ciecie,
            "idea": "Kafel jak koperta rozcięta nożem do listów: biała karta, z której litera m jest wycięta jako szczelina. Litery nie narysowano, ona jest przerwą w kartce.",
            "konstrukcja": "karta = kafel rodziny w skali 75%; szczelina 8 j. w kształcie m (osie nóg 22, 42, 62, łuki R 10), otwarta u dołu; gradient widać w szczelinie i jako ramkę",
            "rodzina": "W rodzinie: kafel w kaflu, 135°, blask; szczelina zamiast kreski; bez punktu",
            "uzasadnienie": "Kierunek odwraca zasadę rodziny: znak nie jest biały na gradiencie, tylko gradient jest widoczny tam, gdzie karta jest przecięta. To przestrzeń negatywna w dosłownym sensie: litera jest przerwą. Karta ma kształt kafla rodziny (superelipsa n = 4,6), więc nie wprowadza obcej formy. Punkt „Twoja AI” nie występuje; kierunek niesie rodzinę kształtem kafla, kątem 135° i blaskiem.",
            "zalety": [
                "najprostszy do narysowania i do wycięcia: jedna karta i jedna szczelina",
                "litera z przestrzeni negatywnej, a nie z kreski; ikona jest jasna i wyróżnia się na ekranie głównym",
                "szczelina 8 j. jest widoczna w 24 px i w jednym kolorze",
            ],
            "ryzyka": [
                "ikona jest w większości biała: na jasnym tle potrzebna jest ramka, którą daje gradient",
                "dwa łuki szczeliny mogą się czytać jak dwa okna lub drzwi",
                "bez punktu rodziny (odstępstwo od niezmiennika znaczeniowego)",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra (jasna ikona)",
                "Jeden kolor": "dobra (szczelina wycięta w karcie)",
                "Spójność z Nexusem": "średnia (kafel, blask, 135°; odwrócony układ barw)",
                "Odrębność": "wysoka",
                "Znak bez nazwy": "czyta się jako m wycięte w kartce",
            },
            "palettes": [("Miedź", "Ciemna, rzemieślnicza ramka wokół białej karty."), ("Wino", "Ciepła i nasycona, z czerwienią pieczątki.")],
        },
        {
            "id": "matryca",
            "name": "Matryca",
            "build": matryca,
            "idea": "Litera m ze zwykłych kafelków, 7 na 4. W zagłębieniu między garbami zamiast kafla jest okrągły moduł: punkt „Twoja AI”, jedyny kafel, który się wyróżnia. Poczta jako ekran, na którym coś świeci.",
            "konstrukcja": "siatka 7 × 4 modułów 7,8 j. z odstępem 1,6 j.; moduł to kafel rodziny w skali (róg r 2,3), jedyny okrągły moduł to punkt",
            "rodzina": "W rodzinie: kafel w kaflu, punkt z konstrukcji, 135°, blask",
            "uzasadnienie": "Znak składa się z kafla rodziny powtórzonego w małej skali, więc forma kafla jest jednocześnie nośnikiem i budulcem. Punkt „Twoja AI” pojawia się dokładnie tam, gdzie wynika z konstrukcji: jako jedyny okrągły moduł w miejscu, w którym siatka zostawia pusty element między garbami. Reszta to siatka, jak w ekranie lub w klawiaturze. Litera nie ma linii o grubości 12 j. (moduł to 7,8 j.), co jest odstępstwem od niezmiennika formalnego, ale zachowuje kafel, kąt, blask i napis.",
            "zalety": [
                "jedyny kierunek, w którym punkt rodziny wynika z konstrukcji, a nie jest doklejony",
                "sylwetka litery wyraźnie inna niż wszystkie dotychczasowe: wzór, nie kreska",
                "dobrze skaluje się w osobnym rysunku 5 × 4 dla 16 i 24 px",
            ],
            "ryzyka": [
                "kojarzy się z pikselowym krojem lub grą; ton jest technologiczny, nie pocztowy",
                "w 16 px siatka 7 × 4 zlewa się: dlatego osobny rysunek 5 × 4",
                "linia 12 j. zastąpiona modułem 7,8 j. (odstępstwo od niezmiennika formalnego)",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "bardzo dobra",
                "Spójność z Nexusem": "średnia do wysokiej (kafel jako budulec, punkt z konstrukcji)",
                "Odrębność": "wysoka",
                "Znak bez nazwy": "czyta się jako m z kafelków",
            },
            "palettes": [("Mech", "Ciemna zieleń ekranu: świeci jedynie biel."), ("Bursztyn", "Bursztynowy terminal: ciepły, mocny kontrast do rodziny.")],
        },
    ]


def small_matryca():
    """A 5 x 4 version for 16 and 24 px: bigger modules, the same construction."""
    cell, gap = 10.6, 2.2
    rows = [".X●X.", "X.X.X", "X.X.X", "X.X.X"]
    width, height = 5 * cell + 4 * gap, 4 * cell + 3 * gap
    x0, y0 = TILE / 2 - width / 2, TILE / 2 - height / 2
    parts = []
    dot = None
    for r, row in enumerate(rows):
        for i, ch in enumerate(row):
            x, y = x0 + i * (cell + gap), y0 + r * (cell + gap)
            if ch == "X":
                parts.append(f"M{x + 3:.2f} {y:.2f}H{x + cell - 3:.2f}A3 3 0 0 1 {x + cell:.2f} {y + 3:.2f}V{y + cell - 3:.2f}A3 3 0 0 1 {x + cell - 3:.2f} {y + cell:.2f}H{x + 3:.2f}A3 3 0 0 1 {x:.2f} {y + cell - 3:.2f}V{y + 3:.2f}A3 3 0 0 1 {x + 3:.2f} {y:.2f}Z")
            elif ch == "●":
                dot = (x + cell / 2, y + cell / 2, cell / 2)
    return [f'<path d="{"".join(parts)}" fill="{{ink}}"/>', f'<circle cx="{dot[0]:.2f}" cy="{dot[1]:.2f}" r="{dot[2]:.2f}" fill="{{ink}}"/>']


def write(spec):
    result = spec["build"]()
    glyph, glyph_small, knock = result[0], result[1], result[2]
    if spec["id"] == "matryca":
        glyph_small = small_matryca()
    (a_name, a_role), (b_name, b_role) = spec["palettes"]
    a, b = gradient(a_name, a_role), gradient(b_name, b_role)
    ssim16, ssim32 = SSIM[spec["id"]]
    ocena = {k: v.replace("{16}", ssim16).replace("{32}", ssim32) for k, v in spec["ocena"].items()}
    document = {
        "id": spec["id"],
        "name": spec["name"],
        "idea": spec["idea"],
        "konstrukcja": spec["konstrukcja"],
        "brandColor": a["stops"][1][1],
        "rodzina": spec["rodzina"],
        "uzasadnienie": spec["uzasadnienie"],
        "gradient": a,
        "gradientB": b,
        "zalety": spec["zalety"],
        "ryzyka": spec["ryzyka"],
        "ocena": ocena,
        "tile": {"shape": "squircle", "fill": {"type": "gradient", "stops": a["stops"]}, "glow": True},
        "palette": {"ink": {"light": "#FFFFFF", "dark": "#FFFFFF"}, "accent": {"light": "#FFFFFF", "dark": "#FFFFFF"}},
        "glyph": glyph,
        "appIcon": {"background": {"type": "gradient", "stops": a["stops"]}, "glow": True, "ink": "#FFFFFF", "accent": "#FFFFFF"},
    }
    if glyph_small:
        document["glyphSmall"] = glyph_small
    if knock:
        document["monoKnock"] = knock
    (OUT / f"{spec['id']}.json").write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(spec["id"], len(json.dumps(document)))


if __name__ == "__main__":
    for spec in definitions():
        write(spec)
