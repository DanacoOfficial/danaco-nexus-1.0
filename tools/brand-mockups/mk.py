# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/mk.py
# Responsibility:   Implements mk.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Wspolna biblioteka scen mockupow (Blender 5.2, Cycles CPU).

Kazda scena (plik scene.py w katalogu sceny) importuje ten modul, buduje geometrie i wola mk.renderuj().
Wspolne opcje wiersza polecen dodaje mk.parser(); scena dopisuje wlasne.
"""

import argparse
import glob
import math
import os
import subprocess
import sys
import tempfile
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

KORZEN = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z3D = os.path.join(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", ""), "zasoby/3d")
AMBIENTCG = Z3D + "/ambientcg"
PH_TEKSTURY = Z3D + "/polyhaven/tekstury"
PH_MODELE = Z3D + "/polyhaven/modele"
HDRI_KATALOGI = [
    os.path.join(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", ""), "zasoby/media/blender", n)
    for n in ("polyhaven-hdri", "polyhaven-hdri-pelne")
]
KROJE = os.path.join(KORZEN, "wspolne", "kroje")
TMP = tempfile.mkdtemp(prefix="mockup-", dir=os.environ.get("TMPDIR") or None)

# Opis obejmuje: kolor bazowy (liniowy) i szorstkosc folii.
FOLIE = {
    "zloto": ((0.95, 0.68, 0.30), 0.2),
    "srebro": ((0.93, 0.93, 0.94), 0.2),
    "miedz": ((0.93, 0.50, 0.33), 0.18),
    "rozowe-zloto": ((0.96, 0.62, 0.52), 0.16),
    "grafit": ((0.20, 0.21, 0.23), 0.22),
    "holo": ((0.92, 0.92, 0.94), 0.10),
}

# Blaty i sciany: nazwa: (zrodlo, katalog, skala_m) ; skala_m = bok kafla tekstury w metrach.
POWIERZCHNIE = {
    "beton": ("ph", "brushed_concrete", 1.2),
    "beton-ciemny": ("ph", "concrete_floor_02", 1.5),
    "tynk": ("ph", "white_plaster_02", 1.5),
    "tynk-szary": ("ph", "grey_plaster_02", 2.0),
    "dab": ("ph", "white_oak_veneer", 0.8),
    "dab-jasny": ("ph", "washed_grey_oak_veneer", 0.8),
    "orzech": ("ph", "walnut_veneer", 0.8),
    "ciemne-drewno": ("ph", "black_oak_veneer", 0.8),
    "len": ("acg", "Fabric045", 0.35),
    "terrazzo": ("acg", "Terrazzo009", 0.6),
    "kraft": ("acg", "Paper004", 0.4),
    "skora": ("ph", "fabric_leather_02", 0.6),
    "marmur": ("acg", "Marble019", 1.0),
}


# Poniższa sekcja obejmuje: argumenty.
def parser(opis, **dom):
    """Parser z opcjami wspolnymi; dom nadpisuje wartosci domyslne sceny."""
    d = dict(
        szer=1600,
        wys=1067,
        probki=160,
        ujecie="calosc",
        hdri="studio_small_08",
        hdri_moc=0.6,
        hdri_obrot=0.0,
        swiatlo=1.0,
        kat_swiatla=0.0,
        przyslona=4.0,
        blat="beton",
        kolor_tla="#E9E6E1",
        wykonczenie="mat",
        kolor_folii="zloto",
        cien="brak",
        look="AgX - Medium High Contrast",
        ekspozycja=0.0,
        kolor="#15131A",
    )
    d.update(dom)
    p = argparse.ArgumentParser(
        prog="mockup " + os.path.basename(os.path.dirname(sys.argv[sys.argv.index("--python") + 1]))
        if "--python" in sys.argv
        else "mockup",
        description=opis,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    g = p.add_argument_group("grafika i wykonczenie (wspolne)")
    g.add_argument(
        "--logo",
        help="znak klienta (PNG z przezroczystoscia albo SVG); sklada grafike, gdy nie podano pelnej grafiki nosnika",
    )
    g.add_argument(
        "--kolor", default=d["kolor"], help="kolor nosnika (#RRGGBB) przy grafice skladanej z --logo"
    )
    g.add_argument(
        "--wykonczenie",
        default=d["wykonczenie"],
        choices=["mat", "satyna", "polysk", "softtouch"],
        help="powierzchnia druku",
    )
    g.add_argument("--folia", help="maska folii (biel = folia) albo 'auto' = pod znakiem z --logo")
    g.add_argument(
        "--kolor-folii",
        default=d["kolor_folii"],
        help="zloto, srebro, miedz, rozowe-zloto, grafit, holo albo #RRGGBB",
    )
    g.add_argument("--tloczenie", help="maska tloczenia (biel = wypuklenie) albo 'auto' = pod znakiem")
    g.add_argument("--tloczenie-typ", default="wypukle", choices=["wypukle", "wklesle"])
    g.add_argument("--lakier", help="maska lakieru wybiorczego UV (biel = lakier) albo 'auto'")
    s = p.add_argument_group("scena i render (wspolne)")
    s.add_argument(
        "--blat",
        default=d["blat"],
        help="podloze: " + ", ".join(POWIERZCHNIE) + ", studio albo katalog ambientCG/Poly Haven",
    )
    s.add_argument("--kolor-tla", default=d["kolor_tla"], help="kolor tla studyjnego (przy --blat studio)")
    s.add_argument("--hdri", default=d["hdri"], help="nazwa HDRI Poly Haven (bez _2k.hdr) albo sciezka .hdr")
    s.add_argument("--hdri-moc", type=float, default=d["hdri_moc"])
    s.add_argument("--hdri-obrot", type=float, default=d["hdri_obrot"], help="obrot otoczenia w stopniach")
    s.add_argument("--swiatlo", type=float, default=d["swiatlo"], help="mnoznik mocy swiatla kluczowego")
    s.add_argument(
        "--kat-swiatla",
        type=float,
        default=d["kat_swiatla"],
        help="obrot swiatla kluczowego wokol sceny (stopnie)",
    )
    s.add_argument(
        "--cien",
        default=d["cien"],
        choices=["brak", "okno", "liscie"],
        help="cien padajacy przez okno albo liscie",
    )
    s.add_argument(
        "--przyslona",
        type=float,
        default=d["przyslona"],
        help="f-stop obiektywu (mniej = plytsza glebia ostrosci; 0 = bez)",
    )
    s.add_argument(
        "--ujecie",
        default=d["ujecie"],
        help="calosc, detal albo oba (przy 'oba' pliki <wyjscie>-calosc.png i -detal.png)",
    )
    s.add_argument("--szer", type=int, default=d["szer"])
    s.add_argument("--wys", type=int, default=d["wys"])
    s.add_argument("--probki", type=int, default=d["probki"])
    s.add_argument("--ekspozycja", type=float, default=d["ekspozycja"])
    s.add_argument("--look", default=d["look"], help="wyglad AgX, np. 'AgX - Punchy', 'AgX - Base Contrast'")
    s.add_argument("--podglad", action="store_true", help="szybki podglad: polowa rozdzielczosci, 32 probki")
    s.add_argument("--zapisz-blend", help="zapisz scene do pliku .blend (do recznej obrobki)")
    s.add_argument("-o", "--wyjscie", required=True, help="plik PNG wyniku")
    return p


def argumenty(p):
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "-h" in argv or "--help" in argv:
        print("<<<POMOC")
        p.print_help()
        print("POMOC>>>", flush=True)
        sys.exit(0)
    a = p.parse_args(argv)
    if a.podglad:
        a.szer //= 2
        a.wys //= 2
        a.probki = min(a.probki, 32)
    return a


# Poniższa sekcja obejmuje: kolory, obrazy.
def hex_lin(h, alfa=1.0):
    """#RRGGBB (sRGB): krotka liniowa RGBA."""
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*c, alfa)


def hex_srgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def jasnosc(h):
    c = hex_srgb(h)
    return float(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])


def obraz(sciezka, kolor=True):
    img = bpy.data.images.load(os.path.abspath(sciezka), check_existing=True)
    if not kolor:
        img.colorspace_settings.name = "Non-Color"
    return img


def svg_do_png(sciezka, szer=2048):
    wyj = os.path.join(TMP, os.path.basename(sciezka) + ".png")
    for pol in (
        [
            os.path.join(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", ""), "bin/resvg"),
            "-w",
            str(szer),
            sciezka,
            wyj,
        ],
        ["rsvg-convert", "-w", str(szer), "-o", wyj, sciezka],
    ):
        try:
            subprocess.run(pol, check=True, capture_output=True)
            return wyj
        except Exception:
            continue
    raise SystemExit("Nie umiem zamienic SVG na PNG: " + sciezka)


def piksele(sciezka):
    """Opis obejmuje: plik obrazu: tablica float32 (h, w, 4) w sRGB, wiersz 0 = dol (jak w Blenderze)."""
    if sciezka.lower().endswith(".svg"):
        sciezka = svg_do_png(sciezka)
    img = bpy.data.images.load(os.path.abspath(sciezka))
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)


def zapisz_png(tab, nazwa, niekolor=False):
    h, w = tab.shape[:2]
    if tab.ndim == 2:
        tab = np.dstack([tab, tab, tab, np.ones_like(tab)])
    img = bpy.data.images.new(nazwa, w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(tab, dtype=np.float32).ravel())
    img.filepath_raw = os.path.join(TMP, nazwa + ".png")
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return os.path.join(TMP, nazwa + ".png")


def skaluj(tab, w, h):
    """Opis obejmuje: skalowanie dwuliniowe (numpy)."""
    H, W = tab.shape[:2]
    ys = np.clip((np.arange(h) + 0.5) * H / h - 0.5, 0, H - 1)
    xs = np.clip((np.arange(w) + 0.5) * W / w - 0.5, 0, W - 1)
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    y1 = np.minimum(y0 + 1, H - 1)
    x1 = np.minimum(x0 + 1, W - 1)
    fy = (ys - y0)[:, None, None]
    fx = (xs - x0)[None, :, None]
    t = tab if tab.ndim == 3 else tab[..., None]
    wyn = (
        t[y0][:, x0] * (1 - fy) * (1 - fx)
        + t[y0][:, x1] * (1 - fy) * fx
        + t[y1][:, x0] * fy * (1 - fx)
        + t[y1][:, x1] * fy * fx
    )
    return wyn if tab.ndim == 3 else wyn[..., 0]


def rozmyj(m, r):
    """Opis obejmuje: rozmycie maski (3 x box blur ~ gauss), r w pikselach."""
    r = max(1, int(r))
    for _ in range(3):
        for os_ in (0, 1):
            c = np.cumsum(
                np.pad(m, [(r + 1, r) if i == os_ else (0, 0) for i in range(2)], mode="edge"), axis=os_
            )
            m = (
                (c[2 * r + 1 :] - c[: -2 * r - 1]) if os_ == 0 else (c[:, 2 * r + 1 :] - c[:, : -2 * r - 1])
            ) / (2 * r + 1)
    return m


def sklad(szer_px, wys_px, kolor, logo=None, x=0.5, y=0.5, rozmiar=0.4, tlo=None, wyrownanie="srodek"):
    """Opis obejmuje: sklada grafike nosnika: tlo (kolor albo obraz) + znak.
    x, y - srodek znaku (0..1, y od gory); rozmiar - szerokosc znaku jako czesc szerokosci (albo wys. gdy znak wysoki).
    Zwraca (sciezka_grafiki, maska_znaku_tablica)."""
    if tlo is not None:
        can = skaluj(piksele(tlo), szer_px, wys_px)[..., :3].copy()
    else:
        can = np.ones((wys_px, szer_px, 3), np.float32) * hex_srgb(kolor)
    maska = np.zeros((wys_px, szer_px), np.float32)
    if logo:
        L = piksele(logo)
        lh, lw = L.shape[:2]
        w = szer_px * rozmiar
        h = w * lh / lw
        if h > wys_px * rozmiar * 1.1 and lw < lh * 1.2:
            h = wys_px * rozmiar
            w = h * lw / lh
        w, h = max(1, int(w)), max(1, int(h))
        L = skaluj(L, w, h)
        cx = int(x * szer_px - w / 2)
        cy = int((1 - y) * wys_px - h / 2)  # Opis obejmuje: wiersz 0 = dol.
        x0, y0 = max(cx, 0), max(cy, 0)
        x1, y1 = min(cx + w, szer_px), min(cy + h, wys_px)
        fr = L[y0 - cy : y1 - cy, x0 - cx : x1 - cx]
        al = fr[..., 3:4]
        can[y0:y1, x0:x1] = can[y0:y1, x0:x1] * (1 - al) + fr[..., :3] * al
        maska[y0:y1, x0:x1] = al[..., 0]
    wyn = np.dstack([can, np.ones((wys_px, szer_px), np.float32)])
    nazwa = f"sklad_{len(os.listdir(TMP))}"
    return zapisz_png(wyn, nazwa), maska


def maska_z_pliku(sciezka, w=None, h=None):
    t = piksele(sciezka)
    m = t[..., :3].mean(axis=2) * t[..., 3]
    if w and h and (t.shape[1] != w or t.shape[0] != h):
        m = skaluj(m, w, h)
    return m


def maska(arg, auto):
    """Zwraca tablicę dla argumentu opcji maski ('auto' / sciezka / None) albo None."""
    if not arg:
        return None
    if arg == "auto":
        if auto is None or auto.max() <= 0:
            raise SystemExit("Maska 'auto' wymaga --logo (znak skladany na nosnik).")
        return auto
    return maska_z_pliku(arg)


# Poniższa sekcja obejmuje: scena i render.
def nowa_scena(a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = a.probki
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.012
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    try:
        c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
        c.denoising_prefilter = "ACCURATE"
    except Exception:
        pass
    c.max_bounces = 10
    c.glossy_bounces = 6
    c.transmission_bounces = 10
    c.transparent_max_bounces = 16
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 0.5
    s.render.resolution_x = a.szer
    s.render.resolution_y = a.wys
    s.render.resolution_percentage = 100
    s.render.film_transparent = False
    s.view_settings.view_transform = "AgX"
    try:
        s.view_settings.look = a.look
    except Exception:
        pass
    s.view_settings.exposure = a.ekspozycja
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGB"
    s.render.image_settings.color_depth = "8"
    s.render.use_persistent_data = True
    s.unit_settings.system = "METRIC"
    return s


def znajdz_hdri(nazwa):
    if os.path.isfile(nazwa):
        return nazwa
    for k in HDRI_KATALOGI:
        t = glob.glob(os.path.join(k, "**", nazwa + "*.hdr"), recursive=True) + glob.glob(
            os.path.join(k, "**", nazwa + "*.exr"), recursive=True
        )
        if t:
            return sorted(t)[0]
    raise SystemExit("Brak HDRI: {} (katalogi: {})".format(nazwa, ", ".join(HDRI_KATALOGI)))


def swiat(a, tlo_kamery=None, rozmycie_tla=0.0):
    """Otoczenie HDRI. tlo_kamery (#hex) - kolor widziany wprost przez kamere (HDRI zostaje w odbiciach)."""
    w = bpy.data.worlds.new("swiat")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, item = w.node_tree.nodes, w.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputWorld")
    env = n.new("ShaderNodeTexEnvironment")
    env.image = obraz(znajdz_hdri(a.hdri))
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(a.hdri_obrot))
    item.new(tc.outputs["Generated"], mp.inputs["Vector"])
    item.new(mp.outputs["Vector"], env.inputs["Vector"])
    bg = n.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = a.hdri_moc
    item.new(env.outputs["Color"], bg.inputs["Color"])
    wynik = bg.outputs["Background"]
    if tlo_kamery:
        lp = n.new("ShaderNodeLightPath")
        bg2 = n.new("ShaderNodeBackground")
        bg2.inputs["Color"].default_value = hex_lin(tlo_kamery)
        bg2.inputs["Strength"].default_value = 1.0
        mx = n.new("ShaderNodeMixShader")
        item.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"])
        item.new(bg.outputs["Background"], mx.inputs[1])
        item.new(bg2.outputs["Background"], mx.inputs[2])
        wynik = mx.outputs["Shader"]
    item.new(wynik, out.inputs["Surface"])
    return w


def swiatlo(
    nazwa,
    cel,
    azymut,
    wysokosc,
    odl,
    moc,
    rozmiar=1.0,
    typ="AREA",
    kolor=(1, 1, 1),
    ksztalt="DISK",
    kat_slonca=2.0,
):
    """Opis obejmuje: swiatlo skierowane na cel; azymut (st.) liczony od osi -Y (od kamery) zgodnie z ruchem wskazowek, wysokosc - kat nad horyzontem."""
    az, el = math.radians(azymut), math.radians(wysokosc)
    kier = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    d = bpy.data.lights.new(nazwa, typ)
    d.energy = moc
    d.color = kolor
    if typ == "AREA":
        d.size = rozmiar
        d.shape = ksztalt
    elif typ == "SUN":
        d.angle = math.radians(kat_slonca)
    elif typ in ("POINT", "SPOT"):
        d.shadow_soft_size = rozmiar
    o = bpy.data.objects.new(nazwa, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = Vector(cel) + kier * odl
    o.rotation_euler = (-kier).to_track_quat("-Z", "Y").to_euler()
    return o


def kamera(poz, cel, ogniskowa=50, przyslona=4.0, fokus=None, nazwa="kamera", przesuniecie=(0, 0)):
    cd = bpy.data.cameras.new(nazwa)
    cd.lens = ogniskowa
    cd.sensor_width = 36
    cd.clip_start = 0.005
    cd.clip_end = 500
    cd.shift_x, cd.shift_y = przesuniecie
    o = bpy.data.objects.new(nazwa, cd)
    bpy.context.scene.collection.objects.link(o)
    o.location = Vector(poz)
    o.rotation_euler = (Vector(cel) - Vector(poz)).to_track_quat("-Z", "Y").to_euler()
    if przyslona and przyslona > 0:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = przyslona
        cd.dof.focus_distance = (Vector(fokus or cel) - Vector(poz)).length
        cd.dof.aperture_blades = 7
        cd.dof.aperture_rotation = math.radians(10)
    return o


def kamera_orbita(cel, odl, azymut, wysokosc, **kw):
    az, el = math.radians(azymut), math.radians(wysokosc)
    poz = (
        Vector(cel) + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * odl
    )
    return kamera(poz, cel, **kw)


def renderuj(a, ujecia):
    """Opisuje ujęcia: {'calosc': funkcja_ustawiajaca_kamere, 'detal': ...}. Zapisuje PNG i drukuje czasy."""
    s = bpy.context.scene
    if a.zapisz_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.zapisz_blend), compress=True)
    wybor = list(ujecia) if a.ujecie == "oba" or a.ujecie == "wszystkie" else [a.ujecie]
    for u in wybor:
        if u not in ujecia:
            raise SystemExit("Nieznane ujecie: {} (sa: {}, oba)".format(u, ", ".join(ujecia)))
    baza, ext = os.path.splitext(os.path.abspath(a.wyjscie))
    ext = ext or ".png"
    for u in wybor:
        cam = ujecia[u]()
        s.camera = cam
        wyj = a.wyjscie if len(wybor) == 1 else f"{baza}-{u}{ext}"
        s.render.filepath = os.path.abspath(wyj)
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(
            f"MOCKUP ZAPISANO {wyj}  ujecie={u}  {a.szer}x{a.wys}  probki={a.probki}  czas={time.time() - t0:.1f} s",
            flush=True,
        )


# Poniższa sekcja obejmuje: materialy.
def _uzyj(m):
    m.use_nodes = True
    n, item = m.node_tree.nodes, m.node_tree.links
    return n, item, n["Principled BSDF"], n["Material Output"]


def mix_rgb(n, item, fac, a_, b_):
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    for wej, v in ((0, fac), (6, a_), (7, b_)):
        (item.new(v, mx.inputs[wej]) if hasattr(v, "node") else setattr(mx.inputs[wej], "default_value", v))
    return mx.outputs[2]


def tex_obraz(n, item, img, wektor=None, interp="Cubic", rozszerz="EXTEND"):
    t = n.new("ShaderNodeTexImage")
    t.image = img
    t.interpolation = interp
    t.extension = rozszerz
    if wektor is not None:
        item.new(wektor, t.inputs["Vector"])
    return t


def material_prosty(nazwa, kolor, szorstkosc=0.5, metal=0.0, **wej):
    m = bpy.data.materials.new(nazwa)
    n, item, p, _ = _uzyj(m)
    p.inputs["Base Color"].default_value = hex_lin(kolor) if isinstance(kolor, str) else (*kolor[:3], 1)
    p.inputs["Roughness"].default_value = szorstkosc
    p.inputs["Metallic"].default_value = metal
    for k, v in wej.items():
        p.inputs[k.replace("_", " ")].default_value = v
    return m


def _pliki_pbr(zrodlo, katalog):
    if zrodlo == "acg":
        d = os.path.join(AMBIENTCG, katalog)

        def f(*k):
            return next(
                (os.path.join(d, x) for x in sorted(os.listdir(d)) for kk in k if x.endswith(kk)), None
            )

        return d, dict(
            kolor=f("_Color.jpg", "_Color.png"),
            szorstkosc=f("_Roughness.jpg", "_Roughness.png"),
            normalna=f("_NormalGL.jpg", "_NormalGL.png"),
            metal=f("_Metalness.jpg"),
            ao=f("_AmbientOcclusion.jpg"),
        )
    d = os.path.join(PH_TEKSTURY, katalog)

    def f(k):
        return next((os.path.join(d, x) for x in sorted(os.listdir(d)) if k in x), None)

    return d, dict(
        kolor=f("_diff_"), szorstkosc=f("_rough_"), normalna=f("_nor_gl_"), metal=f("_metal_"), ao=f("_ao_")
    )


def material_pbr(
    nazwa,
    powierzchnia,
    skala_m=None,
    ton=None,
    nasycenie=1.0,
    jasnosc_=1.0,
    sila_normalnej=0.8,
    szorstkosc_min=0.0,
    wspolrzedne="Object",
):
    """Opis obejmuje: material PBR z biblioteki (nazwa z POWIERZCHNIE albo katalog ambientCG / Poly Haven)."""
    if powierzchnia in POWIERZCHNIE:
        zr, kat, sk = POWIERZCHNIE[powierzchnia]
    elif os.path.isdir(os.path.join(AMBIENTCG, powierzchnia)):
        zr, kat, sk = "acg", powierzchnia, 1.0
    elif os.path.isdir(os.path.join(PH_TEKSTURY, powierzchnia)):
        zr, kat, sk = "ph", powierzchnia, 1.0
    else:
        raise SystemExit(f"Nieznana powierzchnia: {powierzchnia}")
    skala_m = skala_m or sk
    _, P = _pliki_pbr(zr, kat)
    m = bpy.data.materials.new(nazwa)
    n, item, p, _ = _uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / skala_m,) * 3
    item.new(tc.outputs[wspolrzedne], mp.inputs["Vector"])
    v = mp.outputs["Vector"]
    if P["kolor"]:
        t = tex_obraz(n, item, obraz(P["kolor"]), v, "Linear", "REPEAT")
        c = t.outputs["Color"]
        if nasycenie != 1.0 or jasnosc_ != 1.0:
            hs = n.new("ShaderNodeHueSaturation")
            hs.inputs["Saturation"].default_value = nasycenie
            hs.inputs["Value"].default_value = jasnosc_
            item.new(c, hs.inputs["Color"])
            c = hs.outputs["Color"]
        if ton:
            c = mix_rgb_blend(n, item, "MULTIPLY", 1.0, c, hex_lin(ton))
        item.new(c, p.inputs["Base Color"])
    if P["szorstkosc"]:
        t = tex_obraz(n, item, obraz(P["szorstkosc"], False), v, "Linear", "REPEAT")
        r = t.outputs["Color"]
        if szorstkosc_min:
            mr = n.new("ShaderNodeMapRange")
            mr.inputs["To Min"].default_value = szorstkosc_min
            item.new(r, mr.inputs["Value"])
            r = mr.outputs["Result"]
        item.new(r, p.inputs["Roughness"])
    if P["metal"]:
        t = tex_obraz(n, item, obraz(P["metal"], False), v, "Linear", "REPEAT")
        item.new(t.outputs["Color"], p.inputs["Metallic"])
    if P["normalna"]:
        t = tex_obraz(n, item, obraz(P["normalna"], False), v, "Linear", "REPEAT")
        nm = n.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = sila_normalnej
        item.new(t.outputs["Color"], nm.inputs["Color"])
        item.new(nm.outputs["Normal"], p.inputs["Normal"])
    return m


def mix_rgb_blend(n, item, tryb, fac, a_, b_):
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = tryb
    mx.inputs[0].default_value = fac
    for wej, v in ((6, a_), (7, b_)):
        (item.new(v, mx.inputs[wej]) if hasattr(v, "node") else setattr(mx.inputs[wej], "default_value", v))
    return mx.outputs[2]


PODLOZA = {  # Szorstkosc bazowa, sila faktury, skala faktury (1/m), specular.
    "papier": (0.62, 0.35, 900, 0.35),
    "papier-offset": (0.78, 0.45, 800, 0.25),
    "karton": (0.6, 0.35, 700, 0.35),
    "kraft": (0.85, 0.8, 500, 0.2),
    "bawelniany": (0.82, 0.9, 350, 0.2),
    "plastik": (0.35, 0.05, 900, 0.5),
    "ceramika": (0.08, 0.0, 1, 0.5),
    "tkanina": (0.9, 0.0, 1, 0.1),
    "metal": (0.3, 0.0, 1, 0.5),
    "szklo": (0.05, 0.0, 1, 0.5),
}
WYKONCZENIA = {  # D_szorstkosc (mnoznik), coat, coat_roughness, sheen.
    "mat": (1.0, 0.0, 0.0, 0.0),
    "satyna": (0.75, 0.35, 0.18, 0.0),
    "polysk": (0.5, 1.0, 0.03, 0.0),
    "softtouch": (1.15, 0.0, 0.0, 0.12),
}


def material_druku(
    nazwa,
    grafika=None,
    kolor="#FFFFFF",
    podloze="papier",
    wykonczenie="mat",
    folia=None,
    kolor_folii="zloto",
    tloczenie=None,
    tloczenie_typ="wypukle",
    lakier=None,
    glebokosc_mm=0.22,
    wielkosc_px=None,
    uv="UV",
    kolor_krawedzi=None,
    normalna=None,
):
    """Opis obejmuje: material zadrukowanej powierzchni. grafika - sciezka obrazu (UV 0..1); maski - tablice numpy
    (folia, tloczenie, lakier) w rozdzielczosci grafiki (wiersz 0 = dol)."""
    m = bpy.data.materials.new(nazwa)
    n, item, p, out = _uzyj(m)
    sz, fsila, fskala, spec = PODLOZA.get(podloze, PODLOZA["papier"])
    dsz, coat, coat_r, sheen = WYKONCZENIA[wykonczenie]
    tc = n.new("ShaderNodeTexCoord")
    uvw = tc.outputs[uv]
    if grafika:
        t = tex_obraz(n, item, obraz(grafika), uvw)
        t.interpolation = "Cubic"
        kol = t.outputs["Color"]
    else:
        kol = None
        p.inputs["Base Color"].default_value = hex_lin(kolor)
    # Faktura podloza: drobny szum w szorstkosci i wysokosci (wlokna papieru / kraft).
    obj = tc.outputs["Object"]
    wys = None
    if fsila > 0:
        nz = n.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = fskala
        nz.inputs["Detail"].default_value = 8
        nz.inputs["Roughness"].default_value = 0.7
        item.new(obj, nz.inputs["Vector"])
        wys = nz.outputs["Fac"]
        if podloze in ("kraft", "bawelniany") and kol is not None:
            kol = mix_rgb_blend(
                n, item, "OVERLAY", 0.25 if podloze == "kraft" else 0.1, kol, nz.outputs["Color"]
            )
    if kol is not None:
        item.new(kol, p.inputs["Base Color"])
    rr = n.new("ShaderNodeMath")
    rr.operation = "MULTIPLY"
    rr.inputs[1].default_value = min(1.0, sz * dsz)
    rr.inputs[0].default_value = 1.0
    if wys is not None:
        mr = n.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = 0.85
        mr.inputs["To Max"].default_value = 1.1
        item.new(wys, mr.inputs["Value"])
        item.new(mr.outputs["Result"], rr.inputs[0])
    item.new(rr.outputs[0], p.inputs["Roughness"])
    p.inputs["Specular IOR Level"].default_value = spec * (0.6 if wykonczenie == "softtouch" else 1.0)
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = coat_r
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Sheen Roughness"].default_value = 0.4
    if podloze in ("papier", "papier-offset", "bawelniany", "karton"):
        p.inputs[
            "Subsurface Weight"
        ].default_value = 0.0  # Papier: bez SSS (szum przy CPU), swiatlo przez grubosc daje korpus.

    # Opis obejmuje: maski: obrazy.
    def obraz_maski(tab, nazwa_):
        return obraz(zapisz_png(np.clip(tab, 0, 1), nazwa_), False)

    # Opis obejmuje: wysokosc: tloczenie (rozmyte) + lakier (lekko) + faktura.
    h_node = None
    skala_px = (
        max(tloczenie.shape) if tloczenie is not None else (max(lakier.shape) if lakier is not None else 1000)
    )
    if tloczenie is not None:
        tl = rozmyj(np.clip(tloczenie, 0, 1).astype(np.float32), max(2, skala_px / 450))
        if tloczenie_typ == "wklesle":
            tl = -tl
        ti = tex_obraz(n, item, obraz_maski(tl * 0.5 + 0.5, nazwa + "_tloczenie"), uvw)
        h_node = ti.outputs["Color"]
    hsum = None
    nmapa = None
    if normalna:
        # Gotowa mapa normalnych tloczenia (na przykład z deepbump); poza maska folii plaska.
        nt = tex_obraz(n, item, obraz(normalna, False), uvw)
        src = nt.outputs["Color"]
        if folia is not None:
            fm = tex_obraz(n, item, obraz_maski(folia, nazwa + "_folia_n"), uvw)
            src = mix_rgb(n, item, fm.outputs["Color"], (0.5, 0.5, 1.0, 1.0), src)
        nm = n.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 1.2
        item.new(src, nm.inputs["Color"])
        nmapa = nm.outputs["Normal"]
        item.new(nmapa, p.inputs["Normal"])
    if h_node is not None or wys is not None:
        add = n.new("ShaderNodeMath")
        add.operation = "MULTIPLY_ADD"
        # Wysokosc = tloczenie*1 + faktura*0.0015.
        add.inputs[1].default_value = 0.004 * fsila
        if wys is not None:
            item.new(wys, add.inputs[0])
        else:
            add.inputs[0].default_value = 0
        if h_node is not None:
            item.new(h_node, add.inputs[2])
        else:
            add.inputs[2].default_value = 0.5
        hsum = add.outputs[0]
        bump = n.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 1.0
        bump.inputs["Distance"].default_value = glebokosc_mm / 1000.0 * 2
        item.new(hsum, bump.inputs["Height"])
        item.new(bump.outputs["Normal"], p.inputs["Normal"])
        if nmapa is not None:
            item.new(nmapa, bump.inputs["Normal"])
        normal = bump.outputs["Normal"]
    else:
        normal = nmapa
    if lakier is not None:
        li = tex_obraz(n, item, obraz_maski(lakier, nazwa + "_lakier"), uvw)
        mx = n.new("ShaderNodeMath")
        mx.operation = "MAXIMUM"
        mx.inputs[1].default_value = coat
        item.new(li.outputs["Color"], mx.inputs[0])
        item.new(mx.outputs[0], p.inputs["Coat Weight"])
        p.inputs["Coat Roughness"].default_value = 0.03
        # Lakier jest lekko wypukly.
        if normal is None:
            bump = n.new("ShaderNodeBump")
            bump.inputs["Distance"].default_value = 0.00006
            item.new(li.outputs["Color"], bump.inputs["Height"])
            item.new(bump.outputs["Normal"], p.inputs["Normal"])
        cb = n.new("ShaderNodeBump")
        cb.inputs["Distance"].default_value = 0.00006
        item.new(li.outputs["Color"], cb.inputs["Height"])
        item.new(cb.outputs["Normal"], p.inputs["Coat Normal"])
    shader = p.outputs["BSDF"]
    if folia is not None:
        fi = tex_obraz(n, item, obraz_maski(folia, nazwa + "_folia"), uvw)
        met = n.new("ShaderNodeBsdfPrincipled")
        k = kolor_folii
        if k in FOLIE:
            rgb, rough = FOLIE[k]
        else:
            rgb, rough = hex_lin(k)[:3], 0.16
        met.inputs["Base Color"].default_value = (*rgb, 1)
        met.inputs["Metallic"].default_value = 1.0
        # Opis obejmuje: mikro-nierownosci folii: szum w szorstkosci.
        fn = n.new("ShaderNodeTexNoise")
        fn.inputs["Scale"].default_value = 2500
        fn.inputs["Detail"].default_value = 4
        item.new(obj, fn.inputs["Vector"])
        fr = n.new("ShaderNodeMapRange")
        fr.inputs["To Min"].default_value = rough * 0.6
        fr.inputs["To Max"].default_value = rough * 1.4
        item.new(fn.outputs["Fac"], fr.inputs["Value"])
        item.new(fr.outputs["Result"], met.inputs["Roughness"])
        if k == "holo":
            tn = n.new("ShaderNodeTexNoise")
            tn.inputs["Scale"].default_value = 30
            item.new(obj, tn.inputs["Vector"])
            tr = n.new("ShaderNodeMapRange")
            tr.inputs["To Min"].default_value = 250
            tr.inputs["To Max"].default_value = 900
            item.new(tn.outputs["Fac"], tr.inputs["Value"])
            item.new(tr.outputs["Result"], met.inputs["Thin Film Thickness"])
            met.inputs["Thin Film IOR"].default_value = 1.5
        if normal is not None:
            item.new(normal, met.inputs["Normal"])
        mix = n.new("ShaderNodeMixShader")
        item.new(fi.outputs["Color"], mix.inputs["Fac"])
        item.new(p.outputs["BSDF"], mix.inputs[1])
        item.new(met.outputs["BSDF"], mix.inputs[2])
        shader = mix.outputs["Shader"]
    item.new(shader, out.inputs["Surface"])
    return m


def material_szkla(nazwa, kolor=(1, 1, 1), szorstkosc=0.0, ior=1.5, gestosc=0.0):
    m = bpy.data.materials.new(nazwa)
    n, item, p, out = _uzyj(m)
    p.inputs["Base Color"].default_value = (*kolor[:3], 1)
    p.inputs["Transmission Weight"].default_value = 1.0
    p.inputs["Roughness"].default_value = szorstkosc
    p.inputs["IOR"].default_value = ior
    if gestosc > 0:
        v = n.new("ShaderNodeVolumeAbsorption")
        v.inputs["Color"].default_value = (*kolor[:3], 1)
        v.inputs["Density"].default_value = gestosc
        item.new(v.outputs[0], out.inputs["Volume"])
    return m


def material_emisji(nazwa, obraz_=None, kolor=(1, 1, 1), moc=1.0, polysk=True, uv="UV"):
    """Opis obejmuje: ekran / podswietlenie: emisja z obrazu + szyba (odbicia)."""
    m = bpy.data.materials.new(nazwa)
    n, item, p, out = _uzyj(m)
    p.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
    p.inputs["Roughness"].default_value = 0.04 if polysk else 0.4
    p.inputs["Specular IOR Level"].default_value = 0.5
    if obraz_:
        tc = n.new("ShaderNodeTexCoord")
        t = tex_obraz(n, item, obraz(obraz_), tc.outputs[uv])
        item.new(t.outputs["Color"], p.inputs["Emission Color"])
    else:
        p.inputs["Emission Color"].default_value = (*kolor[:3], 1)
    p.inputs["Emission Strength"].default_value = moc
    return m


# Poniższa sekcja obejmuje: geometria.
def dodaj(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def siatka(nazwa, wierzcholki, sciany, uv=None, material=None, gladko=False):
    me = bpy.data.meshes.new(nazwa)
    me.from_pydata(wierzcholki, [], sciany)
    me.update()
    if uv is not None:
        warstwa = me.uv_layers.new(name="UV")
        for poly in me.polygons:
            for li, vi in zip(poly.loop_indices, poly.vertices, strict=False):
                warstwa.data[li].uv = uv[vi] if not isinstance(uv, dict) else uv[(poly.index, vi)]
    if gladko:
        me.shade_smooth()
    ob = dodaj(bpy.data.objects.new(nazwa, me))
    if material:
        ob.data.materials.append(material)
    return ob


def plaszczyzna(nazwa, szer, wys, material=None, poz=(0, 0, 0), rot=(0, 0, 0), podzial=0):
    """Plaszczyzna XY o srodku w poz, UV 0..1 (u wzdluz X, v wzdluz Y)."""
    nx, ny = podzial + 2, podzial + 2
    V, UV, F = [], [], []
    for j in range(ny):
        for i in range(nx):
            u, v = i / (nx - 1), j / (ny - 1)
            V.append(((u - 0.5) * szer, (v - 0.5) * wys, 0))
            UV.append((u, v))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a_ = j * nx + i
            F.append((a_, a_ + 1, a_ + nx + 1, a_ + nx))
    ob = siatka(nazwa, V, F, UV, material)
    ob.location = poz
    ob.rotation_euler = rot
    return ob


def arkusz(
    nazwa, szer, wys, grubosc, mat_gora, mat_dol=None, mat_krawedz=None, poz=(0, 0, 0), rot_z=0.0, faza=0.0
):
    """Opis obejmuje: arkusz papieru/kartonu: prostopadloscian z UV 0..1 na gorze (i odbiciem na dole), krawedz osobnym materialem."""
    x, y, z = szer / 2, wys / 2, grubosc
    V = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    F = [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    uvs = {}
    for fi, f in enumerate(F):
        for vi in f:
            vx, vy, _ = V[vi]
            u, v = vx / szer + 0.5, vy / wys + 0.5
            if fi == 1:
                u = 1 - u  # Opis obejmuje: spod czytany od spodu.
            uvs[(fi, vi)] = (u, v)
    ob = siatka(nazwa, V, F, uvs)
    mats = [mat_gora, mat_dol or mat_gora, mat_krawedz or mat_dol or mat_gora]
    for m in mats:
        ob.data.materials.append(m)
    for fi, poly in enumerate(ob.data.polygons):
        poly.material_index = 0 if fi == 0 else (1 if fi == 1 else 2)
    ob.location = poz
    ob.rotation_euler = (0, 0, rot_z)
    if faza > 0:
        b = ob.modifiers.new("faza", "BEVEL")
        b.width = faza
        b.segments = 2
        b.limit_method = "ANGLE"
        b.harden_normals = False
    return ob


def zaokraglony_prostopadloscian(
    nazwa, sx, sy, sz, promien, material=None, poz=(0, 0, 0), segmenty=6, tylko_pion=False
):
    bpy.ops.mesh.primitive_cube_add(size=1, location=poz)
    ob = bpy.context.object
    ob.name = nazwa
    ob.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    b = ob.modifiers.new("zaokraglenie", "BEVEL")
    b.width = promien
    b.segments = segmenty
    b.limit_method = "ANGLE"
    if tylko_pion:
        b.limit_method = "WEIGHT"
        bw = ob.data.attributes.get("bevel_weight_edge") or ob.data.attributes.new(
            "bevel_weight_edge", "FLOAT", "EDGE"
        )
        for e in ob.data.edges:
            v0, v1 = ob.data.vertices[e.vertices[0]].co, ob.data.vertices[e.vertices[1]].co
            bw.data[e.index].value = 1.0 if abs(v0.x - v1.x) < 1e-6 and abs(v0.y - v1.y) < 1e-6 else 0.0
    ob.data.shade_smooth()
    try:
        ob.modifiers.new("normalne", "WEIGHTED_NORMAL").keep_sharp = True
    except Exception:
        pass
    if material:
        ob.data.materials.append(material)
    return ob


def importuj_gltf(nazwa_modelu, poz=(0, 0, 0), rot_z=0.0, skala=1.0):
    """Model Poly Haven (glTF). Zwraca liste obiektow najwyzszego poziomu."""
    t = glob.glob(os.path.join(PH_MODELE, nazwa_modelu, "*.gltf")) + glob.glob(
        os.path.join(PH_MODELE, nazwa_modelu, "*.glb")
    )
    if not t:
        raise SystemExit("Brak modelu: " + nazwa_modelu)
    przed = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=t[0])
    nowe = [o for o in bpy.data.objects if o not in przed]
    gora = [o for o in nowe if o.parent is None or o.parent not in nowe]
    for o in gora:
        o.location = Vector(poz) + o.location * skala
        o.rotation_euler[2] += rot_z
        o.scale = o.scale * skala
    return nowe


def logo_3d(
    sciezka,
    szer_m,
    grubosc_m,
    material=None,
    material_boku=None,
    poz=(0, 0, 0),
    rot=(math.pi / 2, 0, 0),
    prog=0.5,
):
    """Opis obejmuje: litery / znak przestrzenny z SVG (import krzywych) albo PNG (obrys potrace). Zwraca obiekt siatki."""
    if sciezka.lower().endswith(".png") or sciezka.lower().endswith(".jpg"):
        t = piksele(sciezka)
        al = t[..., 3] if t[..., 3].min() < 0.99 else 1 - t[..., :3].mean(axis=2)
        pbm = os.path.join(TMP, "znak.pbm")
        h, w = al.shape
        with open(pbm, "wb") as f:
            f.write(b"P4\n%d %d\n" % (w, h))
            f.write(np.packbits((al[::-1] > prog).astype(np.uint8), axis=1).tobytes())
        svg = os.path.join(TMP, "znak.svg")
        subprocess.run(["potrace", "-s", "-o", svg, "--flat", pbm], check=True)
        sciezka = svg
    przed = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=sciezka)
    krzywe = [o for o in bpy.data.objects if o not in przed and o.type == "CURVE"]
    for o in bpy.data.objects:
        o.select_set(False)
    for o in krzywe:
        o.select_set(True)
    bpy.context.view_layer.objects.active = krzywe[0]
    bpy.ops.object.convert(target="MESH")
    if len(krzywe) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = "znak3d"
    for c in list(bpy.data.collections):
        if ob.name in c.objects and c != bpy.context.scene.collection:
            c.objects.unlink(ob)
    if ob.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(ob)
    # Opis obejmuje: wymiary i srodek.
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    ob.location = (0, 0, 0)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    dx = ob.dimensions.x
    ob.scale = (szer_m / dx,) * 3
    bpy.ops.object.transform_apply(scale=True)
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=szer_m * 1e-5)
    geom = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    vs = [e for e in geom["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, grubosc_m), verts=vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    if material:
        me.materials.append(material)
    if material_boku:
        me.materials.append(material_boku)
        for pl in me.polygons:
            pl.material_index = 0 if abs(pl.normal.z) > 0.5 else 1
    b = ob.modifiers.new("faza", "BEVEL")
    b.width = min(grubosc_m * 0.08, szer_m * 0.002)
    b.segments = 2
    b.limit_method = "ANGLE"
    ob.rotation_euler = rot
    ob.location = poz
    return ob


# Poniższa sekcja obejmuje: otoczenie.
def podloze(a, rozmiar=6.0, z=0.0, nazwa="blat", krzywa=False):
    """Opis obejmuje: blat pod scena: material PBR albo tlo studyjne (--blat studio, --kolor-tla)."""
    if a.blat == "studio":
        m = material_prosty("tlo", a.kolor_tla, 0.75, Specular_IOR_Level=0.3)
    else:
        m = material_pbr("blat", a.blat)
    if krzywa:
        # Tlo studyjne: podloga przechodzaca lukiem w sciane (cyklorama).
        R = rozmiar * 0.25
        V, F = [], []
        prof = [(y, 0) for y in np.linspace(-rozmiar / 2, rozmiar * 0.1, 8)]
        for k in range(1, 13):
            ang = k / 12 * math.pi / 2
            prof.append((rozmiar * 0.1 + R * math.sin(ang), R - R * math.cos(ang)))
        prof += [(rozmiar * 0.1 + R, R + h) for h in np.linspace(0.3, rozmiar, 6)]
        W = rozmiar
        for _i, (y, zz) in enumerate(prof):
            V += [(-W / 2, y, zz + z), (W / 2, y, zz + z)]
        for i in range(len(prof) - 1):
            F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        ob = siatka(nazwa, V, F, material=m, gladko=True)
        return ob
    return plaszczyzna(nazwa, rozmiar, rozmiar, m, poz=(0, 0, z))


def cien_padajacy(a, cel=(0, 0, 0), azymut=-50, wysokosc=45, skala=1.0):
    """Opis obejmuje: przeslona miedzy slonce a scena: rama okna albo liscie (--cien)."""
    if a.cien == "brak":
        return None
    az, el = math.radians(azymut + a.kat_swiatla), math.radians(wysokosc)
    kier = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    m = bpy.data.materials.new("przeslona")
    n, item, p, out = _uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    if a.cien == "okno":
        # Szprosy: dwie pionowe i jedna pozioma listwa na tle przezroczystym.
        sep = n.new("ShaderNodeSeparateXYZ")
        item.new(tc.outputs["Generated"], sep.inputs[0])

        def pas(os_, wart, szer):
            d = n.new("ShaderNodeMath")
            d.operation = "SUBTRACT"
            d.inputs[1].default_value = wart
            item.new(sep.outputs[os_], d.inputs[0])
            ab = n.new("ShaderNodeMath")
            ab.operation = "ABSOLUTE"
            item.new(d.outputs[0], ab.inputs[0])
            lt = n.new("ShaderNodeMath")
            lt.operation = "LESS_THAN"
            lt.inputs[1].default_value = szer
            item.new(ab.outputs[0], lt.inputs[0])
            return lt.outputs[0]

        ms = [
            pas(0, 0.5, 0.025),
            pas(1, 0.45, 0.02),
            pas(0, 0.02, 0.06),
            pas(0, 0.98, 0.06),
            pas(1, 0.02, 0.06),
            pas(1, 0.98, 0.06),
        ]
        acc = ms[0]
        for x in ms[1:]:
            mm = n.new("ShaderNodeMath")
            mm.operation = "MAXIMUM"
            item.new(acc, mm.inputs[0])
            item.new(x, mm.inputs[1])
            acc = mm.outputs[0]
        alfa = acc
        sz = 1.4
    else:
        v = n.new("ShaderNodeTexVoronoi")
        v.inputs["Scale"].default_value = 7
        v.feature = "SMOOTH_F1"
        nz = n.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 3
        nz.inputs["Detail"].default_value = 3
        item.new(tc.outputs["Generated"], nz.inputs["Vector"])
        item.new(tc.outputs["Generated"], v.inputs["Vector"])
        mm = n.new("ShaderNodeMath")
        mm.operation = "MULTIPLY_ADD"
        mm.inputs[1].default_value = 0.9
        item.new(nz.outputs["Fac"], mm.inputs[0])
        item.new(v.outputs["Distance"], mm.inputs[2])
        lt = n.new("ShaderNodeMath")
        lt.operation = "LESS_THAN"
        lt.inputs[1].default_value = 0.62
        item.new(mm.outputs[0], lt.inputs[0])
        alfa = lt.outputs[0]
        sz = 1.6
    tr = n.new("ShaderNodeBsdfTransparent")
    mx = n.new("ShaderNodeMixShader")
    item.new(alfa, mx.inputs["Fac"])
    item.new(tr.outputs[0], mx.inputs[1])
    item.new(p.outputs[0], mx.inputs[2])
    item.new(mx.outputs[0], out.inputs["Surface"])
    p.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
    ob = plaszczyzna(
        "przeslona",
        sz * max(skala, 0.5),
        sz * max(skala, 0.5),
        m,
        poz=Vector(cel) + kier * 1.2 * max(skala, 0.5),
    )
    ob.rotation_euler = kier.to_track_quat("Z", "Y").to_euler()
    ob.visible_camera = False
    ob.visible_glossy = False
    ob.visible_diffuse = False
    return ob


def odblask(cel, skala, moc, kamera_az=0.0, kamera_el=50.0):
    """Duza, slaba plaszczyzna swiatla widoczna tylko w odbiciach (folia, polysk, szklo) - jak blenda w studiu."""
    o = swiatlo(
        "odblask", cel, kamera_az + 180, kamera_el, 2.2 * skala, moc, rozmiar=1.6 * skala, ksztalt="RECTANGLE"
    )
    o.data.size_y = 0.8 * skala
    o.visible_diffuse = False
    o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


def oswietlenie_stolowe(
    a,
    cel=(0, 0, 0),
    skala=1.0,
    azymut=-55,
    wysokosc=42,
    moc=None,
    cieplo=(1.0, 0.96, 0.9),
    kamera_az=0.0,
    kamera_el=50.0,
):
    """Opis obejmuje: standardowe swiatlo produktowe: kluczowe (miekkie okno z boku) + slabe wypelnienie + odblask; albo slonce przy --cien."""
    odblask(cel, skala, (moc or 260) * 0.07 * a.swiatlo * skala**2, kamera_az, kamera_el)
    az = azymut + a.kat_swiatla
    if a.cien != "brak":
        s = swiatlo(
            "slonce", cel, az, wysokosc, 5 * skala, 5.0 * a.swiatlo, typ="SUN", kolor=cieplo, kat_slonca=2.5
        )
        cien_padajacy(a, cel, azymut, wysokosc, skala)
        return [s]
    k = swiatlo(
        "kluczowe",
        cel,
        az,
        wysokosc,
        2.0 * skala,
        (moc or 260) * a.swiatlo * skala**2,
        rozmiar=0.7 * skala,
        kolor=cieplo,
    )
    f = swiatlo(
        "wypelnienie",
        cel,
        az + 150,
        30,
        2.0 * skala,
        (moc or 260) * 0.06 * a.swiatlo * skala**2,
        rozmiar=2.0 * skala,
        kolor=(0.92, 0.95, 1.0),
    )
    return [k, f]


def kartka(
    nazwa,
    szer,
    wys,
    material,
    grubosc=0.0001,
    poz=(0, 0, 0),
    rot_z=0.0,
    podzial=48,
    uniesienie=0.0,
    rog=(1, 1),
    zasieg=0.35,
    falowanie=0.0,
    material_spod=None,
):
    """Opis obejmuje: kartka papieru jako siatka: lekko uniesiony rog (uniesienie w m, rog = (+-1, +-1), zasieg - czesc przekatnej)
    i delikatne falowanie; grubosc przez Solidify. UV 0..1."""
    nx = podzial + 1
    ny = max(2, int(podzial * wys / szer)) + 1
    V, UV, F = [], [], []
    cx, cy = rog[0] * szer / 2, rog[1] * wys / 2
    diag = math.hypot(szer, wys)
    for j in range(ny):
        for i in range(nx):
            u, v = i / (nx - 1), j / (ny - 1)
            x, y = (u - 0.5) * szer, (v - 0.5) * wys
            z = 0.0
            if uniesienie:
                # Odleglosc od prostej przez rog prostopadlej do przekatnej.
                d = ((x - cx) * -rog[0] + (y - cy) * -rog[1]) / math.sqrt(2)
                t = max(0.0, 1 - d / (zasieg * diag))
                z += uniesienie * t**2.2
            if falowanie:
                z += (
                    falowanie
                    * (math.sin(u * 5.1 + 0.7) * math.sin(v * 3.3 + 1.9) + 0.6)
                    * min(u, 1 - u, v, 1 - v)
                    * 4
                )
            V.append((x, y, max(z, 0.0)))
            UV.append((u, v))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a_ = j * nx + i
            F.append((a_, a_ + 1, a_ + nx + 1, a_ + nx))
    ob = siatka(nazwa, V, F, UV, material, gladko=True)
    if material_spod:
        ob.data.materials.append(material_spod)
    if grubosc:
        so = ob.modifiers.new("grubosc", "SOLIDIFY")
        so.thickness = grubosc
        so.offset = 1.0
        so.use_even_offset = True
        if material_spod:
            so.material_offset = 1
            so.material_offset_rim = 1
    ob.location = poz
    ob.rotation_euler = (0, 0, rot_z)
    return ob


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
