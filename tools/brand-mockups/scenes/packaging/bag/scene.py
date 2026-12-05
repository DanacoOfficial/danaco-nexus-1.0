# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/packaging/bag/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Torba papierowa z faldami bocznymi i uchwytami (skrecanymi albo plaskimi); dwie torby na podlodze: przodem i bokiem.

Grafika: --nadruk = przod torby w proporcjach szer:wys (domyslnie 240x320 mm, na przykład 1500x2000 px); --nadruk-tyl (domyslnie
ten sam), --nadruk-bok (fald boczny gleb:wys, 100x320). Albo --logo + --kolor: znak na srodku przodu i tylu.
Papier --papier-torby kraft|bialy|kolor (kolor = --kolor, papier barwiony w masie); uchwyty --uchwyty skrecane|plaskie
(--kolor-uchwytow). Wymiary --wymiary 240x100x320 (mm, szer x gleb x wys). Folia/tloczenie/lakier (auto) na nadruku przodu.
Ujecia: calosc (dwie torby: przodem i pod katem, z widocznym faldem), detal (znak, faktura papieru, gorne zagiecie i uchwyt).
Przyklad:
  mockup bag --logo mark-dark-2048.png --papier-torby kraft --uchwyty skrecane --ujecie oba -o bag.png
  mockup bag --logo mark-white-2048.png --papier-torby kolor --kolor '#15131A' --uchwyty plaskie --folia auto -o bag.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Matrix, Vector

p = mk.parser(__doc__, blat="beton", hdri="studio_small_08", hdri_moc=0.45, przyslona=5.6)
g = p.add_argument_group("torba")
g.add_argument("--nadruk", help="grafika przodu torby (szer:wys, 240:320)")
g.add_argument("--nadruk-tyl", help="grafika tylu (domyslnie jak przod)")
g.add_argument("--nadruk-bok", help="grafika faldu bocznego (gleb:wys, 100:320); domyslnie gladki papier")
g.add_argument("--papier-torby", default="kraft", choices=["kraft", "bialy", "kolor"], help="papier torby")
g.add_argument("--uchwyty", default="skrecane", choices=["skrecane", "plaskie"], help="rodzaj uchwytow")
g.add_argument("--kolor-uchwytow", help="kolor uchwytow (domyslnie jak papier)")
g.add_argument("--wymiary", default="240x100x320", help="szer x gleb x wys w mm")
g.add_argument(
    "--rozmiar-logo",
    type=float,
    default=0.34,
    help="szerokosc znaku jako czesc szerokosci przodu (przy --logo)",
)
g.add_argument("--sciana", default="tynk", help="sciana w tle: nazwa powierzchni, brak albo #RRGGBB")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, D, H = [float(x) / 1000 for x in a.wymiary.lower().split("x")]
T = 0.00016  # Opis obejmuje: grubosc papieru.
ZAG = 0.045  # Zagiecie gornej krawedzi do srodka.
PAPIERY = {"kraft": "#94704A", "bialy": "#F1EFEA"}
kol_pap = PAPIERY.get(a.papier_torby, a.kolor)
podl = "kraft" if a.papier_torby == "kraft" else "papier-offset"
kol_uch = a.kolor_uchwytow or (kol_pap if a.papier_torby != "bialy" or a.uchwyty == "plaskie" else "#EDEAE3")


def px(m):
    return max(64, int(round(m * 1000 * 6.25)))


# Poniższa sekcja obejmuje: materialy.
auto = None
if a.nadruk:
    g_przod = a.nadruk
elif a.logo:
    g_przod, auto = mk.sklad(px(W), px(H), kol_pap, a.logo, 0.5, 0.44, a.rozmiar_logo)
else:
    sys.exit("Podaj --nadruk albo --logo")
g_tyl = a.nadruk_tyl or g_przod
g_bok = a.nadruk_bok or mk.sklad(px(D), px(H), kol_pap)[0]
g_gladki = mk.sklad(px(W), px(H), kol_pap)[
    0
]  # Opis obejmuje: plaski obraz, zeby faktura kraftu byla taka sama jak na nadruku.


KRAFT = os.path.join(mk.AMBIENTCG, "Paper004")
_kr = [os.path.join(KRAFT, x) for x in sorted(os.listdir(KRAFT))]
KR_KOL = next(x for x in _kr if x.endswith("_Color.jpg"))
KR_NOR = next(x for x in _kr if x.endswith("_NormalGL.jpg"))
_t = mk.piksele(KR_KOL)[..., :3]
KR_SR = [
    float(x) for x in np.mean((np.clip(_t, 0, 1) ** 2.2).reshape(-1, 3), axis=0)
]  # Opis obejmuje: srednia liniowa na kanal (normalizacja).


def fakturuj(m, sila):
    """Opis obejmuje: faktura papieru z tekstury Paper004 (ambientCG): wlokna mnoza kolor nadruku, mapa normalnych + lekkie falowanie arkusza."""
    n, lt = m.node_tree.nodes, m.node_tree.links
    pb = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / 0.3,) * 3
    lt.new(tc.outputs["Object"], mp.inputs["Vector"])
    tk = mk.tex_obraz(n, lt, mk.obraz(KR_KOL), mp.outputs["Vector"], "Linear", "REPEAT")
    tk.projection = "BOX"
    tk.projection_blend = 0.3
    norm = mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, tk.outputs["Color"], tuple(1 / x for x in KR_SR) + (1,))
    if pb.inputs["Base Color"].links:
        src = pb.inputs["Base Color"].links[0].from_socket
        lt.new(mk.mix_rgb_blend(n, lt, "MULTIPLY", sila, src, norm), pb.inputs["Base Color"])
    tn = mk.tex_obraz(n, lt, mk.obraz(KR_NOR, False), mp.outputs["Vector"], "Linear", "REPEAT")
    tn.projection = "BOX"
    tn.projection_blend = 0.3
    nm = n.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.6 * sila + 0.15
    lt.new(tn.outputs["Color"], nm.inputs["Color"])
    fal = n.new("ShaderNodeTexNoise")
    fal.inputs["Scale"].default_value = 7
    fal.inputs["Detail"].default_value = 2
    lt.new(tc.outputs["Object"], fal.inputs["Vector"])
    b2 = n.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = 1.0
    b2.inputs["Distance"].default_value = 0.0012
    lt.new(fal.outputs["Fac"], b2.inputs["Height"])
    lt.new(nm.outputs["Normal"], b2.inputs["Normal"])
    celu = [b for b in n if b.type == "BUMP" and b is not b2 and not b.inputs["Normal"].links]
    if celu:
        for b in celu:
            lt.new(b2.outputs["Normal"], b.inputs["Normal"])
    else:
        lt.new(b2.outputs["Normal"], pb.inputs["Normal"])
    return m


def papier(nazwa, graf, maski=False):
    return fakturuj(_papier(nazwa, graf, maski), 0.8 if podl == "kraft" else 0.25)


def _papier(nazwa, graf, maski=False):
    return mk.material_druku(
        nazwa,
        graf,
        podloze=podl,
        wykonczenie=a.wykonczenie if maski else ("mat" if a.wykonczenie == "softtouch" else a.wykonczenie),
        folia=mk.maska(a.folia, auto) if maski else None,
        kolor_folii=a.kolor_folii,
        tloczenie=mk.maska(a.tloczenie, auto) if maski else None,
        tloczenie_typ=a.tloczenie_typ,
        lakier=mk.maska(a.lakier, auto) if maski else None,
        glebokosc_mm=0.2,
    )


m_przod = papier("przod", g_przod, True)
m_tyl = papier("tyl", g_tyl, False)
m_bok = papier("bok", g_bok)
m_wn = papier("wnetrze", g_gladki)
m_kraw = mk.material_prosty("krawedz", kol_pap, 0.85)


def material_sznurka():
    """Opis obejmuje: skrecany sznurek papierowy: kolor papieru, splot jako fala ukosna w UV (u wzdluz, v dookola)."""
    m = bpy.data.materials.new("sznurek")
    n, lt, pb, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    wv = n.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "DIAGONAL"
    wv.inputs["Scale"].default_value = 1.0
    wv.inputs["Distortion"].default_value = 1.5
    wv.inputs["Detail"].default_value = 3
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (140.0, 3.0, 1.0)
    lt.new(tc.outputs["UV"], mp.inputs["Vector"])
    lt.new(mp.outputs["Vector"], wv.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1500
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    base = mk.hex_lin(kol_uch)
    c = mk.mix_rgb_blend(n, lt, "MULTIPLY", 0.35, base, wv.outputs["Color"])
    c = mk.mix_rgb_blend(n, lt, "OVERLAY", 0.25, c, nz.outputs["Color"])
    lt.new(c, pb.inputs["Base Color"])
    pb.inputs["Roughness"].default_value = 0.85
    bm = n.new("ShaderNodeBump")
    bm.inputs["Strength"].default_value = 0.6
    bm.inputs["Distance"].default_value = 0.0004
    lt.new(wv.outputs["Fac"], bm.inputs["Height"])
    lt.new(bm.outputs["Normal"], pb.inputs["Normal"])
    return m


# Poniższa sekcja obejmuje: geometria.
def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def plaszcz(nazwa):
    """Opis obejmuje: scianki torby: przod (y-), fald prawy, tyl, fald lewy. Falda: pionowe zagiecie do srodka, glebsze u gory;
    przod i tyl lekko wybrzuszone. Opis obejmuje: dno plaskie. UV 0..1 na kazda sciane."""
    nz, nf, ng = 48, 28, 10
    zs = [H * k / nz for k in range(nz + 1)]

    def g_zag(z):  # Wciecie faldu bocznego (m).
        return 0.004 + 0.020 * smooth((z - 0.03) / (H - 0.03)) ** 1.3 if z > 0.02 else 0.004 * z / 0.02

    def wybrz(u, z):  # Opis obejmuje: wybrzuszenie przodu/tylu.
        return 0.0035 * math.sin(math.pi * u) * smooth(z / 0.06) * (1 - 0.6 * smooth((z - H + 0.07) / 0.07))

    kol = []  # Opis obejmuje: (sciana, u) dla kolejnych kolumn obrysu (CCW z gory).
    for i in range(nf):
        kol.append((0, i / nf))
    for i in range(2 * ng):
        kol.append((1, i / (2 * ng)))
    for i in range(nf):
        kol.append((2, i / nf))
    for i in range(2 * ng):
        kol.append((3, i / (2 * ng)))
    n = len(kol)

    def punkt(s, u, z):
        gz = g_zag(z)
        if s == 0:
            return (-W / 2 + u * W, -D / 2 - wybrz(u, z), z)
        if s == 2:
            return (W / 2 - u * W, D / 2 + wybrz(u, z), z)
        sgn = 1 if s == 1 else -1
        y = (-D / 2 + u * D) * sgn
        x = sgn * (W / 2 - gz * (1 - abs(2 * u - 1)) ** 1.0)
        return (x, y, z)

    V = [punkt(s, u, z) for z in zs for (s, u) in kol]
    F, UV, M = [], {}, []
    for j in range(nz):
        for i in range(n):
            i2 = (i + 1) % n
            s, u0 = kol[i]
            u1 = kol[i2][1] if kol[i2][0] == s else 1.0
            f = (j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i)
            fi = len(F)
            F.append(f)
            M.append(s)
            UV[(fi, f[0])] = (u0, zs[j] / H)
            UV[(fi, f[1])] = (u1, zs[j] / H)
            UV[(fi, f[2])] = (u1, zs[j + 1] / H)
            UV[(fi, f[3])] = (u0, zs[j + 1] / H)
    # Dno.
    F.append(tuple(range(n))[::-1])
    M.append(4)
    fi = len(F) - 1
    for vi in F[-1]:
        UV[(fi, vi)] = (V[vi][0] / W + 0.5, V[vi][1] / D + 0.5)
    ob = mk.siatka(nazwa, V, F, UV, gladko=True)
    for m in (m_przod, m_bok, m_tyl, m_bok, m_wn) + (m_wn,) * 5 + (m_kraw,) * 5:
        ob.data.materials.append(m)
    for pl, s in zip(ob.data.polygons, M, strict=False):
        pl.material_index = s
    # Opis obejmuje: ostre zagiecia faldu (krawedzie pionowe na rogach i w srodku faldu): osobne normalne.
    so = ob.modifiers.new("papier", "SOLIDIFY")
    so.thickness = T
    so.offset = -1.0
    so.use_even_offset = True
    so.material_offset = 5
    so.material_offset_rim = 10
    try:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
        ob.select_set(False)
    except Exception:
        pass
    # Zagiecie u gory: pas papieru po wewnetrznej stronie.
    Vb = [(x * (1 - 0.006), y * (1 - 0.02), z) for (x, y, z) in V if z >= H - ZAG - 1e-6]
    nrow = len(Vb) // n
    Fb = []
    for j in range(nrow - 1):
        for i in range(n):
            i2 = (i + 1) % n
            Fb.append(((j + 1) * n + i, (j + 1) * n + i2, j * n + i2, j * n + i))
    pas = mk.siatka(nazwa + "_zagiecie", Vb, Fb, material=m_wn, gladko=True)
    so = pas.modifiers.new("papier", "SOLIDIFY")
    so.thickness = T
    so.offset = 1.0
    return [ob, pas]


def bezier(P, t):
    s = 1 - t
    return P[0] * s**3 + P[1] * 3 * s * s * t + P[2] * 3 * s * t * t + P[3] * t**3


def rura(nazwa, P, a_, b_, M, K, wykl=2.0, skret=None, material=None):
    """Przekroj (a_ w plaszczyznie XZ, b_ wzdluz Y) wzdluz krzywej Beziera w XZ; skret = skok splotu (m) dla sznurka 3-zylowego."""
    P = [Vector(x) for x in P]
    Y = Vector((0, 1, 0))
    V, F, UV = [], [], {}
    dl = 0.0
    prev = None
    dls = []
    for i in range(M + 1):
        C = bezier(P, i / M)
        dl += (C - prev).length if prev is not None else 0.0
        prev = C
        dls.append(dl)
    for i in range(M + 1):
        t = i / M
        C = bezier(P, t)
        Tn = (bezier(P, min(1, t + 1e-3)) - bezier(P, max(0, t - 1e-3))).normalized()
        Nn = Y.cross(Tn).normalized()
        for k in range(K):
            f = 2 * math.pi * k / K
            c, s = math.cos(f), math.sin(f)
            cx = math.copysign(abs(c) ** (2 / wykl), c)
            sy = math.copysign(abs(s) ** (2 / wykl), s)
            r = 1.0
            if skret:
                r = 0.84 + 0.16 * abs(math.cos(1.5 * f - 2 * math.pi * dls[i] / skret))
            V.append(tuple(C + Nn * (a_ * r * cx) + Y * (b_ * r * sy)))
    for i in range(M):
        for k in range(K):
            k2 = (k + 1) % K
            f = (i * K + k, i * K + k2, (i + 1) * K + k2, (i + 1) * K + k)
            fi = len(F)
            F.append(f)
            for vi, (ii, kk) in zip(f, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)), strict=False):
                UV[(fi, vi)] = (dls[ii], kk / K)
    ob = mk.siatka(nazwa, V, F, UV, material, gladko=True)
    return ob


m_sznur = material_sznurka() if a.uchwyty == "skrecane" else papier("uchwyt", g_gladki)
m_lata = papier("lata", g_gladki)


def uchwyty(nazwa):
    """Para uchwytow (przod i tyl) z koncami przyklejonymi od wewnatrz pod lata wzmacniajaca."""
    obs = []
    for strona in (-1, 1):
        if a.uchwyty == "skrecane":
            xk, zk = 0.046, H - 0.032
            P = [(-xk, 0, zk), (-xk - 0.012, 0, H + 0.125), (xk + 0.012, 0, H + 0.125), (xk, 0, zk)]
            u = rura(nazwa + f"_uchwyt{strona}", P, 0.0026, 0.0026, 360, 14, 2.0, 0.009, m_sznur)
            yk = strona * (D / 2 - 0.0034)
        else:
            xk, zk = 0.05, H - 0.034
            P = [(-xk, 0, zk), (-xk - 0.004, 0, H + 0.1), (xk + 0.004, 0, H + 0.1), (xk, 0, zk)]
            u = rura(nazwa + f"_uchwyt{strona}", P, 0.0075, 0.00022, 160, 16, 8.0, None, m_sznur)
            yk = strona * (D / 2 - 0.0006)
        # Opis obejmuje: uchwyt lekko odchylony na zewnatrz od pionu (os obrotu: gorna krawedz torby).
        pivot = Vector((0, yk, H - 0.03))
        R = (
            Matrix.Translation(pivot)
            @ Matrix.Rotation(math.radians(-strona * 14), 4, "X")
            @ Matrix.Translation(-Vector((0, 0, H - 0.03)))
        )
        u.data.transform(R)
        obs.append(u)
        # Lata wzmacniajaca na koncach uchwytu (od wewnatrz).
        yl = strona * (D / 2 - (0.0062 if a.uchwyty == "skrecane" else 0.0012))
        lata = mk.plaszczyzna(
            nazwa + f"_lata{strona}",
            0.15,
            0.04,
            m_lata,
            poz=(0, yl, H - 0.028),
            rot=(math.radians(90), 0, 0),
        )
        so = lata.modifiers.new("papier", "SOLIDIFY")
        so.thickness = T
        obs.append(lata)
    return obs


def torba(nazwa, poz, rot_z):
    obs = plaszcz(nazwa) + uchwyty(nazwa)
    e = bpy.data.objects.new(nazwa, None)
    mk.dodaj(e)
    for o in obs:
        o.parent = e
        o.matrix_parent_inverse = Matrix.Identity(4)
    e.location = poz
    e.rotation_euler = (0, 0, math.radians(rot_z))
    return e


torba("torba", (0.0, 0.0, 0.0), -6)
torba("torba2", (0.30, 0.12, 0.0), -52)

if a.blat == "studio":
    mk.podloze(a, rozmiar=6.0, krzywa=True)
else:
    mk.podloze(a, rozmiar=6.0)
    if a.sciana != "brak":
        ms = (
            mk.material_prosty("sciana", a.sciana, 0.9)
            if a.sciana.startswith("#")
            else mk.material_pbr("sciana", a.sciana, skala_m=1.5)
        )
        mk.plaszczyzna("sciana", 6.0, 3.0, ms, poz=(0, 0.9, 1.5), rot=(math.radians(90), 0, 0))
mk.swiat(a)
CEL = (0.14, 0.05, 0.19)
mk.oswietlenie_stolowe(a, cel=CEL, skala=1.3, moc=170, azymut=-55, wysokosc=36, kamera_az=4, kamera_el=10)

# Opis obejmuje: blenda przed torbami (tylko w odbiciach): folia i lakier maja co odbijac.
bl = mk.swiatlo("blenda", (0, -0.05, 0.2), -18, 14, 1.8, 60 * a.swiatlo, rozmiar=1.4, ksztalt="RECTANGLE")
bl.data.size_y = 0.9
bl.visible_diffuse = False
bl.visible_transmission = False
bl.visible_volume_scatter = False


def calosc():
    return mk.kamera_orbita(
        CEL, 1.4, 4, 10, ogniskowa=50, przyslona=a.przyslona, fokus=(0.0, -D / 2, 0.2), przesuniecie=(0, 0.03)
    )


def detal():
    f = (-0.01, -D / 2, 0.24)
    return mk.kamera_orbita(
        f,
        1.12,
        -18,
        12,
        ogniskowa=100,
        przyslona=max(a.przyslona * 0.7, 2.8) if a.przyslona else 0,
        fokus=(0.0, -D / 2, 0.23),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
