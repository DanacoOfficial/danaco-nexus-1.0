# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/packaging/bottle/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Butelka szklana (wino 750 ml albo oliwa 500 ml) z papierowa etykieta owinieta na cylindrze, plynem i zamknieciem.

Grafika: --etykieta = cala etykieta 90x110 mm (szer. x wys., na przykład 1800x2200 px), owinieta na brzuscu butelki
(srodek etykiety do kamery). Albo --logo + --kolor (kolor papieru etykiety): znak skladany na srodku etykiety.
Wykonczenie etykiety: --papier (bawelniany = czerpany papier winiarski), --folia/--tloczenie/--lakier (auto = pod znakiem).
Szklo --szklo (zielone, oliwkowe, brazowe, bezbarwne, flint-niebieskie albo #RRGGBB), plyn --plyn (czerwone-wino,
biale-wino, oliwa, brak albo #RRGGBB), zamkniecie --zamkniecie (kapsel = folia na szyjce, korek, zakretka).
Ujecia: calosc (dwie butelki na blacie, podswietlona sciana za szklem), detal (etykieta z bliska pod lekkim katem).
Uwaga: szklo z plynem liczy sie dluzej niz papier (kilka minut na ujecie przy 160 probkach).
Przyklad:
  mockup bottle --logo logo-vertical-on-light-2048.png --kolor '#FBF9F7' --folia auto --ujecie oba -o bottle.png
  mockup bottle --typ oliwa --etykieta etykieta-90x110.png --szklo bezbarwne --plyn oliwa --zamkniecie zakretka -o oliwa.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
from mathutils import Vector

p = mk.parser(
    __doc__,
    blat="orzech",
    hdri="studio_small_08",
    hdri_moc=0.35,
    przyslona=5.6,
    kolor="#F3EEE4",
    kolor_folii="zloto",
)
g = p.add_argument_group("butelka")
g.add_argument("--etykieta", help="grafika etykiety 90x110 mm (np. 1800x2200 px)")
g.add_argument(
    "--typ",
    default="wino",
    choices=["wino", "oliwa"],
    help="ksztalt butelki: wino (bordoska 750 ml), oliwa (500 ml)",
)
g.add_argument(
    "--szklo",
    default=None,
    help="kolor szkla: zielone, oliwkowe, brazowe, bezbarwne, flint-niebieskie albo #RRGGBB",
)
g.add_argument("--plyn", default=None, help="czerwone-wino, biale-wino, oliwa, brak albo #RRGGBB")
g.add_argument(
    "--zamkniecie",
    default=None,
    choices=["kapsel", "korek", "zakretka"],
    help="domyslnie wino: kapsel, oliwa: zakretka",
)
g.add_argument("--kolor-zamkniecia", default="#1D1B22", help="kolor kapsla/zakretki")
g.add_argument("--papier", default="bawelniany", choices=list(mk.PODLOZA), help="podloze etykiety")
g.add_argument(
    "--rozmiar-logo",
    type=float,
    default=0.5,
    help="szerokosc znaku jako czesc szerokosci etykiety (przy --logo)",
)
g.add_argument("--drugi", default="tak", choices=["tak", "nie"], help="druga butelka w tle")
g.add_argument("--sciana", default="#4A433C", help="sciana w tle: nazwa powierzchni, brak albo #RRGGBB")
a = mk.argumenty(p)
mk.nowa_scena(a)
bpy.context.scene.cycles.transmission_bounces = 12
bpy.context.scene.cycles.max_bounces = 14

SZKLA = {
    "zielone": ("#3E5A2C", 55),
    "oliwkowe": ("#6B6A2A", 40),
    "brazowe": ("#5C3A18", 60),
    "bezbarwne": ("#F4F7F5", 2),
    "flint-niebieskie": ("#9EC3D6", 12),
}
PLYNY = {"czerwone-wino": ("#4A0A14", 70), "biale-wino": ("#E8D48A", 12), "oliwa": ("#B59A1C", 45)}
szklo = a.szklo or ("zielone" if a.typ == "wino" else "bezbarwne")
plyn = a.plyn or ("czerwone-wino" if a.typ == "wino" else "oliwa")
zamk = a.zamkniecie or ("kapsel" if a.typ == "wino" else "zakretka")
LW, LH = 0.090, 0.110
PX = (1800, 2200)


# Poniższa sekcja obejmuje: geometria obrotowa.
def zaokraglij(punkty, n=8):
    """Opis obejmuje: lamana (r, z, promien): punkty z lukami stycznymi w narozach."""
    wyn = [Vector((punkty[0][0], punkty[0][1]))]
    for i in range(1, len(punkty) - 1):
        P = Vector(punkty[i][:2])
        rad = punkty[i][2]
        A = Vector(punkty[i - 1][:2])
        B = Vector(punkty[i + 1][:2])
        if rad <= 0:
            wyn.append(P)
            continue
        d1 = (A - P).normalized()
        d2 = (B - P).normalized()
        kat = d1.angle(d2)
        if kat > math.pi - 1e-3:
            wyn.append(P)
            continue
        odl = min(rad / math.tan(kat / 2), (A - P).length * 0.49, (B - P).length * 0.49)
        rad = odl * math.tan(kat / 2)
        p1 = P + d1 * odl
        p2 = P + d2 * odl
        C = P + (d1 + d2).normalized() * (rad / math.sin(kat / 2))
        a1 = math.atan2(p1.y - C.y, p1.x - C.x)
        a2 = math.atan2(p2.y - C.y, p2.x - C.x)
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        for k in range(n + 1):
            t = a1 + da * k / n
            wyn.append(C + Vector((math.cos(t), math.sin(t))) * rad)
    wyn.append(Vector(punkty[-1][:2]))
    return [(v.x, v.y) for v in wyn]


def toczenie(nazwa, prof, N=160, material=None):
    """Opis obejmuje: bryla obrotowa wokol Z; kierunek profilu: po powierzchni zewnetrznej w gore = normalne na zewnatrz."""
    V, F, idx = [], [], []
    for r, z in prof:
        if r < 1e-7:
            idx.append([len(V)] * N)
            V.append((0, 0, z))
        else:
            idx.append(list(range(len(V), len(V) + N)))
            V += [(r * math.cos(2 * math.pi * j / N), r * math.sin(2 * math.pi * j / N), z) for j in range(N)]
    for i in range(len(prof) - 1):
        for j in range(N):
            j2 = (j + 1) % N
            f = []
            for vi in (idx[i][j], idx[i][j2], idx[i + 1][j2], idx[i + 1][j]):
                if vi not in f:
                    f.append(vi)
            if len(f) >= 3:
                F.append(f)
    ob = mk.siatka(nazwa, V, F, material=material, gladko=True)
    return ob


# Profile (r, z, promien zaokraglenia): zewnetrzny i wewnetrzny (grubosc szkla).
if a.typ == "wino":
    RB, HB = 0.0375, 0.300
    ZEWN = [
        (0.0, 0.020, 0),
        (0.014, 0.017, 0.01),
        (0.031, 0.0015, 0.004),
        (0.034, 0.0, 0.002),
        (RB, 0.004, 0.006),
        (RB, 0.200, 0.045),
        (0.0148, 0.258, 0.035),
        (0.0148, 0.286, 0.001),
        (0.0158, 0.2875, 0.0012),
        (0.0158, HB, 0.0014),
        (0.0094, HB, 0.0012),
    ]
    WEWN = [
        (0.0094, HB, 0),
        (0.0094, 0.258, 0.012),
        (RB - 0.0035, 0.203, 0.045),
        (RB - 0.0035, 0.009, 0.006),
        (0.030, 0.0055, 0.004),
        (0.014, 0.021, 0.01),
        (0.0, 0.0235, 0),
    ]
    PLYN_Z = 0.238
    L_Z = 0.058  # Opis obejmuje: dolna krawedz etykiety.
else:
    RB, HB = 0.0325, 0.290
    ZEWN = [
        (0.0, 0.004, 0),
        (RB - 0.006, 0.0035, 0.004),
        (RB - 0.003, 0.0, 0.002),
        (RB, 0.005, 0.005),
        (RB, 0.170, 0.05),
        (0.0135, 0.245, 0.04),
        (0.0135, 0.268, 0.001),
        (0.0150, 0.270, 0.001),
        (0.0150, 0.274, 0.001),
        (0.0128, 0.2755, 0.001),
        (0.0128, HB, 0.0012),
        (0.0092, HB, 0.0012),
    ]
    WEWN = [
        (0.0092, HB, 0),
        (0.0092, 0.245, 0.01),
        (RB - 0.003, 0.172, 0.05),
        (RB - 0.003, 0.008, 0.005),
        (0.0, 0.0075, 0),
    ]
    PLYN_Z = 0.215
    L_Z = 0.035
PROF_ZEWN = zaokraglij(ZEWN, 10)
PROF_WEWN = zaokraglij(WEWN, 10)


def profil_plynu(prof_wewn, z_lustra, zapas=0.00012):
    """Opis obejmuje: plyn: wewnetrzna powierzchnia szkla (odwrocona, lekko w szkle) do poziomu lustra; menisk przez zaokraglenie."""
    pts = list(reversed(prof_wewn))  # Od srodka dna w gore.
    wyn = []
    for (r0, z0), (r1, z1) in zip(pts, pts[1:], strict=False):
        wyn.append((r0 + (zapas if r0 > 0 else 0), z0 - (zapas if z0 < 0.03 else 0)))
        if z0 <= z_lustra < z1 or z1 <= z_lustra < z0:
            t = (z_lustra - z0) / (z1 - z0)
            wyn.append((r0 + (r1 - r0) * t + zapas, z_lustra))
            break
    wyn.append((0.0, z_lustra))
    return wyn


# Poniższa sekcja obejmuje: materialy.
def cien_przezroczysty(m, kolor):
    """Opis obejmuje: promienie cienia przechodza przez szklo/plyn z barwa (bez kaustyk szklo rzucaloby czarny cien)."""
    n, lt = m.node_tree.nodes, m.node_tree.links
    out = n["Material Output"]
    bsdf = out.inputs["Surface"].links[0].from_socket
    lp = n.new("ShaderNodeLightPath")
    tr = n.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = kolor
    mx = n.new("ShaderNodeMixShader")
    lt.new(lp.outputs["Is Shadow Ray"], mx.inputs["Fac"])
    lt.new(bsdf, mx.inputs[1])
    lt.new(tr.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    return m


def kolor_i_gestosc(nazwa, slownik, dom_gest):
    if nazwa.startswith("#"):
        return mk.hex_lin(nazwa)[:3], dom_gest
    h, gest = slownik[nazwa]
    return mk.hex_lin(h)[:3], gest


def material_szkla_butelki():
    c, gest = kolor_i_gestosc(szklo, SZKLA, 40)
    jasny = tuple(
        0.55 + 0.45 * x**0.35 for x in c
    )  # Opis obejmuje: lekki odcien powierzchni, glowna barwa z absorpcji.
    m = mk.material_szkla("szklo", jasny, 0.0, 1.5, gest)
    m.node_tree.nodes["Volume Absorption"].inputs["Color"].default_value = (*[x**0.5 for x in c], 1)
    return cien_przezroczysty(m, (*[0.35 + 0.65 * x**0.4 for x in c], 1))


m_szklo = material_szkla_butelki()
m_plyn = None
if plyn != "brak":
    cp, gp = kolor_i_gestosc(plyn, PLYNY, 60)
    m_plyn = mk.material_szkla("plyn", (1, 1, 1), 0.0, 1.36, gp)
    m_plyn.node_tree.nodes["Volume Absorption"].inputs["Color"].default_value = (*[x**0.6 for x in cp], 1)
    cien_przezroczysty(m_plyn, (*[0.15 + 0.85 * x**0.5 for x in cp], 1))

# Etykieta.
auto = None
if a.etykieta:
    graf = a.etykieta
elif a.logo:
    graf, auto = mk.sklad(*PX, a.kolor, a.logo, 0.5, 0.45, a.rozmiar_logo)
else:
    sys.exit("Podaj --etykieta albo --logo")
m_ety = mk.material_druku(
    "etykieta",
    graf,
    podloze=a.papier,
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.3,
)
m_ety_spod = mk.material_prosty("etykieta_spod", "#EDE7DA", 0.9)


def etykieta(nazwa, r, z0, szer, wys, grub=0.00018, nx=96, ny=24):
    """Opis obejmuje: wycinek walca (srodek na -Y), UV 0..1 bez rozciagania; grubosc papieru przez Solidify."""
    kat = szer / r
    V, UV, F = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            t = -math.pi / 2 + (u - 0.5) * kat
            V.append((r * math.cos(t), r * math.sin(t), z0 + v * wys))
            UV.append((u, v))
    for j in range(ny):
        for i in range(nx):
            q = j * (nx + 1) + i
            F.append((q, q + 1, q + nx + 2, q + nx + 1))
    ob = mk.siatka(nazwa, V, F, UV, m_ety, gladko=True)
    ob.data.materials.append(m_ety_spod)
    so = ob.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = grub
    so.offset = 1.0
    so.use_even_offset = True
    so.material_offset = 1
    so.material_offset_rim = 1
    return ob


def zamkniecie(nazwa):
    obs = []
    if zamk == "kapsel":
        m = mk.material_prosty("kapsel", a.kolor_zamkniecia, 0.32, 1.0)
        # Opis obejmuje: folia kapsla: lekko wieksza od szyjki, drobne pomarszczenia w wypuklosci.
        nz = m.node_tree.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 60
        bm = m.node_tree.nodes.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = 0.12
        m.node_tree.links.new(nz.outputs["Fac"], bm.inputs["Height"])
        m.node_tree.links.new(bm.outputs["Normal"], m.node_tree.nodes["Principled BSDF"].inputs["Normal"])
        top = HB + 0.0008
        pr = zaokraglij(
            [
                (0.0, top, 0),
                (0.0164, top, 0.0015),
                (0.0164, 0.2855, 0.001),
                (0.0152, 0.2845, 0.0005),
                (0.0152, 0.250, 0.0),
            ],
            6,
        )
        pr = list(reversed(pr))
        obs.append(toczenie(nazwa + "_kapsel", [(r, z) for r, z in pr], 128, m))
    elif zamk == "korek":
        m = (
            mk.material_pbr("korek", "Cork001")
            if os.path.isdir(os.path.join(mk.AMBIENTCG, "Cork001"))
            else mk.material_prosty("korek", "#B38A5C", 0.85)
        )
        pr = zaokraglij(
            [
                (0.0, HB - 0.03, 0),
                (0.0096, HB - 0.03, 0.0),
                (0.0096, HB + 0.004, 0.0015),
                (0.0, HB + 0.004, 0),
            ],
            5,
        )
        obs.append(toczenie(nazwa + "_korek", pr, 96, m))
    else:
        m = mk.material_prosty("zakretka", a.kolor_zamkniecia, 0.35, 1.0)
        # Opis obejmuje: radelkowanie zakretki: fala wzdluz obwodu w normalnej.
        n, lt = m.node_tree.nodes, m.node_tree.links
        tc = n.new("ShaderNodeTexCoord")
        gr = n.new("ShaderNodeTexGradient")
        gr.gradient_type = "RADIAL"
        lt.new(tc.outputs["Object"], gr.inputs["Vector"])
        mm = n.new("ShaderNodeMath")
        mm.operation = "MULTIPLY"
        mm.inputs[1].default_value = 90 * 2 * math.pi
        lt.new(gr.outputs["Fac"], mm.inputs[0])
        sn = n.new("ShaderNodeMath")
        sn.operation = "SINE"
        lt.new(mm.outputs[0], sn.inputs[0])
        bm = n.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = 0.35
        bm.inputs["Distance"].default_value = 0.0003
        lt.new(sn.outputs[0], bm.inputs["Height"])
        lt.new(bm.outputs["Normal"], n["Principled BSDF"].inputs["Normal"])
        rz = 0.0162
        pr = zaokraglij(
            [(0.0, HB + 0.004, 0), (rz, HB + 0.004, 0.0015), (rz, 0.2665, 0.0008), (rz - 0.0012, 0.2665, 0)],
            6,
        )
        pr = list(reversed(pr))
        obs.append(toczenie(nazwa + "_zakretka", pr, 128, m))
    return obs


def butelka(nazwa, poz, rot_z, z_etykieta=True):
    """Opis obejmuje: butelka ze szklem, plynem, etykieta i zamknieciem; etykieta lokalnie na -Y."""
    obs = [toczenie(nazwa, PROF_ZEWN + PROF_WEWN[1:], 192, m_szklo)]
    if m_plyn:
        obs.append(toczenie(nazwa + "_plyn", profil_plynu(PROF_WEWN, PLYN_Z), 192, m_plyn))
    if z_etykieta:
        obs.append(etykieta(nazwa + "_etykieta", RB + 0.00015, L_Z, LW, LH))
    obs += zamkniecie(nazwa)
    for o in obs:
        o.location = poz
        o.rotation_euler = (0, 0, math.radians(rot_z))
    return obs


butelka("butelka", (0, 0, 0), 0)
if a.drugi == "tak":
    butelka("butelka2", (-0.105, 0.13, 0), 38)

# Otoczenie: blat, sciana, swiatlo z boku i poswiata na scianie za szklem.
if a.blat == "studio":
    mk.podloze(a, rozmiar=4.0, krzywa=True)
else:
    mk.podloze(a, rozmiar=4.0)
    if a.sciana != "brak":
        ms = (
            mk.material_prosty("sciana", a.sciana, 0.9)
            if a.sciana.startswith("#")
            else mk.material_pbr("sciana", a.sciana, skala_m=1.5)
        )
        mk.plaszczyzna("sciana", 4.0, 2.2, ms, poz=(0, 0.75, 1.1), rot=(math.radians(90), 0, 0))
mk.swiat(a)
CEL = (-0.045, 0.05, 0.16)
mk.oswietlenie_stolowe(a, cel=CEL, skala=1.0, moc=110, azymut=-62, wysokosc=30, kamera_az=0, kamera_el=6)
# Poswiata na scianie za butelkami (przeswituje przez szklo i plyn).
po = mk.swiatlo(
    "poswiata", (0.0, 0.75, 0.22), 180, 25, 0.45, 30 * a.swiatlo, rozmiar=0.5, kolor=(1.0, 0.93, 0.85)
)
po.visible_glossy = False
# Opis obejmuje: kontra z tylu-prawej: jasny rant szkla.
kt = mk.swiatlo("kontra", (0, 0, 0.16), 135, 12, 0.9, 70 * a.swiatlo, rozmiar=0.12, ksztalt="RECTANGLE")
kt.data.size_y = 1.0


def pasek(nazwa, az, el, odl, moc, cel):
    o = mk.swiatlo(nazwa, cel, az, el, odl, moc * a.swiatlo, rozmiar=0.45, ksztalt="RECTANGLE")
    o.data.size_y = 1.6
    o.visible_diffuse = False
    o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


pasek("pasek_l", -50, 8, 0.9, 45, (0, 0, 0.15))
pasek("pasek_p", 55, 8, 0.9, 25, (0, 0, 0.15))
fl = mk.plaszczyzna(
    "flaga",
    3.0,
    1.6,
    mk.material_prosty("flaga", "#080808", 0.9),
    poz=(0, -2.3, 0.6),
    rot=(math.radians(90), 0, 0),
)
fl.visible_camera = False
fl.visible_diffuse = False
fl.visible_shadow = False


def calosc():
    return mk.kamera_orbita(CEL, 1.3, 5, 6, ogniskowa=85, przyslona=a.przyslona, fokus=(0, -RB, 0.12))


def detal():
    fz = L_Z + LH * 0.72
    return mk.kamera_orbita(
        (-0.004, -RB, fz),
        0.46,
        -16,
        10,
        ogniskowa=100,
        przyslona=max(a.przyslona * 0.7, 2.8) if a.przyslona else 0,
        fokus=(0, -RB, fz),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
