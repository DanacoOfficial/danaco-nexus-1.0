# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/packaging/cup/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Kubek ceramiczny 330 ml (Ø82x95 mm) z nadrukiem owinietym wokol scianki; drugi kubek obok, blat i sciana.

Grafika: --nadruk = pelny pas wokol kubka w proporcji obwod:wysokosc 257,6:95 mm (na przykład 2576x950 px); lewa i prawa
krawedz grafiki schodza sie pod uchem, srodek grafiki (50%) jest naprzeciw ucha, a 75% szerokosci to bok widoczny,
gdy ucho jest po prawej (ujecie calosc). Albo --logo + --kolor (kolor kubka): znak skladany na bokach kubka
(--strony 2 = po obu stronach, jak w typowym nadruku sublimacyjnym). Przezroczystosc PNG = kolor szkliwa.
Szkliwo --szkliwo polysk|satyna|mat, wnetrze --kolor-wnetrza, zlota dekalkomania --folia auto.
Ujecia: calosc (dwa kubki na blacie, nisko jak w zdjeciu produktowym), detal (nadruk z bliska z odbiciem softboxu na szkliwie).
Przyklad:
  mockup cup --logo mark-white-2048.png --kolor '#15131A' --kolor-wnetrza '#FBF9F7' --ujecie oba -o cup.png
  mockup cup --nadruk pas-2576x950.png --kolor '#FFFFFF' --szkliwo mat --blat beton -o cup.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Vector

p = mk.parser(
    __doc__, blat="dab-jasny", hdri="studio_small_08", hdri_moc=0.45, przyslona=4.0, kolor="#F4F1EC"
)
g = p.add_argument_group("kubek")
g.add_argument("--nadruk", help="grafika pasa wokol kubka (obwod:wysokosc = 257,6:95, np. 2576x950 px)")
g.add_argument("--szkliwo", default="polysk", choices=["polysk", "satyna", "mat"], help="wykonczenie szkliwa")
g.add_argument("--kolor-kubka", help="kolor szkliwa na zewnatrz (domyslnie --kolor)")
g.add_argument("--kolor-wnetrza", help="kolor szkliwa wewnatrz (domyslnie jak kubek)")
g.add_argument(
    "--strony", type=int, default=2, choices=[1, 2], help="przy --logo: znak na jednym albo obu bokach"
)
g.add_argument(
    "--rozmiar-logo",
    type=float,
    help="wysokosc znaku jako czesc wysokosci kubka (domyslnie 0,42; poziome logo 0,3 szerokosci)",
)
g.add_argument("--drugi", default="tak", choices=["tak", "nie"], help="drugi kubek w tle")
g.add_argument(
    "--sciana",
    default="tynk",
    help="sciana w tle: tynk, beton, brak albo #RRGGBB (przy --blat studio pomijana)",
)
a = mk.argumenty(p)
mk.nowa_scena(a)

R, H, T = 0.041, 0.095, 0.0035  # Promien zewn., wysokosc, scianka.
OBW = 2 * math.pi * R
PX = (2576, 950)
kolor_kubka = a.kolor_kubka or a.kolor
kolor_wn = a.kolor_wnetrza or kolor_kubka


# Poniższa sekcja obejmuje: geometria.
def zaokraglij(punkty, n=8):
    """Lamana (r, z, promien_zaokraglenia): punkty z lukami stycznymi w narozach."""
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
        odl = min(rad / math.tan(kat / 2), (A - P).length * 0.49, (B - P).length * 0.49)
        rad = odl * math.tan(kat / 2)
        p1 = P + d1 * odl
        p2 = P + d2 * odl
        dwus = (d1 + d2).normalized()
        C = P + dwus * (rad / math.sin(kat / 2))
        a1 = math.atan2(p1.y - C.y, p1.x - C.x)
        a2 = math.atan2(p2.y - C.y, p2.x - C.x)
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        for k in range(n + 1):
            t = a1 + da * k / n
            wyn.append(C + Vector((math.cos(t), math.sin(t))) * rad)
    wyn.append(Vector(punkty[-1][:2]))
    return [(v.x, v.y) for v in wyn]


def toczenie(nazwa, prof, N, mat_segmentu, uv_v):
    """Bryla obrotowa wokol Z z profilu [(r, z)]; UV u = kat/2pi (szew na +X), v = uv_v(z); wspolne wierzcholki na szwie."""
    V, F, UV, M = [], [], {}, []
    idx = []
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
            f = [idx[i][j], idx[i][j2], idx[i + 1][j2], idx[i + 1][j]]
            uvs = [
                (j / N, uv_v(prof[i][1])),
                ((j + 1) / N, uv_v(prof[i][1])),
                ((j + 1) / N, uv_v(prof[i + 1][1])),
                (j / N, uv_v(prof[i + 1][1])),
            ]
            ff, uu = [], []
            for vi, uvx in zip(f, uvs, strict=False):
                if vi not in ff:
                    ff.append(vi)
                    uu.append(uvx)
            if len(ff) < 3:
                continue
            fi = len(F)
            F.append(ff)
            M.append(mat_segmentu(i))
            for vi, uvx in zip(ff, uu, strict=False):
                UV[(fi, vi)] = uvx
    ob = mk.siatka(nazwa, V, F, UV, gladko=True)
    for pl, m in zip(ob.data.polygons, M, strict=False):
        pl.material_index = m
    return ob


def bezier(P, t):
    s = 1 - t
    return P[0] * s**3 + P[1] * 3 * s * s * t + P[2] * 3 * s * t * t + P[3] * t**3


def ucho(nazwa, P, a_, b_, M=72, K=28, wykl=2.6):
    """Ucho: przekroj superelipsy (a_ w plaszczyznie ucha, b_ w poprzek) wyciagniety wzdluz krzywej Beziera w plaszczyznie XZ."""
    P = [Vector(x) for x in P]
    V, F = [], []
    Y = Vector((0, 1, 0))
    for i in range(M + 1):
        t = i / M
        C = bezier(P, t)
        Tn = (bezier(P, min(1, t + 1e-3)) - bezier(P, max(0, t - 1e-3))).normalized()
        Nn = Y.cross(Tn).normalized()
        roz = 1 + 0.45 * max(0, 1 - t / 0.14) ** 2 + 0.45 * max(0, 1 - (1 - t) / 0.14) ** 2
        for k in range(K):
            f = 2 * math.pi * k / K
            c, s = math.cos(f), math.sin(f)
            cx = math.copysign(abs(c) ** (2 / wykl), c)
            sy = math.copysign(abs(s) ** (2 / wykl), s)
            V.append(tuple(C + Nn * (a_ * roz * cx) + Y * (b_ * (1 + (roz - 1) * 0.6) * sy)))
    for i in range(M):
        for k in range(K):
            k2 = (k + 1) % K
            F.append((i * K + k, i * K + k2, (i + 1) * K + k2, (i + 1) * K + k))
    F.append(tuple(range(K))[::-1])
    F.append(tuple(M * K + k for k in range(K)))
    return mk.siatka(nazwa, V, F, gladko=True)


PROFIL = zaokraglij(
    [
        (0.0, 0.0045, 0),
        (R - 0.0085, 0.0045, 0.0015),
        (R - 0.0068, 0.0, 0.0009),
        (R, 0.0, 0.0065),
        (R, H, T * 0.49),
        (R - T, H, T * 0.49),
        (R - T, 0.0095, 0.008),
        (0.0, 0.0095, 0),
    ],
    n=10,
)
APEX = max(range(len(PROFIL)), key=lambda i: PROFIL[i][1])


def mat_segmentu(i):
    (r0, z0), (r1, z1) = PROFIL[i], PROFIL[i + 1]
    rm, zm = (r0 + r1) / 2, (z0 + z1) / 2
    if i >= APEX:
        return 3  # Wnetrze i gorna krawedz.
    if zm < 0.0012:
        return 2  # Opis obejmuje: nieszkliwiona stopka.
    if rm < R - 0.0075:
        return 1  # Opis obejmuje: spod (szkliwo bez nadruku).
    return 0  # Opis obejmuje: scianka z nadrukiem.


# Poniższa sekcja obejmuje: materialy.
SZKLIWA = {  # Szorstkosc bazy, coat, szorstkosc coat, sila faktury.
    "polysk": (0.35, 1.0, 0.02, 0.25),
    "satyna": (0.4, 0.5, 0.18, 0.5),
    "mat": (0.55, 0.0, 0.3, 1.0),
}


def material_szkliwa(nazwa, kolor, grafika=None, folia=None, kolor_folii="zloto"):
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, out = mk._uzyj(m)
    sz, coat, coat_r, fak = SZKLIWA[a.szkliwo]
    tc = n.new("ShaderNodeTexCoord")
    if grafika:
        t = mk.tex_obraz(n, lt, mk.obraz(grafika), tc.outputs["UV"], "Cubic", "CLIP")
        lt.new(
            mk.mix_rgb(n, lt, t.outputs["Alpha"], mk.hex_lin(kolor), t.outputs["Color"]),
            pb.inputs["Base Color"],
        )
    else:
        pb.inputs["Base Color"].default_value = mk.hex_lin(kolor)
    pb.inputs["Roughness"].default_value = sz
    pb.inputs["Specular IOR Level"].default_value = (
        0.5 if coat < 0.9 else 0.0
    )  # Polysk: odbija tylko warstwa szkliwa (coat).
    pb.inputs["Coat Weight"].default_value = coat
    pb.inputs["Coat Roughness"].default_value = coat_r
    pb.inputs["Coat IOR"].default_value = 1.52
    # Opis obejmuje: skorka pomaranczy szkliwa: bardzo drobne falowanie.
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 180
    nz.inputs["Detail"].default_value = 4
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    bm = n.new("ShaderNodeBump")
    bm.inputs["Strength"].default_value = 0.08 * fak
    bm.inputs["Distance"].default_value = 0.0002
    lt.new(nz.outputs["Fac"], bm.inputs["Height"])
    lt.new(bm.outputs["Normal"], pb.inputs["Normal"])
    if coat > 0:
        lt.new(bm.outputs["Normal"], pb.inputs["Coat Normal"])
    if folia is not None:
        fi = mk.tex_obraz(
            n,
            lt,
            mk.obraz(mk.zapisz_png(np.clip(folia, 0, 1), nazwa + "_folia"), False),
            tc.outputs["UV"],
            "Cubic",
            "CLIP",
        )
        met = n.new("ShaderNodeBsdfPrincipled")
        rgb, rough = mk.FOLIE.get(
            kolor_folii,
            (mk.hex_lin(kolor_folii)[:3] if kolor_folii.startswith("#") else (0.95, 0.68, 0.3), 0.16),
        )
        met.inputs["Base Color"].default_value = (*rgb, 1)
        met.inputs["Metallic"].default_value = 1.0
        met.inputs["Roughness"].default_value = rough * 0.5
        mx = n.new("ShaderNodeMixShader")
        lt.new(fi.outputs["Color"], mx.inputs["Fac"])
        lt.new(pb.outputs["BSDF"], mx.inputs[1])
        lt.new(met.outputs["BSDF"], mx.inputs[2])
        lt.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m


def material_stopki():
    m = bpy.data.materials.new("stopka")
    n, lt, pb, out = mk._uzyj(m)
    pb.inputs["Base Color"].default_value = mk.hex_lin("#D9D0C3")
    pb.inputs["Roughness"].default_value = 0.85
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 900
    nz.inputs["Detail"].default_value = 6
    bm = n.new("ShaderNodeBump")
    bm.inputs["Strength"].default_value = 0.4
    bm.inputs["Distance"].default_value = 0.0001
    lt.new(nz.outputs["Fac"], bm.inputs["Height"])
    lt.new(bm.outputs["Normal"], pb.inputs["Normal"])
    return m


# Opis obejmuje: grafika nadruku.
auto = None
if a.nadruk:
    grafika = a.nadruk
elif a.logo:
    L = mk.piksele(a.logo)
    asp = L.shape[1] / L.shape[0]
    rozm = a.rozmiar_logo or (0.42 if asp < 2.0 else 0.3)
    # Opis obejmuje: przezroczyste tlo: kolor = kolor kubka (alfa 1), wiec sklad na kolorze szkliwa.
    grafika, auto = mk.sklad(*PX, kolor_kubka, a.logo, 0.75, 0.5, rozm)
    if a.strony == 2:
        g2, m2 = mk.sklad(*PX, kolor_kubka, a.logo, 0.25, 0.5, rozm)
        t1 = mk.piksele(grafika)
        t2 = mk.piksele(g2)
        pol = np.zeros(PX[0], bool)
        pol[: PX[0] // 2] = True
        t1[:, pol] = t2[:, pol]
        grafika = mk.zapisz_png(t1, "nadruk_2str")
        auto = np.maximum(auto, m2)
else:
    sys.exit("Podaj --nadruk albo --logo")

m_druk = material_szkliwa("nadruk", kolor_kubka, grafika, mk.maska(a.folia, auto), a.kolor_folii)
m_szkl = material_szkliwa("szkliwo", kolor_kubka)
m_stop = material_stopki()
m_wn = material_szkliwa("wnetrze", kolor_wn)

cialo = toczenie("kubek", PROFIL, 192, mat_segmentu, lambda z: z / H)
for m in (m_druk, m_szkl, m_stop, m_wn):
    cialo.data.materials.append(m)
uch = ucho(
    "ucho",
    [(R - 0.0022, 0, 0.079), (R + 0.043, 0, 0.088), (R + 0.040, 0, 0.018), (R - 0.0022, 0, 0.028)],
    0.0043,
    0.0064,
)
uch.data.materials.append(m_szkl)


def kubek(nazwa, poz, rot_z):
    """Opis obejmuje: kubek w pozycji poz (spod), obrocony o rot_z (st.); ucho w ukladzie lokalnym na +X."""
    b = bpy.data.objects.new(nazwa, cialo.data) if nazwa != "kubek" else cialo
    if nazwa != "kubek":
        mk.dodaj(b)
    u = bpy.data.objects.new(nazwa + "_ucho", uch.data) if nazwa != "kubek" else uch
    if nazwa != "kubek":
        mk.dodaj(u)
    for o in (b, u):
        o.location = poz
        o.rotation_euler = (0, 0, math.radians(rot_z))
    return b


# Opis obejmuje: kubek glowny: bok z nadrukiem (u = 0.75, lokalnie -Y) do kamery, ucho w prawo.
GL = Vector((0.0, 0.0, 0.0))
kubek("kubek", GL, -8)
if a.drugi == "tak":
    kubek("kubek2", (0.105, 0.115, 0.0), 158)

# Otoczenie.
if a.blat == "studio":
    mk.podloze(a, rozmiar=2.4, krzywa=True)
else:
    mk.podloze(a, rozmiar=3.0)
    if a.sciana != "brak":
        if a.sciana.startswith("#"):
            ms = mk.material_prosty("sciana", a.sciana, 0.9)
        else:
            ms = mk.material_pbr("sciana", a.sciana, skala_m=1.2)
        mk.plaszczyzna("sciana", 3.0, 1.6, ms, poz=(0, 0.55, 0.8), rot=(math.radians(90), 0, 0))
mk.swiat(a)
CEL = (0.03, 0.03, 0.045)
mk.oswietlenie_stolowe(a, cel=CEL, skala=0.45, moc=180, azymut=-58, wysokosc=34, kamera_az=0, kamera_el=12)


def pasek(az, el, odl, moc, cel=(0, 0, 0.05)):
    """Opis obejmuje: wysoki, waski softbox widoczny tylko w odbiciach: pionowy refleks na szkliwie."""
    o = mk.swiatlo("pasek", cel, az, el, odl, moc * a.swiatlo, rozmiar=0.3, ksztalt="RECTANGLE")
    o.data.size_y = 1.3
    o.visible_diffuse = False
    o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


PAS = pasek(-38, 8, 0.55, 12)

# Czarna flaga za aparatem (widoczna tylko w odbiciach): szkliwo ciemnego kubka nie odbija jasnej pracowni jak chrom.
mf = mk.material_prosty("flaga", "#0A0A0A", 0.9)
fl = mk.plaszczyzna("flaga", 2.4, 1.4, mf, poz=(0, -1.1, 0.5), rot=(math.radians(90), 0, 0))
fl.visible_camera = False
fl.visible_diffuse = False
fl.visible_shadow = False


def ustaw_pasek(az, el, odl, cel):
    kier = Vector(
        (
            math.sin(math.radians(az)) * math.cos(math.radians(el)),
            -math.cos(math.radians(az)) * math.cos(math.radians(el)),
            math.sin(math.radians(el)),
        )
    )
    PAS.location = Vector(cel) + kier * odl
    PAS.rotation_euler = (-kier).to_track_quat("-Z", "Y").to_euler()
    # Opis obejmuje: dluzszy bok paska pionowo.
    PAS.rotation_euler.rotate_axis("Z", math.radians(0))


def calosc():
    ustaw_pasek(-40, 6, 0.3, (0, 0, 0.05))
    return mk.kamera_orbita(
        CEL, 0.5, 4, 11, ogniskowa=70, przyslona=a.przyslona, fokus=(0.0, -R, 0.05), przesuniecie=(0, 0.02)
    )


def detal():
    # Opis obejmuje: nadruk z przodu (lokalnie -Y po obrocie -8 st.); refleks paska tuz obok znaku.
    cel = (GL.x + 0.006, GL.y - R, 0.064)
    ustaw_pasek(-30, 6, 0.3, (0, 0, 0.05))
    return mk.kamera_orbita(
        cel,
        0.33,
        16,
        21,
        ogniskowa=100,
        przyslona=max(a.przyslona * 1.4, 2.8) if a.przyslona else 0,
        fokus=(GL.x, GL.y - R, 0.047),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
