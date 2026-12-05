#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/examples/generate.py
# Responsibility:   Implements generate.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Generator plików przykładowych witryny: frontend/public/examples/.

Wynik jest commitowany jako gotowe, małe pliki; generator nie należy do budowy (żaden hak
`prebuild` go nie woła), więc drzewo po `npm run build` zostaje czyste. Uruchomienie ręczne:

    .venv/bin/python tools/nexus/seo/examples/generate.py [--marka KATALOG] [--wyjscie KATALOG]

Wymaga: Pillow, reportlab, python-docx (wszystkie w `.venv`), `pdftoppm` (poppler) i czcionki Lato
z systemu. Pakiet marki (`marka/`) leży poza gitem i jest tylko czytany.
Opis wyboru materiałów: tools/nexus/seo/examples/README.md.
"""

from __future__ import annotations

import argparse
import io
import random
import subprocess
import tempfile
import zipfile
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

REPO = Path(__file__).resolve().parents[3]
CZCIONKI = Path("/usr/share/fonts/truetype/lato")
LIMIT_BAJTOW = 300_000
# Pakiet marki leży poza gitem: w kopii roboczej bywa niepełny, więc próbujemy też głównego katalogu serwera.
MARKA_DOMYSLNA = next(
    (
        k
        for k in (REPO / "marka", REPO / "design/brand/nexus")
        if (k / "landing" / "page" / "zasoby").is_dir()
    ),
    REPO / "marka",
)

# Kolory marki (design-tokens): granat tekstu i akcent.
INK = (0.09, 0.10, 0.20)
AKCENT = (0.36, 0.30, 0.86)
SZARY = (0.42, 0.44, 0.50)


def czcionki() -> None:
    pdfmetrics.registerFont(TTFont("Lato", str(CZCIONKI / "Lato-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Lato-B", str(CZCIONKI / "Lato-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("Lato-I", str(CZCIONKI / "Lato-Italic.ttf")))


def kwota(x: Decimal) -> str:
    """Kwota po polsku: 1 234,50 (twarda spacja tysięcy)."""
    tekst = f"{x:,.2f}".replace(",", " ").replace(".", ",")
    return tekst


# ------------------------------------------------------------------ faktury przykładowe

SPRZEDAWCA = {
    "nazwa": "Danaco Przykład Sp. z o.o.",
    "adres": "ul. Przykładowa 1, 00-000 Przykładowo",
    "nip": "NIP 000-000-00-00",
}


@dataclass(frozen=True)
class Pozycja:
    nazwa: str
    ilosc: int
    cena: Decimal


@dataclass(frozen=True)
class Faktura:
    numer: str
    data: str
    kontrahent: str
    pozycje: tuple[Pozycja, ...]
    vat: Decimal = Decimal("0.23")

    @property
    def netto(self) -> Decimal:
        return sum((p.ilosc * p.cena for p in self.pozycje), Decimal(0))

    @property
    def podatek(self) -> Decimal:
        return (self.netto * self.vat).quantize(Decimal("0.01"))

    @property
    def brutto(self) -> Decimal:
        return self.netto + self.podatek


FAKTURY = (
    Faktura(
        "FV/PRZ/2026/09/001",
        "2026-09-01",
        "Kontrahent Przykładowy A Sp. z o.o.",
        (Pozycja("Konsultacje – przykładowa usługa", 2, Decimal("450.00")),),
    ),
    Faktura(
        "FV/PRZ/2026/09/002",
        "2026-09-08",
        "Kontrahent Przykładowy B Sp. z o.o.",
        (Pozycja("Materiały biurowe – przykład", 12, Decimal("24.50")),),
    ),
    Faktura(
        "FV/PRZ/2026/09/003",
        "2026-09-15",
        "Kontrahent Przykładowy C Sp. z o.o.",
        (Pozycja("Wydruk ulotek – przykładowa usługa", 1, Decimal("1200.00")),),
    ),
)


def rysuj_fakture(c: canvas.Canvas, f: Faktura) -> None:
    szer, wys = A4
    lewa, p = 48, szer - 48
    c.setFillColorRGB(*INK)
    c.setFont("Lato-B", 13)
    c.drawString(lewa, wys - 60, SPRZEDAWCA["nazwa"])
    c.setFont("Lato", 9)
    c.drawString(lewa, wys - 75, SPRZEDAWCA["adres"])
    c.drawString(lewa, wys - 88, SPRZEDAWCA["nip"])
    c.setFont("Lato-B", 20)
    c.drawRightString(p, wys - 62, "Faktura VAT")
    c.setFont("Lato", 9)
    c.drawRightString(p, wys - 78, f"nr {f.numer}")
    c.drawRightString(p, wys - 91, f"Data wystawienia: {f.data}")
    c.setStrokeColorRGB(*AKCENT)
    c.setLineWidth(1.5)
    c.line(lewa, wys - 104, p, wys - 104)

    c.setFont("Lato-B", 8)
    c.setFillColorRGB(*SZARY)
    c.drawString(lewa, wys - 128, "SPRZEDAWCA")
    c.drawString(szer / 2 + 10, wys - 128, "NABYWCA")
    c.setFillColorRGB(*INK)
    c.setFont("Lato", 10)
    c.drawString(lewa, wys - 143, SPRZEDAWCA["nazwa"])
    c.drawString(lewa, wys - 157, SPRZEDAWCA["adres"])
    c.drawString(lewa, wys - 171, SPRZEDAWCA["nip"])
    c.drawString(szer / 2 + 10, wys - 143, f.kontrahent)
    c.drawString(szer / 2 + 10, wys - 157, "ul. Przykładowa 2, 00-000 Przykładowo")
    c.drawString(szer / 2 + 10, wys - 171, "NIP 000-000-00-00")

    y = wys - 215
    c.setFont("Lato-B", 8.5)
    c.setFillColorRGB(*SZARY)
    for x, tekst, prawa in (
        (lewa, "LP.", False),
        (lewa + 28, "NAZWA USŁUGI", False),
        (330, "ILOŚĆ", True),
        (400, "CENA NETTO", True),
        (450, "VAT", True),
        (p, "WARTOŚĆ BRUTTO", True),
    ):
        (c.drawRightString if prawa else c.drawString)(x, y, tekst)
    c.setStrokeColorRGB(0.8, 0.8, 0.85)
    c.setLineWidth(0.6)
    c.line(lewa, y - 6, p, y - 6)
    c.setFillColorRGB(*INK)
    c.setFont("Lato", 10)
    y -= 24
    for nr, poz in enumerate(f.pozycje, 1):
        netto = poz.ilosc * poz.cena
        brutto = netto + (netto * f.vat).quantize(Decimal("0.01"))
        c.drawString(lewa, y, str(nr))
        c.drawString(lewa + 28, y, poz.nazwa)
        c.drawRightString(330, y, str(poz.ilosc))
        c.drawRightString(400, y, kwota(poz.cena))
        c.drawRightString(450, y, "23%")
        c.drawRightString(p, y, kwota(brutto))
        y -= 22
    c.line(lewa, y + 10, p, y + 10)

    y -= 16
    for etykieta, wartosc, gruby in (
        ("Razem netto", f.netto, False),
        ("VAT 23%", f.podatek, False),
        ("Do zapłaty", f.brutto, True),
    ):
        c.setFont("Lato-B" if gruby else "Lato", 12 if gruby else 10)
        c.drawString(360, y, etykieta)
        c.drawRightString(p, y, f"{kwota(wartosc)} zł")
        y -= 20
    c.setFont("Lato", 9)
    c.setFillColorRGB(*SZARY)
    c.drawString(
        lewa,
        y - 20,
        "Termin płatności: 14 dni od daty wystawienia. Forma płatności: przelew.",
    )
    c.setFont("Lato-I", 9)
    c.drawString(
        lewa,
        60,
        "Dokument przykładowy przygotowany przez zespół Danaco. Dane są fikcyjne, numer NIP jest przykładowy.",
    )


def pdf_faktur(sciezka: Path) -> None:
    c = canvas.Canvas(str(sciezka), pagesize=A4, invariant=1)
    c.setTitle("Faktury przykładowe (dane fikcyjne)")
    c.setAuthor("Danaco Nexus")
    for f in FAKTURY:
        rysuj_fakture(c, f)
        c.showPage()
    c.save()


def csv_zestawienia(sciezka: Path) -> None:
    """Zestawienie faktur: CSV ze średnikiem i BOM (Excel po polsku otwiera bez kreatora)."""
    wiersze = [
        ("Data wystawienia", "Kontrahent", "Numer faktury", "Netto", "VAT", "Brutto")
    ]
    for f in FAKTURY:
        wiersze.append(
            (
                f.data,
                f.kontrahent,
                f.numer,
                f"{f.netto:.2f}".replace(".", ","),
                f"{f.podatek:.2f}".replace(".", ","),
                f"{f.brutto:.2f}".replace(".", ","),
            )
        )
    sciezka.write_text(
        "﻿" + "\n".join(";".join(w) for w in wiersze) + "\n", encoding="utf-8"
    )


def xlsx_zestawienia(sciezka: Path) -> None:
    """Minimalny skoroszyt XLSX zapisany bez zależności (openpyxl nie jest w środowisku)."""
    naglowki = [
        "Data wystawienia",
        "Kontrahent",
        "Numer faktury",
        "Netto",
        "VAT",
        "Brutto",
    ]

    def komorka(ref: str, wartosc: object, styl: int = 0) -> str:
        if isinstance(wartosc, Decimal):
            return f'<c r="{ref}" s="{styl}"><v>{wartosc}</v></c>'
        return f'<c r="{ref}" s="{styl}" t="inlineStr"><is><t>{escape(str(wartosc))}</t></is></c>'

    wiersze = [
        '<row r="1">'
        + "".join(komorka(f"{chr(65 + i)}1", h, 1) for i, h in enumerate(naglowki))
        + "</row>"
    ]
    for n, f in enumerate(FAKTURY, 2):
        dane = [f.data, f.kontrahent, f.numer, f.netto, f.podatek, f.brutto]
        wiersze.append(
            f'<row r="{n}">'
            + "".join(
                komorka(f"{chr(65 + i)}{n}", v, 2 if isinstance(v, Decimal) else 0)
                for i, v in enumerate(dane)
            )
            + "</row>"
        )
    ost = len(FAKTURY) + 1
    suma = ost + 1
    formuly = "".join(
        f'<c r="{k}{suma}" s="3"><f>SUM({k}2:{k}{ost})</f><v>{sum((getattr(f, a) for f in FAKTURY), Decimal(0))}</v></c>'
        for k, a in (("D", "netto"), ("E", "podatek"), ("F", "brutto"))
    )
    wiersze.append(f'<row r="{suma}">{komorka(f"A{suma}", "Razem", 1)}{formuly}</row>')

    arkusz = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="38" customWidth="1"/>'
        '<col min="3" max="3" width="22" customWidth="1"/><col min="4" max="6" width="14" customWidth="1"/></cols>'
        f"<sheetData>{''.join(wiersze)}</sheetData></worksheet>"
    )
    style = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;zł&quot;"/></numFmts>'
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
        '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>'
        "</styleSheet>"
    )
    pliki = {
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        "_rels/.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Faktury" sheetId="1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": arkusz,
        "xl/styles.xml": style,
    }
    with zipfile.ZipFile(sciezka, "w", zipfile.ZIP_DEFLATED) as z:
        for nazwa, tresc in pliki.items():
            z.writestr(
                zipfile.ZipInfo(nazwa, (2026, 9, 30, 0, 0, 0)),
                tresc,
                zipfile.ZIP_DEFLATED,
            )


# ------------------------------------------------------------------ obrazy


def pdf_do_obrazu(pdf: Path, strona: int, szerokosc: int) -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        cel = Path(tmp) / "s"
        subprocess.run(
            [
                "pdftoppm",
                "-png",
                "-r",
                "150",
                "-f",
                str(strona),
                "-l",
                str(strona),
                "-singlefile",
                str(pdf),
                str(cel),
            ],
            check=True,
        )
        obraz = Image.open(str(cel) + ".png").convert("RGB")
    wys = round(obraz.height * szerokosc / obraz.width)
    return obraz.resize((szerokosc, wys), Image.LANCZOS)


def zepsuj_skan(obraz: Image.Image, ziarno: int = 7) -> Image.Image:
    """Zdjęcie kartki z telefonu: przechył, cień, wyblakłe barwy, ziarno i rozmycie."""
    rnd = random.Random(ziarno)
    szary = ImageEnhance.Contrast(obraz.convert("L")).enhance(0.55)
    szary = ImageEnhance.Brightness(szary).enhance(0.86)
    kolor = Image.merge(
        "RGB",
        (
            szary.point(lambda v: min(255, int(v * 1.02))),
            szary,
            szary.point(lambda v: int(v * 0.90)),
        ),
    )
    w, h = kolor.size
    # Miękki cień: jasność spada od góry ku dołowi kartki (lampa nad telefonem).
    cien = (
        Image.linear_gradient("L").resize((w, h)).point(lambda v: 255 - int(v * 0.32))
    )
    kolor = ImageChops.multiply(kolor, Image.merge("RGB", (cien, cien, cien)))
    kolor = kolor.filter(ImageFilter.GaussianBlur(0.9))
    piksele = kolor.load()
    for _ in range(w * h // 9):
        x, y = rnd.randrange(w), rnd.randrange(h)
        d = rnd.randint(-22, 22)
        r, g, b = piksele[x, y]
        piksele[x, y] = (
            max(0, min(255, r + d)),
            max(0, min(255, g + d)),
            max(0, min(255, b + d)),
        )
    tlo = Image.new("RGB", (w + 60, h + 60), (44, 40, 36))
    tlo.paste(kolor, (30, 30))
    tlo = tlo.rotate(-1.8, resample=Image.BICUBIC, expand=False, fillcolor=(44, 40, 36))
    return tlo.crop((14, 10, tlo.width - 14, tlo.height - 10))


def zapisz_webp(obraz: Image.Image, cel: Path, jakosc: int = 80) -> None:
    obraz.save(cel, "WEBP", quality=jakosc, method=6)
    while cel.stat().st_size > LIMIT_BAJTOW and jakosc > 40:
        jakosc -= 8
        obraz.save(cel, "WEBP", quality=jakosc, method=6)


def podglad_arkusza(cel: Path) -> None:
    """Podgląd zestawienia (ten sam zestaw danych co w pliku XLSX), rysowany jak arkusz."""
    szer, wys = 720, 330
    obraz = Image.new("RGB", (szer, wys), (255, 255, 255))
    d = ImageDraw.Draw(obraz)
    zwykla = ImageFont.truetype(str(CZCIONKI / "Lato-Regular.ttf"), 15)
    gruba = ImageFont.truetype(str(CZCIONKI / "Lato-Bold.ttf"), 15)
    kolumny = [
        ("Data", 100, False),
        ("Kontrahent", 240, False),
        ("Numer faktury", 170, False),
        ("Brutto", 210, True),
    ]
    x0 = 0
    d.rectangle((0, 0, szer, 40), fill=(238, 240, 248))
    xs = []
    for nazwa, szer_kol, prawa in kolumny:
        xs.append((x0, szer_kol, prawa))
        tekst_szer = d.textlength(nazwa, font=gruba)
        d.text(
            (x0 + (szer_kol - 12 - tekst_szer if prawa else 12), 10),
            nazwa,
            font=gruba,
            fill=(30, 32, 60),
        )
        x0 += szer_kol
    wiersze = [
        (
            f.data,
            f.kontrahent.replace(" Sp. z o.o.", ""),
            f.numer,
            f"{kwota(f.brutto)} zł",
        )
        for f in FAKTURY
    ]
    suma = sum((f.brutto for f in FAKTURY), Decimal(0))
    wiersze.append(("Razem", "", "", f"{kwota(suma)} zł"))
    for i, w in enumerate(wiersze):
        y = 40 + i * 44
        d.line((0, y, szer, y), fill=(220, 222, 232))
        for (x, sz, prawa), tekst in zip(xs, w, strict=False):
            font = gruba if i == len(wiersze) - 1 else zwykla
            tw = d.textlength(tekst, font=font)
            d.text(
                (x + (sz - 12 - tw if prawa else 12), y + 13),
                tekst,
                font=font,
                fill=(30, 32, 60),
            )
    d.line(
        (0, 40 + len(wiersze) * 44, szer, 40 + len(wiersze) * 44), fill=(220, 222, 232)
    )
    zapisz_webp(obraz.crop((0, 0, szer, 40 + len(wiersze) * 44 + 1)), cel)


# ------------------------------------------------------------------ zdjęcie i kartka


def kartka_pdf(zdjecie: Image.Image, cel: Path) -> None:
    czcionki()
    szer, wys = A5
    c = canvas.Canvas(str(cel), pagesize=A5, invariant=1)
    c.setTitle("Kartka urodzinowa A5 (przykład)")
    c.setAuthor("Danaco Nexus")
    bufor = io.BytesIO()
    zdjecie.convert("RGB").save(bufor, "JPEG", quality=82)
    bufor.seek(0)
    bok = szer - 60
    c.setFillColorRGB(0.99, 0.98, 0.95)
    c.rect(0, 0, szer, wys, stroke=0, fill=1)
    c.drawImage(ImageReader(bufor), 30, wys - 30 - bok, bok, bok)
    c.setStrokeColorRGB(*AKCENT)
    c.setLineWidth(2)
    c.rect(30, wys - 30 - bok, bok, bok, stroke=1, fill=0)
    c.setFillColorRGB(*INK)
    c.setFont("Lato-B", 26)
    c.drawCentredString(szer / 2, wys - bok - 78, "Babciu, 80 lat!")
    c.setFont("Lato", 12)
    c.drawCentredString(
        szer / 2, wys - bok - 104, "Dużo słońca w ogrodzie, zdrowia i uśmiechu"
    )
    c.drawCentredString(
        szer / 2, wys - bok - 120, "w każdy dzień. Do zobaczenia w niedzielę!"
    )
    c.setFont("Lato-I", 8)
    c.setFillColorRGB(*SZARY)
    c.drawCentredString(
        szer / 2,
        22,
        "Kartka przykładowa przygotowana przez zespół Danaco. Format A5, gotowa do druku.",
    )
    c.save()


# ------------------------------------------------------------------ tłumaczenie z zachowaniem układu

TEKSTY_KARTY = {
    "en": {
        "tytul": "Office move checklist",
        "podtytul": "Example document, layout preserved in translation",
        "wstep": "Use this list to move a small office over one weekend without losing a single file.",
        "kolumny": ("Task", "Owner", "Due"),
        "wiersze": (
            ("Back up all shared folders", "Office manager", "Friday"),
            ("Label boxes by room", "Everyone", "Friday"),
            ("Move the network cabinet", "IT contact", "Saturday"),
        ),
        "stopka": "Prepared by the Danaco team. The content is fictional.",
    },
    "pl": {
        "tytul": "Lista kontrolna przeprowadzki biura",
        "podtytul": "Dokument przykładowy, układ zachowany w tłumaczeniu",
        "wstep": "Ta lista pozwala przenieść małe biuro w jeden weekend, nie gubiąc ani jednego pliku.",
        "kolumny": ("Zadanie", "Odpowiada", "Termin"),
        "wiersze": (
            ("Kopia zapasowa wspólnych folderów", "Osoba od biura", "Piątek"),
            ("Opisz pudła według pokoi", "Wszyscy", "Piątek"),
            ("Przenieś szafę sieciową", "Osoba od IT", "Sobota"),
        ),
        "stopka": "Opracował zespół Danaco. Treść jest fikcyjna.",
    },
}


def karta_pdf(jezyk: str, cel: Path) -> None:
    t = TEKSTY_KARTY[jezyk]
    szer, wys = A4
    c = canvas.Canvas(str(cel), pagesize=A4, invariant=1)
    c.setTitle(t["tytul"])
    c.setAuthor("Danaco Nexus")
    c.setFillColorRGB(*AKCENT)
    c.rect(0, wys - 14, szer, 14, stroke=0, fill=1)
    c.setFillColorRGB(*INK)
    c.setFont("Lato-B", 28)
    c.drawString(56, wys - 90, t["tytul"])
    c.setFont("Lato-I", 12)
    c.setFillColorRGB(*SZARY)
    c.drawString(56, wys - 112, t["podtytul"])
    c.setFillColorRGB(*INK)
    c.setFont("Lato", 13)
    c.drawString(56, wys - 165, t["wstep"])
    y = wys - 230
    c.setFillColorRGB(0.93, 0.93, 0.98)
    c.rect(56, y - 8, szer - 112, 30, stroke=0, fill=1)
    c.setFillColorRGB(*INK)
    c.setFont("Lato-B", 12)
    for x, tekst in zip((66, 360, 470), t["kolumny"], strict=False):
        c.drawString(x, y + 2, tekst)
    c.setFont("Lato", 12)
    for wiersz in t["wiersze"]:
        y -= 36
        for x, tekst in zip((66, 360, 470), wiersz, strict=False):
            c.drawString(x, y, tekst)
        c.setStrokeColorRGB(0.85, 0.85, 0.9)
        c.line(56, y - 10, szer - 56, y - 10)
    c.setFont("Lato-I", 10)
    c.setFillColorRGB(*SZARY)
    c.drawString(56, 60, t["stopka"])
    c.save()


# ------------------------------------------------------------------ notatka z nagrania


def notatka_docx(cel: Path) -> None:
    from docx import Document
    from docx.shared import Pt

    d = Document()
    d.core_properties.author = "Zespół Danaco"
    d.core_properties.title = "Notatka ze spotkania (przykład)"
    d.styles["Normal"].font.name = "Calibri"
    d.styles["Normal"].font.size = Pt(11)
    d.add_heading("Notatka ze spotkania: planowanie tygodnia", level=1)
    d.add_paragraph(
        "Przykład przygotowany przez zespół Danaco. Rozmowa i osoby są fikcyjne, "
        "a układ notatki pokazuje, co Nexus oddaje po wgraniu nagrania."
    )
    d.add_paragraph(
        "Czas nagrania: 6 min 40 s · Uczestnicy: prowadząca, osoba od finansów, osoba od obsługi klienta"
    )
    d.add_heading("Streszczenie", level=2)
    d.add_paragraph(
        "Zespół uzgodnił kolejność prac na najbliższy tydzień: zamknięcie faktur z września, "
        "odpowiedzi na zaległe zapytania klientów i przygotowanie krótkiej oferty na jesień."
    )
    d.add_heading("Ustalenia", level=2)
    for punkt in (
        "Faktury wrześniowe są zamykane do środy, żeby zestawienie trafiło do księgowej w czwartek.",
        "Zapytania starsze niż tydzień dostają odpowiedź jeszcze dziś.",
        "Oferta jesienna powstaje jako jedna strona PDF, bez osobnych wersji dla każdego klienta.",
    ):
        d.add_paragraph(punkt, style="List Bullet")
    d.add_heading("Zadania", level=2)
    tabela = d.add_table(rows=1, cols=3)
    tabela.style = "Light Grid Accent 1"
    for komorka, tekst in zip(tabela.rows[0].cells, ("Zadanie", "Odpowiada", "Termin"), strict=False):
        komorka.text = tekst
    for wiersz in (
        ("Zamknąć faktury z września", "Osoba od finansów", "środa"),
        ("Odpowiedzieć na zaległe zapytania", "Osoba od obsługi klienta", "dziś"),
        ("Przygotować ofertę jesienną", "Prowadząca", "piątek"),
    ):
        komorki = tabela.add_row().cells
        for komorka, tekst in zip(komorki, wiersz, strict=False):
            komorka.text = tekst
    d.add_heading("Zapis rozmowy (fragment)", level=2)
    for czas, mowca, tekst in (
        (
            "00:00:04",
            "Prowadząca",
            "Zacznijmy od faktur. Ile zostało do zamknięcia w tym miesiącu?",
        ),
        (
            "00:00:11",
            "Osoba od finansów",
            "Trzy dokumenty czekają na akceptację, reszta jest gotowa.",
        ),
        (
            "00:00:19",
            "Prowadząca",
            "To zamknijmy je do środy, żeby zestawienie poszło do księgowej w czwartek.",
        ),
        (
            "00:00:31",
            "Osoba od obsługi klienta",
            "Mam cztery zapytania starsze niż tydzień, odpowiem na nie jeszcze dziś.",
        ),
    ):
        d.add_paragraph(f"[{czas}] {mowca}: {tekst}")
    d.save(cel)


# ------------------------------------------------------------------ całość


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument(
        "--marka",
        type=Path,
        default=MARKA_DOMYSLNA,
        help="pakiet marki (poza gitem, tylko odczyt)",
    )
    ap.add_argument(
        "--wyjscie", type=Path, default=REPO / "frontend" / "public" / "examples"
    )
    a = ap.parse_args()
    czcionki()
    wyj: Path = a.wyjscie
    wyj.mkdir(parents=True, exist_ok=True)
    zasoby = a.marka / "landing" / "page" / "zasoby"

    # 1. Odnowione zdjęcie: para z pakietu marki (ilustracje poglądowe zespołu Danaco) i kartka A5.
    przed = Image.open(zasoby / "babcia-stara.webp").convert("RGB")
    po = Image.open(zasoby / "babcia-ostra.webp").convert("RGB")
    zapisz_webp(przed, wyj / "zdjecie-przed.webp", 78)
    zapisz_webp(po, wyj / "zdjecie-po.webp", 82)
    kartka_pdf(po, wyj / "card-birthday-a5.pdf")

    # 2. Faktury przykładowe: PDF, skan „przed”, arkusz „po”.
    pdf_faktur(wyj / "invoices-sample.pdf")
    strona = pdf_do_obrazu(wyj / "invoices-sample.pdf", 1, 640)
    # Skan obejmuje górną część kartki, w której leży treść faktury (dolna połowa jest pusta).
    zapisz_webp(
        zepsuj_skan(strona.crop((0, 0, 640, 470))), wyj / "invoice-scan-before.webp", 74
    )
    podglad_arkusza(wyj / "summary-invoices-after.webp")
    xlsx_zestawienia(wyj / "summary-invoices.xlsx")
    csv_zestawienia(wyj / "summary-invoices.csv")

    # 3. Tłumaczenie z zachowaniem układu: ten sam układ po angielsku i po polsku.
    for jezyk in ("en", "pl"):
        karta_pdf(jezyk, wyj / f"karta-{jezyk}.pdf")
        zapisz_webp(
            pdf_do_obrazu(wyj / f"karta-{jezyk}.pdf", 1, 640).crop((0, 0, 640, 420)),
            wyj / f"karta-{jezyk}.webp",
            82,
        )

    # 4. Notatka z nagrania.
    notatka_docx(wyj / "note-meetings.docx")

    za_duze = [p.name for p in wyj.iterdir() if p.stat().st_size > LIMIT_BAJTOW]
    if za_duze:
        print("Ponad limit 300 kB:", ", ".join(za_duze))
        return 1
    for p in sorted(wyj.iterdir()):
        print(f"{p.stat().st_size / 1000:7.1f} kB  {p.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
