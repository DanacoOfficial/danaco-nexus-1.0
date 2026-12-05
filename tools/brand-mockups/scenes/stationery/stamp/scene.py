# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/stamp/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Pieczatka z drewnianym albo akrylowym uchwytem i gumowa plyta ze znakiem, obok odcisk tuszem na dokumencie.

Grafika: --logo (znak mono PNG z przezroczystoscia albo SVG, na przykład mark-dark-2048.png) - z niego powstaje plyta gumowa
(relief, w odbiciu lustrzanym wzgledem odcisku), etykieta na uchwycie i odcisk. Odcisk: nierowne nasycenie, ubytki i
postrzepione krawedzie (--tusz kolor, --nasycenie, --ziarno). Podloze: --dokument (A4 210:297, odcisk w miejscu podpisu)
albo czysta kartka. Uchwyt: --uchwyt drewno|akryl, --polozenie stoi|lezy (lezaca pokazuje gume ze znakiem).
Ujecia: calosc (pieczatka i odcisk na dokumencie), detal (makro odcisku z faktura papieru).
Przyklad:
  mockup stamp --logo znak-mono.png --dokument list.png --tusz '#3B2F9E' --ujecie oba -o stamp.png
  mockup stamp --logo logo-mono.png --uchwyt akryl --polozenie lezy --tusz '#B3261E' -o stamp.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk
import numpy as np
from mathutils import Vector

p = mk.parser(__doc__, blat="orzech", hdri="studio_small_08", hdri_moc=0.35, przyslona=4.0, kolor="#FBF9F7")
g = p.add_argument_group("pieczatka")
g.add_argument("--tusz", default="#34309A", help="kolor tuszu (#RRGGBB)")
g.add_argument(
    "--nasycenie",
    type=float,
    default=0.9,
    help="srednie nasycenie odcisku 0..1 (mniej = slabszy, nierowny odcisk)",
)
g.add_argument("--ziarno", type=int, default=7, help="ziarno losowania nierownosci odcisku")
g.add_argument("--rozmiar", type=float, default=36.0, help="dluzszy bok znaku na plycie w mm")
g.add_argument(
    "--dokument",
    help="grafika dokumentu A4 (210:297), na ktorym lezy odcisk; domyslnie czysta kartka --kolor",
)
g.add_argument("--uchwyt", default="drewno", choices=["drewno", "akryl"], help="uchwyt pieczatki")
g.add_argument("--drewno", default="dab", help="drewno uchwytu (powierzchnia z listy --blat)")
g.add_argument("--guma", default="#4A2320", help="kolor gumy")
g.add_argument(
    "--polozenie", default="stoi", choices=["stoi", "lezy"], help="pieczatka stoi na plycie albo lezy na boku"
)
g.add_argument("--kat", type=float, default=50.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
if not a.logo:
    sys.exit("Podaj --logo (znak mono)")
mk.nowa_scena(a)

AW, AH = 0.210, 0.297

# Poniższa sekcja obejmuje: znak i odcisk.
L = mk.piksele(a.logo)
alfa = L[..., 3] if L[..., 3].min() < 0.99 else 1 - L[..., :3].mean(axis=2)
ys, xs = np.nonzero(alfa > 0.05)
alfa = alfa[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]  # Opis obejmuje: przyciecie do znaku.
lh, lw = alfa.shape
dl = a.rozmiar / 1000
ZW, ZH = (dl, dl * lh / lw) if lw >= lh else (dl * lw / lh, dl)  # Znak w m.
MARG = 0.0035
PW, PH = ZW + 2 * MARG, ZH + 2 * MARG  # Opis obejmuje: plyta gumowa.
logo_ciete = mk.zapisz_png(np.dstack([np.zeros((lh, lw, 3), np.float32), alfa]), "znak_ciety")


def odcisk():
    """Opis obejmuje: maska tuszu (h, w) w rozdzielczosci ~40 px/mm dla obszaru plyty."""
    rng = np.random.default_rng(a.ziarno)
    pw = int(PW * 1000 * 40)
    ph = int(PH * 1000 * 40)
    zw = int(ZW * 1000 * 40)
    zh = int(ZH * 1000 * 40)
    A = np.zeros((ph, pw), np.float32)
    y0 = (ph - zh) // 2
    x0 = (pw - zw) // 2
    A[y0 : y0 + zh, x0 : x0 + zw] = mk.skaluj(alfa.astype(np.float32), zw, zh)
    Ab = mk.rozmyj(A, 2.0)

    def szum(r):
        t = mk.rozmyj(rng.random((ph, pw)).astype(np.float32), r)
        return np.clip(0.5 + 0.2 * (t - t.mean()) / (t.std() + 1e-6), 0, 1)

    # Postrzepiona krawedz: prog rozmytego znaku przesuniety szumem (wlokna papieru i nierowna guma).
    m = np.clip((Ab - 0.5 + 0.30 * (szum(1.6) - 0.5) + 0.14 * (szum(8) - 0.5)) * 7 + 0.5, 0, 1)
    # Opis obejmuje: nasycenie: nierowny nacisk (gradient w losowym kierunku), plamy, drobne "ziarno" tuszu.
    kat = rng.uniform(0, 2 * math.pi)
    yy, xx = np.mgrid[0:ph, 0:pw].astype(np.float32)
    grad = np.clip(((xx / pw - 0.5) * math.cos(kat) + (yy / ph - 0.5) * math.sin(kat)) * 1.2 + 0.5, 0, 1)
    gest = a.nasycenie * (0.7 + 0.3 * grad) * (0.78 + 0.22 * szum(40)) * (0.84 + 0.16 * szum(1.0))
    sol = np.clip((szum(2.0) - 0.7) * 4, 0, 1)  # Opis obejmuje: drobne niezadrukowane miejsca.
    kropki = (szum(1.2) > 0.88).astype(np.float32)
    plamy = np.clip((szum(28) - 0.74) * 4, 0, 1)  # Opis obejmuje: slabiej odbite obszary.
    gest = gest * (1 - 0.4 * sol) * (1 - 0.8 * mk.rozmyj(kropki, 1)) * (1 - 0.45 * plamy)
    # Tusz zbiera sie na krawedziach.
    brzeg = np.clip(Ab * (1 - Ab) * 4, 0, 1)
    gest = np.clip(gest + 0.25 * brzeg, 0, 1)
    return np.clip(m * gest, 0, 1)


INK = odcisk()


# Poniższa sekcja obejmuje: materialy.
def material_odcisku(nazwa):
    """Opis obejmuje: tusz na papierze: kolor tuszu tam, gdzie maska; poza nia przezroczystosc (widac papier pod spodem)."""
    img = mk.obraz(mk.zapisz_png(INK, "odcisk"), False)
    m = bpy.data.materials.new(nazwa)
    n, lt, pr, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    t = mk.tex_obraz(n, lt, img, tc.outputs["UV"])
    # Opis obejmuje: tusz wsiakniety w papier: albedo ciemniejsze i bardziej nasycone niz kolor ekranowy (kompensacja AgX).
    pr.inputs["Base Color"].default_value = tuple(c**1.25 for c in mk.hex_lin(a.tusz)[:3]) + (1,)
    pr.inputs["Roughness"].default_value = 0.55
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 800
    nz.inputs["Detail"].default_value = 8
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    b = n.new("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.0002 * 0.8
    lt.new(nz.outputs["Fac"], b.inputs["Height"])
    lt.new(b.outputs["Normal"], pr.inputs["Normal"])
    # Przezroczystosc tuszu: gesty tusz kryje, cienki przepuszcza papier.
    pw = n.new("ShaderNodeMath")
    pw.operation = "MULTIPLY"
    pw.inputs[1].default_value = 1.7
    pw.use_clamp = True
    lt.new(t.outputs["Color"], pw.inputs[0])
    tr = n.new("ShaderNodeBsdfTransparent")
    mx = n.new("ShaderNodeMixShader")
    lt.new(pw.outputs[0], mx.inputs["Fac"])
    lt.new(tr.outputs[0], mx.inputs[1])
    lt.new(pr.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    try:
        m.blend_method = "HASHED"
    except Exception:
        pass
    return m


m_dok = mk.material_druku("dokument", a.dokument, kolor=a.kolor, podloze="papier-offset")
m_spod = mk.material_prosty("spod", "#F1EEE8", 0.8)
m_odc = material_odcisku("odcisk")
m_guma = mk.material_prosty("guma", a.guma, 0.62, Specular_IOR_Level=0.35)
m_pianka = mk.material_prosty("pianka", "#5B5B5E", 0.9)
etyk, _ = mk.sklad(
    1000, int(1000 * PH / PW), "#FBF9F7", logo_ciete, 0.5, 0.5, 0.8 if ZW >= ZH else 0.8 * ZW / ZH
)
m_etyk = mk.material_druku("etykieta", etyk, podloze="papier", wykonczenie="satyna")
if a.uchwyt == "drewno":
    m_uchwyt = mk.material_pbr("drewno", a.drewno, skala_m=0.25, szorstkosc_min=0.35)
else:
    m_uchwyt = mk.material_szkla("akryl", (0.97, 0.99, 1.0), szorstkosc=0.03, ior=1.49)


# Poniższa sekcja obejmuje: geometria.
def obrot_profilu(nazwa, profil, material, seg=64):
    """Opis obejmuje: bryla obrotowa z profilu [(r, z), ...] wokol osi z."""
    bm = bmesh.new()
    rings = []
    for r, z in profil:
        rings.append(
            [
                bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z))
                for k in range(seg)
            ]
        )
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    bm.faces.new(rings[-1])
    bm.faces.new(rings[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    me.materials.append(material)
    return ob


def pieczatka():
    """Uklad lokalny: odcisk gumy (relief) na z=0, os pieczatki wzdluz +z."""
    r = mk.dodaj(bpy.data.objects.new("pieczatka", None))
    cz = []
    TR, TG, TP, TU = 0.0011, 0.0016, 0.0022, (0.018 if a.uchwyt == "drewno" else 0.024)
    relief = mk.logo_3d(logo_ciete, ZW, TR, material=m_guma, rot=(0, 0, 0), poz=(0, 0, 0))
    cz.append(relief)
    z = TR
    cz.append(
        mk.zaokraglony_prostopadloscian(
            "guma", PW, PH, TG, 0.0006, m_guma, poz=(0, 0, z + TG / 2), segmenty=2
        )
    )
    z += TG
    cz.append(
        mk.zaokraglony_prostopadloscian(
            "pianka", PW, PH, TP, 0.0004, m_pianka, poz=(0, 0, z + TP / 2), segmenty=2
        )
    )
    z += TP
    UW, UH = PW + 0.004, PH + 0.004
    cz.append(
        mk.zaokraglony_prostopadloscian(
            "uchwyt", UW, UH, TU, 0.0035, m_uchwyt, poz=(0, 0, z + TU / 2), segmenty=5
        )
    )
    z += TU
    et = mk.plaszczyzna(
        "etykieta",
        PW - 0.002,
        PH - 0.002,
        m_etyk,
        poz=(0, 0, z + 0.00008) if a.uchwyt == "drewno" else (0, 0, z - TU + 0.0002),
    )
    cz.append(et)
    if a.uchwyt == "drewno":
        # Opis obejmuje: toczona galka: stopka, szyjka, glowka.
        prof = [
            (0.0001, z - 0.0005),
            (0.0125, z - 0.0005),
            (0.0128, z + 0.001),
            (0.0118, z + 0.003),
            (0.0085, z + 0.008),
            (0.0068, z + 0.014),
            (0.0066, z + 0.020),
            (0.0078, z + 0.026),
            (0.0112, z + 0.032),
            (0.0132, z + 0.038),
            (0.0134, z + 0.042),
            (0.0122, z + 0.047),
            (0.0092, z + 0.0505),
            (0.0045, z + 0.0522),
            (0.0001, z + 0.0526),
        ]
        cz.append(obrot_profilu("galka", prof, m_uchwyt))
    for c in cz:
        c.parent = r
    return r, max(UW, UH), z


# Opis obejmuje: dokument z odciskiem.
dok = mk.kartka("dokument", AW, AH, m_dok, poz=(0.0, 0.0, 0.0), rot_z=math.radians(-6), material_spod=m_spod)
U_ODC, V_ODC = 0.40, 1 - 0.735  # Opis obejmuje: srodek odcisku na dokumencie (u, v od dolu).


def na_dokumencie(u, v, z=0.0):
    c, s = math.cos(dok.rotation_euler.z), math.sin(dok.rotation_euler.z)
    lx, ly = (u - 0.5) * AW, (v - 0.5) * AH
    return Vector((c * lx - s * ly, s * lx + c * ly, z))


pc = na_dokumencie(U_ODC, V_ODC, 0.0)
odc = mk.plaszczyzna(
    "odcisk",
    PW,
    PH,
    m_odc,
    poz=(pc.x, pc.y, 0.0001 + 0.00003),
    rot=(0, 0, dok.rotation_euler.z + math.radians(-3)),
)
odc.visible_shadow = False

st, bok, wys = pieczatka()
if a.polozenie == "stoi":
    q = na_dokumencie(0.74, 1 - 0.70, 0.0001)
    st.location = q
    st.rotation_euler = (0, 0, math.radians(18))
else:
    q = na_dokumencie(0.78, 1 - 0.62, 0.0)
    st.rotation_euler = (math.radians(-90), 0, math.radians(-24))
    st.location = (q.x, q.y, bok / 2)

mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(pc.x, pc.y, 0), skala=0.5, moc=150, azymut=-60, wysokosc=38)


def calosc():
    c = (pc + q) * 0.5 + Vector((0, 0.012, 0.012))
    return mk.kamera_orbita(
        tuple(c), 0.36, -16, 90 - a.kat, ogniskowa=55, przyslona=a.przyslona, fokus=tuple(pc)
    )


def detal():
    return mk.kamera_orbita(
        tuple(pc),
        0.15,
        -14,
        52,
        ogniskowa=100,
        przyslona=max(a.przyslona, 5.6) if a.przyslona else 0,
        fokus=tuple(pc),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
