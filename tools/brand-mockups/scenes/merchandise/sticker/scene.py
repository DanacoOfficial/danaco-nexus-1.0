# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/merchandise/sticker/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Naklejki wyciete po obrysie znaku (die-cut) z bialym marginesem: winyl z polyskiem, jedna z odklejonym rogiem; na laptopie i luzem.

Grafika: --logo (PNG z przezroczystoscia albo SVG) - obrys naklejki to kanal alfa znaku poszerzony o --margines mm;
wewnetrzne otwory sa wypelniane, bliskie czesci znaku laczone (jedna naklejka). Dodatkowe wzory: --wzory a.png b.png.
Wariant holo: --kolor-folii holo (folia holograficzna pod znakiem, bez --folia = 'auto'); --folia caly = cala naklejka.
Ujecia: calosc (zamkniety laptop z naklejka i naklejki na blacie), detal (odklejony rog z grubosci winylu).
Przyklad:
  mockup sticker --logo monogram.png --ujecie oba -o sticker.png
  mockup sticker --logo znak.png --wzory logo-poziome.png --kolor-folii holo --margines 4 -o sticker-holo.png
"""

import json
import math
import os
import subprocess
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

p = mk.parser(
    __doc__, blat="dab-jasny", hdri="studio_small_08", hdri_moc=0.35, przyslona=4.0, wykonczenie="polysk"
)
g = p.add_argument_group("naklejka")
g.add_argument(
    "--wzory", nargs="*", default=[], help="dodatkowe znaki (PNG z alfa) na pozostalych naklejkach"
)
g.add_argument("--margines", type=float, default=3.0, help="bialy margines wokol znaku (mm)")
g.add_argument("--kolor-marginesu", default="#FFFFFF", help="kolor winylu marginesu (#RRGGBB)")
g.add_argument("--szer-naklejki", type=float, default=7.0, help="szerokosc najwiekszej naklejki (cm)")
g.add_argument(
    "--laptop", default="grafit", choices=["grafit", "srebrny", "brak"], help="zamkniety laptop z naklejka"
)
g.add_argument("--odklejenie", type=float, default=1.0, help="sila odklejenia rogu (0 = plasko)")
a = mk.argumenty(p)
mk.nowa_scena(a)
if not a.logo:
    sys.exit("Podaj --logo (znak z przezroczystym tlem)")

PXMM = 14.0  # Opis obejmuje: rozdzielczosc grafiki naklejki (px/mm).


# Poniższa sekcja obejmuje: morfologia maski (numpy, odleglosc euklidesowa).
def odleglosc(m, skala=4):
    """Odleglosc (px pelnej rozdzielczosci) kazdego piksela poza maska od najblizszego piksela maski."""
    h, w = m.shape
    hs, ws = max(8, h // skala), max(8, w // skala)
    ms = mk.skaluj(m.astype(np.float32), ws, hs) > 0.5
    gr = ms & ~(np.roll(ms, 1, 0) & np.roll(ms, -1, 0) & np.roll(ms, 1, 1) & np.roll(ms, -1, 1))
    by, bx = np.nonzero(gr)
    bp = np.c_[bx, by].astype(np.float32)
    YY, XX = np.mgrid[0:hs, 0:ws]
    q = np.c_[XX.ravel(), YY.ravel()].astype(np.float32)
    d = np.full(len(q), 1e9, np.float32)
    for i in range(0, len(bp), 400):
        b = bp[i : i + 400]
        dd = ((q[:, None, :] - b[None]) ** 2).sum(2).min(1)
        d = np.minimum(d, dd)
    d = np.sqrt(d).reshape(hs, ws)
    d[ms] = 0
    return mk.skaluj(d, w, h) * (w / ws)


def poszerz(m, r):
    return (odleglosc(m) <= r).astype(np.float32)


def zwez(m, r):
    return 1 - poszerz(1 - m, r)


def obrys_potrace(maska, px_na_m):
    """Maska (wiersz 0 = dol): najwiekszy zewnetrzny obrys (wspolrzedne w m, srodek w 0,0)."""
    h, w = maska.shape
    pbm = os.path.join(mk.TMP, "naklejka.pbm")
    with open(pbm, "wb") as f:
        f.write(b"P4\n%d %d\n" % (w, h))
        f.write(np.packbits((maska[::-1] > 0.5).astype(np.uint8), axis=1).tobytes())
    wyn = subprocess.run(
        ["potrace", "-b", "geojson", "-a", "1.0", "-O", "0.4", "-o", "-", pbm],
        check=True,
        capture_output=True,
    ).stdout
    gj = json.loads(wyn)
    najw, pole = None, -1
    for ft in gj["features"]:
        geo = ft["geometry"]
        polys = [geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]
        for pl in polys:
            ring = np.array(pl[0], float)
            A = abs(np.dot(ring[:-1, 0], ring[1:, 1]) - np.dot(ring[1:, 0], ring[:-1, 1])) / 2
            if A > pole:
                najw, pole = ring, A
    ring = najw[:-1]
    # Zageszczenie i wygladzenie.
    return (ring - np.array([w / 2, h / 2])) / px_na_m


def naklejka_z_logo(logo, szer_m, nazwa):
    """Buduje grafike, maski i obrys naklejki. Zwraca slownik."""
    L = mk.piksele(logo)
    if L[..., 3].min() > 0.99:
        sys.exit("Znak musi miec przezroczyste tlo: " + logo)
    # Przyciecie do tresci.
    al = L[..., 3]
    ys, xs = np.where(al > 0.05)
    L = L[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    marg_px = a.margines * PXMM
    lw = int(szer_m * 1000 * PXMM - 2 * marg_px)
    lh = int(lw * L.shape[0] / L.shape[1])
    if lh > lw * 1.25:  # Opis obejmuje: wysoki znak: ogranicz wysokosc.
        lh = int(lw * 1.25)
        lw = int(lh * L.shape[1] / L.shape[0])
    L = mk.skaluj(L, lw, lh)
    pad = int(marg_px + 6 * PXMM)
    W, H = lw + 2 * pad, lh + 2 * pad
    A = np.zeros((H, W), np.float32)
    A[pad : pad + lh, pad : pad + lw] = L[..., 3] > 0.5
    D = poszerz(A, marg_px)
    zam = 3.0 * PXMM
    D = zwez(poszerz(D, zam), zam)
    D = (mk.rozmyj(D, 3) > 0.5).astype(np.float32)
    obrys = obrys_potrace(D, PXMM * 1000)
    kol = np.ones((H, W, 3), np.float32) * mk.hex_srgb(a.kolor_marginesu)
    alf = np.zeros((H, W), np.float32)
    alf[pad : pad + lh, pad : pad + lw] = L[..., 3]
    kol[pad : pad + lh, pad : pad + lw] = (
        kol[pad : pad + lh, pad : pad + lw] * (1 - L[..., 3:4]) + L[..., :3] * L[..., 3:4]
    )
    graf = mk.zapisz_png(np.dstack([kol, np.ones((H, W), np.float32)]), nazwa + "_graf")
    return dict(
        obrys=obrys, grafika=graf, maska_znaku=alf, maska_naklejki=D, W=W / PXMM / 1000, H=H / PXMM / 1000
    )


# Poniższa sekcja obejmuje: siatka naklejki z odklejonym rogiem.
def w_wielokacie(pt, poly):
    x, y = pt[:, 0][:, None], pt[:, 1][:, None]
    x1, y1 = poly[:, 0][None], poly[:, 1][None]
    x2, y2 = np.roll(poly[:, 0], -1)[None], np.roll(poly[:, 1], -1)[None]
    c = ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
    return c.sum(1) % 2 == 1


def odl_do_obrysu(pt, poly):
    a_ = poly
    b_ = np.roll(poly, -1, 0)
    out = np.full(len(pt), 1e9)
    for i in range(0, len(pt), 3000):
        q = pt[i : i + 3000][:, None, :]
        ab = (b_ - a_)[None]
        aq = q - a_[None]
        t = np.clip((aq * ab).sum(2) / ((ab * ab).sum(2) + 1e-12), 0, 1)
        out[i : i + 3000] = np.linalg.norm(aq - ab * t[..., None], axis=2).min(1)
    return out


def buduj(nazwa, d, materialy, poz, rot_z, z0, rog=None, promien=0.005, kat_max=75.0, krok=0.0011):
    """Opis obejmuje: naklejka: CDT obrysu + siatki punktow; rog = (kierunek_xy, odleglosc_linii_od_skraju_m): odklejenie."""
    ob_ = d["obrys"]
    # Rownomierne zageszczenie obrysu.
    seg = np.linalg.norm(np.roll(ob_, -1, 0) - ob_, axis=1)
    s = np.r_[0, np.cumsum(seg)]
    ss = np.arange(0, s[-1], krok * 0.7)
    zam = np.vstack([ob_, ob_[:1]])
    kr = np.stack([np.interp(ss, s, zam[:, 0]), np.interp(ss, s, zam[:, 1])], 1)
    if np.cross(kr[1] - kr[0], kr[2] - kr[1]) < 0 and False:
        pass
    # Opis obejmuje: orientacja CCW.
    A = np.dot(kr[:, 0], np.roll(kr[:, 1], -1)) - np.dot(np.roll(kr[:, 0], -1), kr[:, 1])
    if A < 0:
        kr = kr[::-1]
    gx = np.arange(kr[:, 0].min(), kr[:, 0].max(), krok)
    gy = np.arange(kr[:, 1].min(), kr[:, 1].max(), krok)
    GX, GY = np.meshgrid(gx, gy)
    GX = GX + (np.arange(len(gy))[:, None] % 2) * krok / 2
    wn = np.c_[GX.ravel(), GY.ravel()]
    wn = wn[w_wielokacie(wn, kr)]
    wn = wn[odl_do_obrysu(wn, kr) > krok * 0.55]
    nb = len(kr)
    V2, E2, F2, _, _, _ = delaunay_2d_cdt(
        [Vector((float(x), float(y))) for x, y in np.vstack([kr, wn])], [], [list(range(nb))], 1, 1e-8, False
    )
    xy = np.array([[v.x, v.y] for v in V2])
    z = np.zeros(len(xy))
    X = xy.copy()
    if rog is not None and a.odklejenie > 0:
        kier = np.array(rog[0], float)
        kier /= np.linalg.norm(kier)
        sp = xy @ kier
        s0 = sp.max() - rog[1]
        t = np.maximum(sp - s0, 0)
        R = promien / a.odklejenie
        thm = math.radians(kat_max) * min(1.0, a.odklejenie)
        th = np.minimum(t / R, thm)
        reszta = np.maximum(t - R * thm, 0)
        ds = R * np.sin(th) + reszta * math.cos(thm) - t
        dz = R * (1 - np.cos(th)) + reszta * math.sin(thm)
        X = xy + np.outer(ds, kier)
        z = dz
    V = [(float(x), float(y), float(zz)) for (x, y), zz in zip(X, z, strict=False)]
    uv = [((x + d["W"] / 2) / d["W"], (y + d["H"] / 2) / d["H"]) for x, y in xy]
    me = bpy.data.meshes.new(nazwa)
    me.from_pydata(V, [], [list(f) for f in F2])
    me.update()
    for pl in me.polygons:
        if pl.normal.z < 0 and pl.center.z < 0.002:
            pl.flip()
    me.update()
    uvl = me.uv_layers.new(name="UV")
    for pl in me.polygons:
        for li, vi in zip(pl.loop_indices, pl.vertices, strict=False):
            uvl.data[li].uv = uv[vi]
    me.shade_smooth()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    for m in materialy:
        me.materials.append(m)
    so = ob.modifiers.new("winyl", "SOLIDIFY")
    so.thickness = 0.00012
    so.offset = 1.0
    so.use_even_offset = True
    so.material_offset = 1
    so.material_offset_rim = 2
    # Uwaga: przy offset=1 gora = oryginal przesuniety w gore; material_offset dotyczy kopii (spod).
    ob.location = (poz[0], poz[1], z0)
    ob.rotation_euler = (0, 0, math.radians(rot_z))
    return ob


# Poniższa sekcja obejmuje: materialy naklejek.
def dodaj_holo(m, maska_tab, nazwa):
    """Wstawia folie holograficzna (teczowa, zmienna z katem patrzenia) pod maska do gotowego materialu."""
    n, lt = m.node_tree.nodes, m.node_tree.links
    out = n["Material Output"]
    zrodlo = out.inputs["Surface"].links[0].from_socket
    tc = n.new("ShaderNodeTexCoord")
    tm = mk.tex_obraz(
        n,
        lt,
        mk.obraz(mk.zapisz_png(np.clip(maska_tab, 0, 1).astype(np.float32), nazwa + "_holo"), False),
        tc.outputs["UV"],
    )
    lw = n.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 18
    nz.inputs["Detail"].default_value = 2
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    sep = n.new("ShaderNodeSeparateXYZ")
    lt.new(tc.outputs["Object"], sep.inputs[0])
    s1 = n.new("ShaderNodeMath")
    s1.operation = "MULTIPLY_ADD"
    s1.inputs[1].default_value = 2.2
    lt.new(lw.outputs["Facing"], s1.inputs[0])
    lt.new(nz.outputs["Fac"], s1.inputs[2])
    s2 = n.new("ShaderNodeMath")
    s2.operation = "MULTIPLY_ADD"
    s2.inputs[1].default_value = 14.0
    lt.new(sep.outputs["X"], s2.inputs[0])
    lt.new(s1.outputs[0], s2.inputs[2])
    fr = n.new("ShaderNodeMath")
    fr.operation = "FRACT"
    lt.new(s2.outputs[0], fr.inputs[0])
    cr = n.new("ShaderNodeValToRGB")
    kol = [
        (0.0, (1.0, 0.45, 0.55)),
        (0.17, (1.0, 0.8, 0.4)),
        (0.33, (0.55, 1.0, 0.6)),
        (0.5, (0.35, 0.9, 1.0)),
        (0.67, (0.45, 0.5, 1.0)),
        (0.83, (0.9, 0.45, 1.0)),
        (1.0, (1.0, 0.45, 0.55)),
    ]
    el = cr.color_ramp.elements
    el[0].position, el[0].color = kol[0][0], (*kol[0][1], 1)
    el[1].position, el[1].color = kol[-1][0], (*kol[-1][1], 1)
    for pz, c in kol[1:-1]:
        e = el.new(pz)
        e.color = (*c, 1)
    lt.new(fr.outputs[0], cr.inputs["Fac"])
    h = n.new("ShaderNodeBsdfPrincipled")
    lt.new(cr.outputs["Color"], h.inputs["Base Color"])
    h.inputs["Metallic"].default_value = 1.0
    h.inputs["Roughness"].default_value = 0.16
    h.inputs["Coat Weight"].default_value = 1.0
    h.inputs["Coat Roughness"].default_value = 0.03
    mx = n.new("ShaderNodeMixShader")
    lt.new(tm.outputs["Color"], mx.inputs["Fac"])
    lt.new(zrodlo, mx.inputs[1])
    lt.new(h.outputs["BSDF"], mx.inputs[2])
    lt.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m


def materialy_naklejki(d, nazwa):
    auto = d["maska_znaku"]
    fol = None
    if a.folia == "caly":
        fol = d["maska_naklejki"]
    elif a.folia:
        fol = mk.maska(a.folia, auto)
    elif a.kolor_folii == "holo" and "--kolor-folii" in sys.argv:
        fol = auto
    holo = fol is not None and a.kolor_folii == "holo"
    gora = mk.material_druku(
        nazwa,
        d["grafika"],
        podloze="plastik",
        wykonczenie=a.wykonczenie,
        folia=None if holo else fol,
        kolor_folii=a.kolor_folii,
        tloczenie=mk.maska(a.tloczenie, auto),
        lakier=mk.maska(a.lakier, auto),
        glebokosc_mm=0.03,
        uv="UV",
    )
    if holo:
        dodaj_holo(gora, fol, nazwa)
    spod = mk.material_prosty(nazwa + "_klej", "#E9E7E2", 0.55, Specular_IOR_Level=0.3)
    krawedz = mk.material_prosty(
        nazwa + "_krawedz", a.kolor_marginesu, 0.35, Coat_Weight=0.5, Coat_Roughness=0.1
    )
    return [gora, spod, krawedz]


szer = a.szer_naklejki / 100
wzory = [a.logo] + list(a.wzory)
N0 = naklejka_z_logo(wzory[0], szer, "n0")
N1 = naklejka_z_logo(wzory[1 % len(wzory)], szer * 0.78, "n1") if len(wzory) > 1 else N0
N2 = naklejka_z_logo(wzory[2 % len(wzory)], szer * 1.05, "n2") if len(wzory) > 2 else None
M0 = materialy_naklejki(N0, "naklejka0")
M1 = materialy_naklejki(N1, "naklejka1") if N1 is not N0 else M0

# Poniższa sekcja obejmuje: scena: laptop zamkniety + naklejki.
Z_LAP = 0.0
if a.laptop != "brak":
    LW, LD, LT = 0.3125, 0.2215, 0.0155
    ciemny = a.laptop == "grafit"
    m_alu = mk.material_prosty(
        "aluminium", (0.13, 0.135, 0.145) if ciemny else (0.8, 0.8, 0.81), 0.34, metal=1.0
    )
    bm = bmesh.new()
    pts = []
    rr = 0.009
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(9):
            t = math.radians(a0 + 90 * k / 8)
            pts.append(((LW / 2 - rr) * sx + rr * math.cos(t), (LD / 2 - rr) * sy + rr * math.sin(t)))
    dol = [bm.verts.new((x, y, 0.0008)) for x, y in pts]
    f = bm.faces.new(dol)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(
        bm, vec=(0, 0, LT), verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("laptop")
    bm.to_mesh(me)
    bm.free()
    lap = mk.dodaj(bpy.data.objects.new("laptop", me))
    me.materials.append(m_alu)
    b = lap.modifiers.new("f", "BEVEL")
    b.width = 0.0022
    b.segments = 5
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(50)
    me.shade_smooth()
    lap.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    lap.location = (-0.12, 0.07, 0)
    lap.rotation_euler = (0, 0, math.radians(-14))
    # Opis obejmuje: szczelina miedzy klapa a podstawa.
    mk.zaokraglony_prostopadloscian(
        "szczelina",
        LW + 0.0004,
        LD + 0.0004,
        0.0009,
        0.0004,
        mk.material_prosty("szczelina", "#050505", 0.6),
        poz=(0, 0, 0.0092),
        segmenty=2,
    ).parent = lap
    Z_LAP = 0.0008 + LT
    # Naklejka na klapie (plasko).
    buduj("naklejka_laptop", N0, M0, (-0.06, 0.10), -8, Z_LAP + 0.00002)
    if N2:
        buduj(
            "naklejka_laptop2", N2, materialy_naklejki(N2, "naklejka2"), (-0.13, -0.005), -8, Z_LAP + 0.00002
        )

# Luzem na blacie: jedna plasko, jedna z odklejonym rogiem.
buduj("naklejka_blat1", N1, M1, (0.155, 0.075), 21, 0.00002)
ODKL = (0.075, -0.075)
nak = buduj("naklejka_odkl", N0, M0, ODKL, -26, 0.00002, rog=((1.0, -0.55), 0.016), promien=0.008, kat_max=36)

mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=0.6, moc=160, azymut=-58, wysokosc=44)


def calosc():
    return mk.kamera_orbita(
        (0.02, 0.01, 0), 0.62, 8, 52, ogniskowa=50, przyslona=a.przyslona, fokus=(0.07, -0.05, 0)
    )


def detal():
    bpy.context.view_layer.update()
    kier = Vector((1.0, -0.55, 0)).normalized()
    kier.rotate(Matrix.Rotation(math.radians(-26), 3, "Z"))
    mw = nak.matrix_world
    pk = max((mw @ v.co for v in nak.data.vertices), key=lambda q: q.dot(kier))
    prost = Vector((-kier.y, kier.x, 0))
    if prost.y > 0:
        prost = -prost
    kam = (kier * 0.75 + prost * 0.66).normalized()
    c = pk - kier * 0.009
    c.z = 0.0028
    az = math.degrees(math.atan2(kam.x, -kam.y))
    return mk.kamera_orbita(
        tuple(c),
        0.13,
        az,
        17,
        ogniskowa=100,
        przyslona=max(a.przyslona * 2.5, 10.0) if a.przyslona else 0,
        fokus=tuple(c),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
