#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           design/brand/nexus-mail/directions/round-2/sources/generate.py
# Responsibility:   Implements generate.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Generates the four direction definitions of round 3 of the letter (decision 60) into this folder.

Every mark is written in the grammar of the Nexus family: one line of constant width 12, round ends of radius 6,
arcs of axis radius 19 (or a smaller radius where the letter needs it), a point of radius 6.5, the superellipse tile.
The glyphs are strokes (round caps and joins), so the line has the same width everywhere by construction.

    python3 generuj.py            # writes *.json next to this script

The JSON files are the only input of `scripts/build-directions.py --directions`.
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent
OFFSETS = (0, 0.38, 0.72, 1)

# Grammar constants taken from the family marks (see README, chapter 2).
LINE = 12
POINT = 6.5

# Machine reading of the sheet (SSIM of the plain mark at 16 and 32 px, filled in after the build).
SSIM = {
    "koperta": ("0,60", "0,79"),
    "pierscien": ("0,69", "0,84"),
    "luk-i-os": ("0,64", "0,80"),
    "wysylka": ("0,66", "0,83"),
}

PALETTES = {
    "Rubin": ("czerwień pocztowej skrzynki przechodząca w karmin i purpurę", ["#E5352B", "#C2185B", "#8E1B9C", "#4A1C96"]),
    "Zmierzch": ("od granatu przez fiolet do różu: Aurora czytana od ciemnej strony", ["#1B2A6B", "#3F2A9B", "#8B2AA0", "#D02A7A"]),
    "Las": ("oliwka, trawa, szmaragd i głęboki turkus; bez błękitu i fioletu rodziny", ["#8A9B0F", "#4F9D2D", "#1F8A5A", "#0B6E73"]),
    "Jesień": ("bursztyn, rdza, jagoda i bakłażan", ["#C77700", "#D9480F", "#A61E4D", "#5F1B3D"]),
    "Kobalt": ("jedna barwa: od jasnego kobaltu do atramentowego granatu", ["#4B7BEC", "#3454D1", "#2A3CA6", "#1B2570"]),
    "Morwa": ("jedna barwa: od orchidei przez śliwkę do ciemnego indygo", ["#B0398F", "#8A2A8E", "#5B2285", "#2E1A63"]),
    "Zachód": ("pomarańcz, cynober, malina i śliwka", ["#E86A1C", "#D6402E", "#B02F6A", "#6B2A86"]),
    "Głębia": ("jedna barwa: turkus przechodzący w ciemną morską zieleń", ["#0F8F8A", "#0C7A7E", "#0A6070", "#08475C"]),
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
        "stops": [[o, c] for o, c in zip(OFFSETS, colors, strict=False)],
    }


def stroke(d: str, shift: float = 0.0) -> str:
    move = f' transform="translate(0 {shift:g})"' if shift else ""
    return f'<path d="{d}" fill="none" stroke="{{ink}}" stroke-width="{LINE}" stroke-linecap="round" stroke-linejoin="round"{move}/>'


def point(x: float, y: float, shift: float = 0.0) -> str:
    return f'<circle cx="{x:g}" cy="{y + shift:g}" r="{POINT}" fill="{{ink}}"/>'


# Poniższa sekcja obejmuje: the four marks.
def koperta():
    """Capital M written as an open envelope: two sides and the flap are one line; the point is the letter inside."""
    shift = -2.5
    d = "M23 67V22L42 44L61 22V67"
    return [stroke(d, shift), point(42, 61, shift)]


def pierscien():
    """A closed ring (axis radius 19) whose right side runs on downwards as the tail; the point is the inner a."""
    d = "M61 63V41A19 19 0 0 0 23 41A19 19 0 0 0 61 41"
    return [stroke(d), point(42, 41)]


def luk_i_os():
    """The arch of Nexus (axis radius 19, legs 22) with a third leg hanging from its crown: an m made of one arch."""
    return [stroke("M23 63V41A19 19 0 0 1 61 41V63M42 22V63")]


def wysylka():
    """Two arches of axis radius 10 on three legs; the right leg ends early and the point stands where its foot was."""
    shift = -4.0
    d = "M22 64V38A10 10 0 0 1 42 38V64M42 38A10 10 0 0 1 62 38V48"
    return [stroke(d, shift), point(62, 64, shift)]


def definitions():
    return [
        {
            "id": "koperta",
            "name": "Koperta",
            "build": koperta,
            "idea": "Wielkie M jako otwarta koperta narysowana jedną linią: dwa boki i klapka to jedna kreska, a pod klapką leży punkt: wiadomość w środku.",
            "konstrukcja": "linia 12 j. z zaokrąglonymi końcami r 6 i zgięciami; nogi na osiach x = 23 i 61 (jak nogi Nexusa), klapka od szczytu nóg do osi w y = 44; punkt r 6,5 na osi, 4,5 j. pod klapką",
            "rodzina": "Ta sama linia, zakończenia, kafel, gradient 135°, blask i punkt; inny kształt linii (zgięcia zamiast łuku)",
            "uzasadnienie": "Litera M i koperta to ten sam rysunek: dwa boki i klapka. Znak nie jest więc ilustracją koperty, tylko literą, która czyta się jako list. Linia ma szerokość 12 j. i półkoliste końce r 6 jak łuk Nexusa; nogi stoją na tych samych osiach (23 i 61), co nogi Nexusa, więc znak ma tę samą szerokość i światło między nogami (26 j.). Punkt r 6,5 leży na osi w świetle nóg tak jak w znaku macierzystym. Zmienia się tylko kształt linii: zgięcia klapki zamiast półokręgu.",
            "zalety": [
                "litera i koperta w jednym rysunku: dwa odczyty bez doklejonej ikony",
                "nogi i światło takie same jak w Nexusie: znak należy do rodziny, nie tylko ją naśladuje",
                "prosta sylwetka, czytelna w 32 px i w jednym kolorze",
            ],
            "ryzyka": [
                "M z klapką kojarzy się z logo Gmail; odróżnia je punkt pod klapką, rodzinna linia i kafel (wcześniejsza runda odrzuciła takie M jako zbyt bliskie Gmailowi)",
                "zgięcie klapki ma ostre światło wewnętrzne, którego Nexus nie ma (u niego tylko półokrąg)",
                "wielkie M, a nie małe m jak w nazwie produktu",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "bardzo dobra",
                "Spójność z Nexusem": "wysoka (linia, nogi, punkt, kafel)",
                "Odrębność": "średnia do wysokiej",
                "Znak bez nazwy": "czyta się jako M albo otwarta koperta z listem",
            },
            "palettes": [("Rubin", "Czerwień skrzynki pocztowej; w rodzinie nie ma czerwieni."), ("Zmierzch", "Odwrócony kierunek Aurory: ciemny granat u góry, róż u dołu.")],
        },
        {
            "id": "pierscien",
            "name": "Pierścień",
            "build": pierscien,
            "idea": "Znak @ jako zamknięta linia z ogonem: pierścień o osi r 19, którego prawa strona schodzi w dół jak noga Nexusa. Punkt w środku to a, czyli Twoja AI w środku adresu.",
            "konstrukcja": "pierścień o osi R 19 (zewnętrzny 25, wewnętrzny 13) jak łuk Nexusa i Nexus One; ogon: noga 22 j. na osi x = 61; punkt r 6,5 w środku pierścienia, 6,5 j. od linii",
            "rodzina": "Ta sama linia, łuk, zakończenia, punkt, kafel, gradient 135° i blask; punkt jak w Nexusie",
            "uzasadnienie": "Pierścień o tej samej osi, co łuk Nexusa i pierścień Nexus One, z jedną nogą długości 22 j. jak w znaku macierzystym. Czyta się jako małe a w okręgu, czyli rdzeń znaku @. Punkt leży dokładnie w środku okręgu, w odległości 6,5 j. od linii (promień punktu), czyli tak samo jak w Nexusie. To jedyny kierunek z całą zamkniętą linią: ma budżet rodziny (jedna linia i jeden punkt) bez żadnej zmiany.",
            "zalety": [
                "najbliższy gramatyce rodziny: nic w nim nie jest nowe poza ułożeniem linii",
                "@ rozpoznawalne od razu, a nie jako litera obca marce",
                "punkt jak w Nexusie ma sens: rdzeń adresu z asystentem",
            ],
            "ryzyka": [
                "blisko Nexus One (pierścień z punktem); odróżnia go ogon i brak przerwy",
                "czyta się też jako a lub q, a nie tylko @",
                "w małych rozmiarach ogon zlewa się z pierścieniem i znak czyta się jak g",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "bardzo dobra",
                "Spójność z Nexusem": "bardzo wysoka",
                "Odrębność": "średnia (Nexus One)",
                "Znak bez nazwy": "czyta się jako @ albo a",
            },
            "palettes": [("Las", "Zieleń, której rodzina nie ma: trawa i szmaragd zamiast fioletu."), ("Jesień", "Ciepła i dojrzała: bursztyn i jagoda.")],
        },
        {
            "id": "luk-i-os",
            "name": "Łuk i oś",
            "build": luk_i_os,
            "idea": "Małe m z tego samego łuku co Nexus: łuk o osi r 19 na dwóch nogach, a trzecia noga zwisa z jego szczytu. Zamiast dwóch garbów jeden łuk i oś pośrodku.",
            "konstrukcja": "łuk Nexusa bez zmian (osie nóg x = 23 i 61, nogi 22 j.); trzecia noga na osi x = 42 od szczytu łuku do poziomu stóp; bez punktu",
            "rodzina": "Ten sam łuk, linia, zakończenia, kafel, gradient 135° i blask; punkt zastąpiony osią",
            "uzasadnienie": "Znak macierzysty to n z jednego łuku. Dodanie trzeciej nogi z osi zmienia je w m i niczego nie wprowadza spoza rodziny: łuk, grubość, długość nóg i zakończenia są te same. Punkt Nexusa leżał na osi łuku; tutaj oś jest rysunkiem: noga zajmuje miejsce punktu. Dwa światła po 7 j. zamiast jednego o 26 j. wyglądają jak otwarte okna listu.",
            "zalety": [
                "najbliższy znaku macierzystemu, bo to ten sam łuk",
                "m bez dwóch garbów, które właściciel odrzucił w poprzednich rundach",
                "bardzo prosty rysunek: jedna ścieżka",
            ],
            "ryzyka": [
                "wąskie światła (7 j.) zlewają się w 16 px, więc znak czyta się jak Π lub Ш",
                "bez punktu rodziny (odstępstwo od niezmiennika znaczeniowego)",
                "nie ma tu wyraźnego odniesienia do poczty poza literą m",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "bardzo dobra",
                "Spójność z Nexusem": "bardzo wysoka (ten sam łuk)",
                "Odrębność": "średnia (podobny do Nexusa)",
                "Znak bez nazwy": "czyta się jako m z jednego łuku",
            },
            "palettes": [("Kobalt", "Jedna barwa zamiast czterech: spokój i rzeczowość."), ("Morwa", "Jedna barwa: orchidea przechodząca w indygo, bliżej róży Nexusa.")],
        },
        {
            "id": "wysylka",
            "name": "Wysyłka",
            "build": wysylka,
            "idea": "Małe m z dwóch łuków, któremu prawa noga kończy się wcześniej, a na miejscu stopy stoi punkt: list wyszedł z litery i jest w drodze.",
            "konstrukcja": "dwa łuki o osi R 10 na trzech nogach (osie x = 22, 42, 62); prawa noga skrócona do y = 48, punkt r 6,5 na osi nogi, 3,5 j. od jej końca",
            "rodzina": "Ta sama linia, zakończenia, punkt, kafel, gradient 135° i blask; łuki mniejsze niż w Nexusie",
            "uzasadnienie": "Klasyczne m z trzech nóg i dwóch łuków, ale z jedną zmianą: stopa prawej nogi jest punktem rodziny. Punkt „Twoja AI” nie leży w środku figury, tylko jest wiadomością, która właśnie ją opuściła; to poczta jako ruch. Łuki mają oś 10 zamiast 19, bo przy linii 12 j. litera m z trzech nóg musi się zmieścić w 52 j.; reszta (linia, zakończenia r 6, punkt r 6,5, odstęp punkt–noga 3,5 j.) jest ta sama co w Nexus One.",
            "zalety": [
                "jedyny znak z ruchem: wiadomość odchodzi od litery",
                "czyta się jako m od pierwszego spojrzenia, bez tłumaczenia",
                "punkt jako stopa nogi jest nowym użyciem elementu rodziny",
            ],
            "ryzyka": [
                "światła łuków po 8 j. są wąskie i w 16 px się zlewają",
                "dwa garby to układ, który właściciel odrzucał jako zbyt zwykły",
                "w jednym kolorze punkt oddzielony od nogi 3,5 j. wymaga przerwy w wycięciu",
            ],
            "ocena": {
                "Czytelność 16 px": "z ubytkami (arkusz: SSIM {16}; 32 px: {32})",
                "Ikona mobilna": "dobra",
                "Jeden kolor": "dobra",
                "Spójność z Nexusem": "wysoka (linia, zakończenia, punkt; mniejsze łuki)",
                "Odrębność": "wysoka",
                "Znak bez nazwy": "czyta się jako m z kropką",
            },
            "palettes": [("Zachód", "Słońce nad pocztą: pomarańcz przechodzący w śliwkę."), ("Głębia", "Jedna barwa: turkus, bliski morskiej zieleni, bez fioletu rodziny.")],
        },
    ]


def write(spec):
    glyph = spec["build"]()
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
    (OUT / f"{spec['id']}.json").write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(spec["id"], len(json.dumps(document)))


if __name__ == "__main__":
    for spec in definitions():
        write(spec)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
