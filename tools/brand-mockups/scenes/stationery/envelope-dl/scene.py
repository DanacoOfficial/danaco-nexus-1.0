# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/envelope-dl/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Koperta DL 110x220 mm na blacie: przod z adresem i druga koperta tylem z otwarta klapka i zadrukowanym wnetrzem.

Grafika przodu: --przod w proporcjach 220:110 (na przykład 1760x880 px) albo --logo + --kolor (znak w lewym gornym rogu).
Tyl: --tyl (220:110, widok zamknietej koperty od tylu, klapka u gory) albo sklad automatyczny: kolor papieru i znak z --logo
na klapce. Wnetrze: --wnetrze kolor (#RRGGBB), 'wzor' (znak powtarzany w kolorze --kolor-wnetrza), 'brak' albo obraz
(proporcje rozlozonej koperty 220:(110+glebokosc klapki)). Klapka trojkatna albo prosta (--klapka), kat uchylenia --kat-klapki.
Ujecia: calosc (obie koperty z gory pod katem), detal (makro na uchylona klapke ze znakiem i wnetrzem).
Przyklad:
  mockup envelope-dl --przod envelope.png --logo znak.png --wnetrze wzor --ujecie oba -o envelope.png
  mockup envelope-dl --logo logo.png --kolor '#FBF9F7' --klapka prosta --wnetrze '#7B5CFF' --tloczenie auto -o envelope.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk
import numpy as np

p = mk.parser(__doc__, blat="orzech", hdri="studio_small_08", hdri_moc=0.35, przyslona=5.0, kolor="#FBF9F7")
g = p.add_argument_group("koperta DL")
g.add_argument("--przod", help="grafika przodu koperty (220:110)")
g.add_argument("--tyl", help="grafika tylu zamknietej koperty (220:110, klapka u gory)")
g.add_argument(
    "--logo-klapka", help="znak na klapce przy skladzie tylu (domyslnie --logo; 'brak' = bez znaku)"
)
g.add_argument("--wnetrze", default="wzor", help="wnetrze: #RRGGBB, wzor, brak albo obraz rozlozonej koperty")
g.add_argument("--kolor-wnetrza", default="#7B5CFF", help="kolor wzoru wnetrza (przy --wnetrze wzor)")
g.add_argument("--klapka", default="trojkatna", choices=["trojkatna", "prosta"], help="ksztalt klapki")
g.add_argument(
    "--kat-klapki",
    type=float,
    default=150.0,
    help="uchylenie klapki drugiej koperty w stopniach (0 = zamknieta)",
)
g.add_argument("--papier", default="papier-offset", choices=list(mk.PODLOZA), help="podloze druku")
g.add_argument("--kat", type=float, default=36.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, H, T = 0.220, 0.110, 0.00012  # Opis obejmuje: koperta i grubosc papieru (m).
EPS = 0.00003
A = 0.0014  # Opis obejmuje: wybrzuszenie koperty z listem (m).
TROJ = a.klapka == "trojkatna"
D = 0.068 if TROJ else 0.038  # Opis obejmuje: glebokosc klapki.
PX = (1760, 880)

# Poniższa sekcja obejmuje: grafiki.
if a.przod and "--kolor" not in sys.argv:
    px = mk.piksele(a.przod)
    kolor_papieru = "#{:02X}{:02X}{:02X}".format(
        *tuple(int(round(v * 255)) for v in px[px.shape[0] // 2, int(px.shape[1] * 0.015), :3])
    )
else:
    kolor_papieru = a.kolor


def poloz_logo(sciezka, wys_frac, lewy_mm, gora_mm):
    """Srodek znaku (x, y) dla skladu, gdy znak ma stala wysokosc i lewy gorny rog w podanych mm."""
    L = mk.piksele(sciezka)
    lh, lw = L.shape[:2]
    h_mm = wys_frac * H * 1000
    w_mm = h_mm * lw / lh
    if w_mm > 0.24 * W * 1000:  # Opis obejmuje: logo poziome: ogranicz szerokosc (~52 mm).
        w_mm = 0.24 * W * 1000
        h_mm = w_mm * lh / lw
    roz = w_mm / (W * 1000) if lw >= lh * 1.2 else h_mm / (H * 1000)
    return (lewy_mm + w_mm / 2) / (W * 1000), (gora_mm + h_mm / 2) / (H * 1000), roz


auto = None
if a.przod:
    przod = a.przod
elif a.logo:
    x, y, roz = poloz_logo(a.logo, 0.15, 14, 12)
    przod, auto = mk.sklad(*PX, kolor_papieru, a.logo, x, y, roz)
else:
    sys.exit("Podaj --przod albo --logo")

logo_klapka = None if a.logo_klapka == "brak" else (a.logo_klapka or a.logo)
if a.tyl:
    tyl = a.tyl
elif logo_klapka:
    tyl, _ = mk.sklad(*PX, kolor_papieru, logo_klapka, 0.5, (D * 0.48) / H, 0.11)
else:
    tyl = None

# Opis obejmuje: wnetrze: obraz rozlozonej koperty (x: szerokosc, y: od dolu przodu do czubka klapki).
WN_H = H + D


def wzor_wnetrza():
    wpx, hpx = 1760, int(1760 * WN_H / W)
    baza = mk.hex_srgb(a.kolor_wnetrza)
    tlo = baza * 1.0
    can = np.ones((hpx, wpx, 3), np.float32) * tlo
    znak = logo_klapka or a.logo
    krok = int(wpx / 16)
    if znak:
        L = mk.piksele(znak)
        al = L[..., 3] if L[..., 3].min() < 0.99 else 1 - L[..., :3].mean(axis=2)
        s = int(krok * 0.34)
        lh, lw = al.shape
        hh, ww = s, max(1, int(s * lw / lh))
        m = mk.skaluj(al.astype(np.float32), ww, hh)
        maska = np.zeros((hpx, wpx), np.float32)
        for j, yy in enumerate(range(-krok, hpx + krok, krok // 2)):
            off = (krok // 2) * (j % 2)
            for xx in range(-krok + off, wpx + krok, krok):
                y0, x0 = yy - hh // 2, xx - ww // 2
                ys, xs = max(0, y0), max(0, x0)
                ye, xe = min(hpx, y0 + hh), min(wpx, x0 + ww)
                if ye > ys and xe > xs:
                    maska[ys:ye, xs:xe] = np.maximum(
                        maska[ys:ye, xs:xe], m[ys - y0 : ye - y0, xs - x0 : xe - x0]
                    )
    else:
        yy, xx = np.mgrid[0:hpx, 0:wpx]
        maska = (np.abs(((xx + yy) % 22) - 11) < 2.2).astype(np.float32)
    jasny = 1 - (1 - baza) * 0.62  # Opis obejmuje: znaki: jasniejszy odcien koloru na pelnym tle.
    can = baza[None, None, :] * (1 - maska[..., None]) + jasny[None, None, :] * maska[..., None]
    return mk.zapisz_png(np.dstack([can, np.ones((hpx, wpx), np.float32)]), "wnetrze")


if a.wnetrze == "wzor":
    m_wn = mk.material_druku("wnetrze", wzor_wnetrza(), podloze=a.papier)
elif a.wnetrze == "brak":
    m_wn = mk.material_druku("wnetrze", None, kolor=kolor_papieru, podloze=a.papier)
elif a.wnetrze.startswith("#"):
    m_wn = mk.material_druku("wnetrze", None, kolor=a.wnetrze, podloze=a.papier)
else:
    m_wn = mk.material_druku("wnetrze", a.wnetrze, podloze=a.papier)

m_przod = mk.material_druku(
    "przod",
    przod,
    podloze=a.papier,
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.15,
)
m_tyl = mk.material_druku("tyl", tyl, kolor=kolor_papieru, podloze=a.papier, wykonczenie=a.wykonczenie)
m_kraw = mk.material_prosty("krawedz", kolor_papieru, 0.8)


# Poniższa sekcja obejmuje: geometria.
def uv_tyl(x, y):  # Opis obejmuje: widok tylu zamknietej koperty.
    return (x / W + 0.5, y / H + 0.5)


def uv_przod(x, y):  # Opis obejmuje: przod czytany od spodu (po odwroceniu koperty).
    return (0.5 - x / W, y / H + 0.5)


def uv_wn(x, y):  # Opis obejmuje: wnetrze rozlozone: y od dolu przodu (-H/2) do czubka klapki (H/2 + D).
    return (x / W + 0.5, (y + H / 2) / WN_H)


def poduszka(x, y):
    """Opis obejmuje: wybrzuszenie koperty z listem w srodku (0 na krawedziach, ~1 w srodku)."""
    u, v = min(1.0, abs(2 * x / W)), min(1.0, abs(2 * y / H))
    return (1 - u**3.2) * (1 - v**2.4) * (1 + 0.05 * math.sin(x * 61 + 1.3) * math.sin(y * 83 + 0.4))


def w_wielokacie(x, y, pts):
    w = False
    n = len(pts)
    for i in range(n):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            w = not w
    return w


def plyta(nazwa, pts, z_gora, mats, uv_fn, wybrzuszenie=0.0, krok=0.004):
    """Warstwa papieru z obrysu (x, y) przeciwnie do wskazowek zegara: siatka co `krok`, przycieta do obrysu,
    grubosc T w dol (Solidify). mats = [gora, spod, krawedz]; warstwa UV "UV" = uv_fn, "UVW" = wnetrze rozlozone.
    wybrzuszenie (m, ze znakiem) - przesuniecie w osi z wedlug poduszka()."""
    xs = [p_[0] for p_ in pts]
    ys = [p_[1] for p_ in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    nx, ny = max(1, round((x1 - x0) / krok)), max(1, round((y1 - y0) / krok))
    bm = bmesh.new()
    vv = [
        [bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, 0)) for i in range(nx + 1)]
        for j in range(ny + 1)
    ]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((vv[j][i], vv[j][i + 1], vv[j + 1][i + 1], vv[j + 1][i]))
    # Ciecie wzdluz bokow obrysu, ktore nie leza na prostokacie otaczajacym.
    n = len(pts)
    for k in range(n):
        (ax, ay), (bx, by) = pts[k], pts[(k + 1) % n]
        if (abs(ax - bx) < 1e-9 and abs(ax - x0) < 1e-9 or abs(ax - x1) < 1e-9 and abs(bx - x1) < 1e-9) or (
            abs(ay - by) < 1e-9 and (abs(ay - y0) < 1e-9 or abs(ay - y1) < 1e-9)
        ):
            continue
        dx, dy = bx - ax, by - ay
        bmesh.ops.bisect_plane(
            bm,
            geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
            dist=1e-7,
            plane_co=(ax, ay, 0),
            plane_no=(-dy, dx, 0),
        )
    zle = [f for f in bm.faces if not w_wielokacie(*f.calc_center_median().xy, pts)]
    bmesh.ops.delete(bm, geom=zle, context="FACES")
    for v in bm.verts:
        v.co.z = z_gora + (wybrzuszenie * poduszka(v.co.x, v.co.y) if wybrzuszenie else 0.0)
    uvl = bm.loops.layers.uv.new("UV")
    uvw = bm.loops.layers.uv.new("UVW")
    for f in bm.faces:
        for lp in f.loops:
            x, y = lp.vert.co.x, lp.vert.co.y
            lp[uvl].uv = uv_fn(x, y)
            lp[uvw].uv = uv_wn(x, y)
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    for m in mats:
        me.materials.append(m)
    so = ob.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = T
    so.offset = -1.0
    so.material_offset = 1
    so.material_offset_rim = 2
    return ob


def polowka_szer(d):
    """Polowa szerokosci klapki w odleglosci d od zgiecia."""
    if TROJ:
        rt = 0.012
        k = (W / 2) / D
        L = math.sqrt(1 + k * k)
        sin_t = k / L
        dc = D - rt / sin_t
        dt = dc + rt * k / L
        if d <= dt:
            return max((W / 2) * (1 - d / D), 1e-4)
        return math.sqrt(max(rt * rt - (d - dc) ** 2, 1e-8))
    rc = 0.009
    hw = W / 2 - 0.004 - 0.1 * d
    if d > D - rc:
        hw = hw - rc + math.sqrt(max(rc * rc - (d - (D - rc)) ** 2, 1e-8))
    return max(hw, 1e-4)


def koniec_klapki():
    if TROJ:
        rt = 0.012
        k = (W / 2) / D
        sin_t = k / math.sqrt(1 + k * k)
        return D - rt / sin_t + rt
    return D


def klapka(nazwa, kat, z_zgiecia):
    """Opis obejmuje: klapka jako siatka zgieta przy zgieciu (luk ~7 mm) z lekkim podwinieciem; zewnatrz = tyl, spod = wnetrze."""
    DE = koniec_klapki()
    nr, nc = 56, 40
    ds = [DE * (j / nr) for j in range(nr + 1)]
    alfa = math.radians(kat)
    otwarta = kat >= 90
    # Otwarta: klapka jest przedluzeniem przedniej scianki (start na jej spodzie, kierunek +y, luk ~5 mm);
    # uchylona/zamknieta: klapka wychodzi znad tylnej scianki.
    z0 = 0.0 if otwarta else z_zgiecia
    prof = [(H / 2, z0)]
    y, z = H / 2, z0
    for j in range(1, nr + 1):
        s = (ds[j] + ds[j - 1]) / 2
        if otwarta:
            Lb = 0.005
            fi = math.pi - (math.pi - alfa) * min(1.0, s / Lb) - math.radians(8) * (s / DE) ** 2
        else:
            Lb = 0.007
            fi = alfa * min(1.0, s / Lb) + (math.radians(6) * (s / DE) ** 2 if kat > 1 else 0)
        dd = ds[j] - ds[j - 1]
        y += -math.cos(fi) * dd
        z += math.sin(fi) * dd
        prof.append((y, z))
    V, F, _UVt, _UVw = [], [], {}, {}
    for j in range(nr + 1):
        hw = polowka_szer(ds[j])
        for i in range(nc + 1):
            x = (i / nc - 0.5) * 2 * hw
            V.append((x, prof[j][0], prof[j][1]))
    for j in range(nr):
        for i in range(nc):
            a_ = j * (nc + 1) + i
            F.append((a_, a_ + nc + 1, a_ + nc + 2, a_ + 1))
    uv = {}
    for fi_, f in enumerate(F):
        for vi in f:
            j, i = divmod(vi, nc + 1)
            x = V[vi][0]
            uv[(fi_, vi)] = uv_tyl(x, H / 2 - ds[j])
    ob = mk.siatka(nazwa, V, F, uv, m_tyl, gladko=True)
    ob.data.materials.append(m_wn)
    # Opis obejmuje: druga warstwa UV dla wnetrza (rozlozona klapka nad gorna krawedzia).
    w2 = ob.data.uv_layers.new(name="UVW")
    for poly in ob.data.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices, strict=False):
            j, i = divmod(vi, nc + 1)
            w2.data[li].uv = uv_wn(V[vi][0], H / 2 + ds[j])
    so = ob.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = T
    so.offset = -1.0
    so.use_even_offset = True
    so.material_offset = 1
    so.material_offset_rim = 0
    return ob


def koperta(nazwa, kat_klapki, przodem):
    """Koperta tylem do gory w ukladzie lokalnym; zwraca pusty obiekt-rodzica.
    przodem - koperta bedzie odwrocona (wybrzusza sie przod), inaczej wybrzusza sie tylna scianka."""
    rodzic = mk.dodaj(bpy.data.objects.new(nazwa, None))
    czesci = []
    # Opis obejmuje: przod (spod: grafika przodu, gora: wnetrze).
    prost = [(-W / 2, -H / 2), (W / 2, -H / 2), (W / 2, H / 2), (-W / 2, H / 2)]
    czesci.append(
        plyta(
            nazwa + "_przod", prost, T, [m_wn, m_przod, m_kraw], uv_przod, wybrzuszenie=-A if przodem else 0.0
        )
    )
    # Opis obejmuje: tylna scianka (klapy boczne i dolna sklejone): wyciecie odslania wnetrze pod klapka.
    if TROJ:
        tylna = [
            (-W / 2, -H / 2),
            (W / 2, -H / 2),
            (W / 2, H / 2 - 0.0015),
            (0.004, -0.001),
            (-0.004, -0.001),
            (-W / 2, H / 2 - 0.0015),
        ]
    else:
        tylna = [
            (-W / 2, -H / 2),
            (W / 2, -H / 2),
            (W / 2, H / 2 - 0.006),
            (W / 2 - 0.018, H / 2 - 0.024),
            (-W / 2 + 0.018, H / 2 - 0.024),
            (-W / 2, H / 2 - 0.006),
        ]
    czesci.append(
        plyta(
            nazwa + "_tyl",
            tylna,
            2 * T + EPS,
            [m_tyl, m_wn, m_kraw],
            uv_tyl,
            wybrzuszenie=0.0 if przodem else A,
        )
    )
    czesci.append(klapka(nazwa + "_klapka", kat_klapki, 3 * T + 2 * EPS))
    for c in czesci:
        c.parent = rodzic
    return rodzic


def przelacz_uv(m, warstwa):
    """Wezly Texture Coordinate.UV: UV Map z podana warstwa (dla materialu wnetrza)."""
    n, lt = m.node_tree.nodes, m.node_tree.links
    for tc in [x for x in n if x.type == "TEX_COORD"]:
        for lk in list(tc.outputs["UV"].links):
            cel = lk.to_socket
            lt.remove(lk)
            um = n.new("ShaderNodeUVMap")
            um.uv_map = warstwa
            lt.new(um.outputs["UV"], cel)


def pasek_kleju(m):
    """Opis obejmuje: pasek kleju wzdluz krawedzi klapki (od wewnatrz): ciemniejszy i gladszy; maska w ukladzie rozlozonej koperty."""
    wpx = 1100
    hpx = int(wpx * WN_H / W)
    xs = (np.arange(wpx) + 0.5) / wpx * W - W / 2
    msk = np.zeros((hpx, wpx), np.float32)
    kos = D / math.hypot(D, W / 2) if TROJ else 1.0
    for r in range(hpx):
        d = (r + 0.5) / hpx * WN_H - H
        if d <= 0.002 or d >= koniec_klapki():
            continue
        hw = polowka_szer(d)
        dist = (hw - np.abs(xs)) * kos
        if not TROJ:
            dist = np.minimum(dist, D - d)
        msk[r] = np.clip((0.010 - dist) / 0.0015, 0, 1) * (dist > 0.0006)
    msk = mk.rozmyj(msk, 1.5)
    n, lt = m.node_tree.nodes, m.node_tree.links
    p = n["Principled BSDF"]
    um = n.new("ShaderNodeUVMap")
    um.uv_map = "UVW"
    t = mk.tex_obraz(n, lt, mk.obraz(mk.zapisz_png(msk, "klej"), False), um.outputs["UV"])
    r_in = p.inputs["Roughness"].links[0].from_socket
    mx = n.new("ShaderNodeMix")
    mx.data_type = "FLOAT"
    lt.new(t.outputs["Color"], mx.inputs[0])
    lt.new(r_in, mx.inputs[2])
    mx.inputs[3].default_value = 0.32
    lt.new(mx.outputs[0], p.inputs["Roughness"])
    c_in = p.inputs["Base Color"].links[0].from_socket if p.inputs["Base Color"].links else None
    if c_in is not None:
        lt.new(mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, c_in, (0.94, 0.93, 0.9, 1)), p.inputs["Base Color"])
        # Opis obejmuje: tylko w pasku: mnozenie przez maske.
        mm = p.inputs["Base Color"].links[0].from_node
        lt.new(t.outputs["Color"], mm.inputs[0])


przelacz_uv(m_wn, "UVW")
pasek_kleju(m_wn)

k2 = koperta("koperta_tyl", a.kat_klapki, False)
k2.location = (-0.062, 0.058, 0.0)
k2.rotation_euler = (0, 0, math.radians(7.0))
k1 = koperta("koperta_przod", 0.0, True)
k1.rotation_euler = (0, math.pi, math.radians(-7.0))
k1.location = (0.058, -0.068, 3 * T + 2 * EPS)

mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=0.6, moc=110, azymut=-62, wysokosc=36)


def swiat_k2(lx, ly, z):
    c, s_ = math.cos(k2.rotation_euler.z), math.sin(k2.rotation_euler.z)
    return (k2.location.x + c * lx - s_ * ly, k2.location.y + s_ * lx + c * ly, z)


def calosc():
    return mk.kamera_orbita(
        (-0.004, 0.006, 0.0), 0.63, 6, 90 - a.kat, ogniskowa=50, przyslona=a.przyslona, fokus=(0.0, 0.0, 0)
    )


def detal():
    if a.kat_klapki >= 90:
        # Opis obejmuje: otwarta koperta od frontu: krawedz tylnej scianki, wzor wnetrza ze znakiem i zaokraglona krawedz klapki.
        f = swiat_k2(0.0, H / 2 - 0.010, 0.010)
        fok = swiat_k2(0.0, 0.016 if TROJ else H / 2 - 0.02, 0.0015)
        return mk.kamera_orbita(
            f,
            0.30,
            -2,
            24,
            ogniskowa=85,
            przyslona=max(a.przyslona * 1.4, 2.8) if a.przyslona else 0,
            fokus=fok,
        )
    # Opis obejmuje: uchylona klapka: czubek klapki ze znakiem i szczelina z wnetrzem.
    al = math.radians(a.kat_klapki)
    f = swiat_k2(0.0, H / 2 - D * 0.55 * math.cos(al), D * 0.55 * math.sin(al) + 0.002)
    return mk.kamera_orbita(
        f, 0.26, -6, 34, ogniskowa=85, przyslona=max(a.przyslona * 0.8, 2.8) if a.przyslona else 0, fokus=f
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
