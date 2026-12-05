# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_language_sites.py
# Responsibility:   Implements test_language_sites.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola języka tekstów witryny (``tools/nexus/seo/language_sites.py``)."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from product_root import product_root

SKRYPT = product_root() / "tools" / "nexus" / "seo" / "language_sites.py"
_spec = importlib.util.spec_from_file_location("jezyk_witryny", SKRYPT)
assert _spec and _spec.loader
jw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(jw)


SKRYPT_LT = product_root() / "tools" / "nexus" / "seo" / "languagetool_sites.py"
_spec_lt = importlib.util.spec_from_file_location("languagetool_witryny", SKRYPT_LT)
assert _spec_lt and _spec_lt.loader
lt = importlib.util.module_from_spec(_spec_lt)
_spec_lt.loader.exec_module(lt)


def _sam(linia: str, doslownie: bool = False) -> list[str]:
    return [t.group(0) for t in jw.forma_sam(linia, doslownie)]


def test_forma_sam_lapie_zwrot_do_czytelnika_i_opis_agenta() -> None:
    assert _sam("Publikację zatwierdzasz sam.") == ["sam"]
    assert _sam("Nexus sam dobiera narzędzia") == ["sam"]
    assert _sam("Sama czyta i szuka") == ["Sama"]


def test_forma_sam_nie_lapie_slow_pokrewnych_ani_identyczności() -> None:
    assert _sam("samochód, samolot, useSamaAktualizacja, nasz sposób") == []
    assert _sam("Ta sama przestrzeń wszędzie, to samo okno, ten sam plik") == []


def test_forma_sam_doslownie_liczy_takze_identycznosc() -> None:
    assert _sam("Ta sama przestrzeń, ten sam plik", doslownie=True) == ["sama", "sam"]


def test_regex_naglowkow_i_pauzy() -> None:
    assert jw.NAGLOWEK_TSX.search('<h2 className="x">Najczęstsze pytania.</h2>')
    assert not jw.NAGLOWEK_TSX.search("<h2>Najczęstsze pytania</h2>")
    assert jw.POLE_NAGLOWKA.search('  naglowek: "Sięga do Twojego komputera.",')
    assert not jw.POLE_NAGLOWKA.search('  opis: "Zwykłe zdanie z kropką.",')
    assert jw.POLE_NAGLOWKA.search('<Sekcja tytul="Powiedz to własnymi słowami.">')
    assert jw.POLE_NAGLOWKA.search("<Naglowek tytul={'Dziesięć dziedzin.'}>")
    assert not jw.POLE_NAGLOWKA.search('<Sekcja tytul="Powiedz to własnymi słowami" akapit="Zdanie.">')
    assert jw.NAGLOWEK_MD.match("## Co Nexus robi sam.")
    assert not jw.NAGLOWEK_MD.match("## Co Nexus robi")


def test_kalki_i_odmiana_nazwy() -> None:
    assert jw.FUNKCJONALNOSCI.search("Zobacz wszystkie funkcjonalności")
    assert jw.LOGIN.search("Login albo adres e-mail")
    assert not jw.LOGIN.search("function Login({ onLoggedIn })")
    assert jw.ODMIANA_NAZWY.search("Materiały o pracy z Danaco Nexus")
    assert not jw.ODMIANA_NAZWY.search("Trzy plany Danaco Nexusa")
    assert jw.TYTUL_PORADNIKA.search("opisuje poradnik co Nexus robi sam, co po zatwierdzeniu")
    assert not jw.TYTUL_PORADNIKA.search("poradnik „Jak formułować polecenia”")


def test_kontrola_zrodel_pomija_komentarze_testy_i_bloki_kodu(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend/src/landing").mkdir(parents=True)
    (tmp_path / "services/nexus-api/content/portal/content-blog").mkdir(parents=True)
    (tmp_path / "frontend/src/landing/A.tsx").write_text(
        "// komentarz — z pauzą i sam\n"
        "/* blok\n — też */\n"
        'const t = "Piszesz — Nexus sam dobiera";\n'
        "const h = <h2>Pytania.</h2>;\n",
        encoding="utf-8",
    )
    (tmp_path / "frontend/src/landing/A.test.tsx").write_text('const t = "— sam";\n', encoding="utf-8")
    (tmp_path / "services/nexus-api/content/portal/content-blog/a.md").write_text(
        "```\n— sam\n```\n## Tytuł.\nZwykły – tekst\n", encoding="utf-8"
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)
    uwagi = jw.kontrola_zrodel()
    rodzaje = sorted(u.split(":")[0] for u in uwagi)
    assert rodzaje == sorted(
        ["pauza „—” zamiast „–”", "forma „sam”", "kropka na końcu nagłówka", "kropka na końcu nagłówka"]
    )
    assert all("A.test" not in u and "komentarz" not in u for u in uwagi)


def test_wyjatki_z_audytu_i_odsiew(tmp_path: Path, monkeypatch) -> None:
    zestawienie = tmp_path / "unikalne.json"
    zestawienie.write_text(
        json.dumps(
            [
                {"regula": "BRAK_KROPKI", "fragment": "x", "kontekst": "…"},
                {
                    "regula": "MORFOLOGIK_RULE_PL_PL",
                    "fragment": "Danaco",
                    "kontekst": "aplikacja Danaco Nexus",
                },
                {"regula": "MORFOLOGIK_RULE_PL_PL", "fragment": "dzwiek", "kontekst": "python (dzwiek)"},
                {
                    "regula": "PL_DWA_WYRAZY",
                    "fragment": "Centrum wiedzy",
                    "kontekst": "Portal / Centrum wiedzy",
                },
                {
                    "regula": "BRAK_PRZECINKA_KTORY",
                    "fragment": "poradnik które",
                    "kontekst": "podpowiada poradnik które wejście",
                },
            ]
        ),
        encoding="utf-8",
    )
    cel = tmp_path / "wyjatki.json"
    monkeypatch.setattr(jw, "WYJATKI", cel)
    jw.wyjatki_z_audytu(zestawienie)
    wyjatki = json.loads(cel.read_text(encoding="utf-8"))
    assert "Danaco" in wyjatki["slowa"] and "dzwiek" not in wyjatki["slowa"]

    def trafienie(regula: str, fragment: str, kontekst: str = "") -> dict:
        return {"regula": regula, "fragment": fragment, "kontekst": kontekst}

    assert jw.czy_wyjatek(trafienie("BRAK_KROPKI", "cokolwiek"), wyjatki)
    assert jw.czy_wyjatek(trafienie("MORFOLOGIK_RULE_PL_PL", "danaco"), wyjatki)
    assert not jw.czy_wyjatek(trafienie("MORFOLOGIK_RULE_PL_PL", "dzwiek"), wyjatki)
    assert jw.czy_wyjatek(trafienie("PL_DWA_WYRAZY", "Centrum wiedzy"), wyjatki)
    assert not jw.czy_wyjatek(
        trafienie("BRAK_PRZECINKA_KTORY", "poradnik które", "poradnik które wejście"), wyjatki
    )


def test_porcje_dziela_po_akapitach_z_zachowaniem_przesuniec() -> None:
    tekst = "\n".join(["a" * 60] * 5)
    wynik = jw.porcje(tekst, limit=130)
    assert [start for start, _ in wynik] == [0, 122, 244][: len(wynik)]
    assert "\n".join(k for _, k in wynik).count("a" * 60) == 5


def test_zamien_kreski_liczy_i_zapisuje_tylko_tekst_dla_klienta(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend/src/portal").mkdir(parents=True)
    (tmp_path / "services/nexus-api/content/portal/content-blog").mkdir(parents=True)
    zrodlo = (
        "// komentarz — zostaje\n"
        'const a = "Jedno — drugie"; // ogon — zostaje\n'
        "/* blok\n"
        " — zostaje */\n"
        'const b = "Trzecie — czwarte — piąte";\n'
        'const url = "https://x.pl/a"; // zwykły\n'
    )
    (tmp_path / "frontend/src/portal/A.ts").write_text(zrodlo, encoding="utf-8")
    (tmp_path / "services/nexus-api/content/portal/content-blog/a.md").write_text(
        "Tekst — z pauzą\n```\nkod — zostaje\n```\nKoniec — tu\n", encoding="utf-8"
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)

    wynik = jw.zamien_kreski(zastosuj=False)
    assert wynik == {"frontend/src/portal/A.ts": 3, "services/nexus-api/content/portal/content-blog/a.md": 2}
    assert (tmp_path / "frontend/src/portal/A.ts").read_text(encoding="utf-8") == zrodlo  # próba nie zapisuje

    jw.zamien_kreski(zastosuj=True)
    assert (tmp_path / "frontend/src/portal/A.ts").read_text(encoding="utf-8") == (
        "// komentarz — zostaje\n"
        'const a = "Jedno – drugie"; // ogon — zostaje\n'
        "/* blok\n"
        " — zostaje */\n"
        'const b = "Trzecie – czwarte – piąte";\n'
        'const url = "https://x.pl/a"; // zwykły\n'
    )
    assert (tmp_path / "services/nexus-api/content/portal/content-blog/a.md").read_text(encoding="utf-8") == (
        "Tekst – z pauzą\n```\nkod — zostaje\n```\nKoniec – tu\n"
    )
    assert jw.zamien_kreski(zastosuj=False) == {}


def test_zamien_kreski_z_lista_plikow_dotyka_tylko_ich(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend/src/portal").mkdir(parents=True)
    (tmp_path / "frontend/src/portal/A.ts").write_text('const a = "x — y";\n', encoding="utf-8")
    (tmp_path / "frontend/src/portal/B.ts").write_text('const b = "x — y";\n', encoding="utf-8")
    monkeypatch.setattr(jw, "REPO", tmp_path)

    wynik = jw.zamien_kreski(zastosuj=True, tylko=[Path("frontend/src/portal/A.ts")])
    assert wynik == {"frontend/src/portal/A.ts": 1}
    assert "–" in (tmp_path / "frontend/src/portal/A.ts").read_text(encoding="utf-8")
    assert "—" in (tmp_path / "frontend/src/portal/B.ts").read_text(encoding="utf-8")


def test_komentarze_jsx_nie_sa_tekstem_dla_klienta(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend/src/landing").mkdir(parents=True)
    (tmp_path / "frontend/src/landing/A.tsx").write_text(
        "<p>{/* sam — w tej linii */} Tekst</p>\n"
        "{/* wielowierszowy sam\n"
        "   — też */}\n"
        "<p>Nexus sam pracuje</p>\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)
    uwagi = jw.kontrola_zrodel()
    assert [u.split(":")[0] for u in uwagi] == ["forma „sam”"]
    assert "A.tsx:4" in uwagi[0]



def test_wiersz_z_pogrubieniem_markdown_jest_tekstem_dla_klienta(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend/src/portal").mkdir(parents=True)
    (tmp_path / "frontend/src/portal/B.ts").write_text(
        "/**\n"
        " * sam — komentarz dokumentacyjny\n"
        " */\n"
        "const t = `\n"
        "**Usługodawca** — to Ty sam decydujesz\n"
        "`;\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)
    uwagi = jw.kontrola_zrodel()
    assert uwagi and all("B.ts:5" in u for u in uwagi)
    assert {u.split(":")[0] for u in uwagi} >= {"forma „sam”"}

HTML_STRONY = """<!doctype html><html><head><title>Tytuł poza rootem</title></head><body>
<script type="application/ld+json">{"name":"Skrypt poza tekstem"}</script>
<div id="root"><header><nav><a href="/a">Cennik</a><a href="/b">Blog</a></nav></header>
<main><h1>Nagłówek strony</h1>
<p>Zdanie z <a href="/x">odsyłaczem</a>, <strong>pogrubieniem</strong>.</p>
<style>.a{color:red}</style><script>var x = "Kod";</script>
<div hidden>Ukryte</div>
<ul class="flex"><li><span>Pierwszy</span></li><li><span>Drugi</span></li></ul>
<span class="block">Osobny</span><span class="block">blok</span>
<img alt="Opis obrazu" src="a.png"><br>Po łamaniu</main></div>
<div>Poza rootem</div></body></html>"""


def test_tekst_widoczny_bierze_tylko_root_bez_skryptow_i_ukrytych() -> None:
    akapity = lt.tekst_widoczny(HTML_STRONY).split("\n\n")
    assert akapity == [
        "Cennik Blog",
        "Nagłówek strony",
        "Zdanie z odsyłaczem, pogrubieniem.",
        "Pierwszy",
        "Drugi",
        "Osobny",
        "blok",
        "Po łamaniu",
    ]


def test_sasiednie_elementy_wbudowane_dostaja_spacje_tylko_miedzy_literami() -> None:
    html = '<div id="root"><p><a>Załóż konto</a><a>Wypróbuj</a>.<b>tak</b>,</p></div>'
    assert lt.tekst_widoczny(html) == "Załóż konto Wypróbuj.tak,"


def test_adres_strony_z_katalogu_prerenderu(tmp_path: Path) -> None:
    (tmp_path / "portal" / "cennik").mkdir(parents=True)
    assert lt.adres_strony(tmp_path, tmp_path / "index.html") == "/"
    assert lt.adres_strony(tmp_path, tmp_path / "portal" / "cennik" / "index.html") == "/portal/cennik"


WYJATKI_LT = {
    "reguly_pomijane": [{"regula": "BRAK_KROPKI", "powod": "etykiety"}],
    "reguly_w_etykietach": [{"regula": "UPPERCASE_SENTENCE_START", "maks_slow": 3, "powod": "znaczniki"}],
    "slowa": [
        {"slowo": "Danaco", "powod": "marka"},
        {"slowo": "CalDAV", "powod": "protokół"},
    ],
    "trafienia_poprawne": [
        {"regula": "KLIKNAC_W_NA", "fragment": "Kliknij na", "powod": "nazwa narzędzia"},
        {"regula": "BRAK_ZNAKU_ZAPYTANIA", "fragment": ".", "kontekst": "nie robi", "powod": "nagłówek"},
    ],
    "zawsze_bledy_kontekst": [{"kontekst": "Kliknij na sam", "powod": "błąd mimo wpisu"}],
}


def _wyjatki(tmp_path: Path, dane: dict) -> dict:
    plik = tmp_path / "wyjatki.json"
    plik.write_text(json.dumps(dane, ensure_ascii=False), encoding="utf-8")
    return lt.wczytaj_wyjatki(plik)


def _t(regula: str, fragment: str, kontekst: str = "", **reszta) -> dict:
    return {"regula": regula, "fragment": fragment, "kontekst": kontekst, **reszta}


def test_odsiew_regul_slow_i_trafien_poprawnych(tmp_path: Path) -> None:
    w = _wyjatki(tmp_path, WYJATKI_LT)
    assert lt.czy_wyjatek(_t("BRAK_KROPKI", "x"), w)
    assert lt.czy_wyjatek(_t("MORFOLOGIK_RULE_PL_PL", "danaco"), w)
    assert lt.czy_wyjatek(_t("NIETYPOWA_KOMBINACJA_DUZYCH_I_MALYCH_LITER", "CalDAV"), w)
    assert not lt.czy_wyjatek(_t("MORFOLOGIK_RULE_PL_PL", "literuwka"), w)
    assert lt.czy_wyjatek(_t("KLIKNAC_W_NA", "Kliknij na", "Kliknij na stronie"), w)
    assert not lt.czy_wyjatek(_t("KLIKNAC_W_NA", "Kliknij na", "Kliknij na sam"), w)
    assert lt.czy_wyjatek(_t("BRAK_ZNAKU_ZAPYTANIA", ".", "Czego serwer nie robi."), w)
    assert not lt.czy_wyjatek(_t("BRAK_ZNAKU_ZAPYTANIA", ".", "Inne zdanie."), w)


def test_regula_dla_etykiet_dziala_tylko_na_poczatku_krotkiego_akapitu(tmp_path: Path) -> None:
    w = _wyjatki(tmp_path, WYJATKI_LT)
    regula = "UPPERCASE_SENTENCE_START"
    assert lt.czy_wyjatek(_t(regula, "konto", poczatek_akapitu=True, slow_w_akapicie=2), w)
    assert not lt.czy_wyjatek(_t(regula, "konto", poczatek_akapitu=True, slow_w_akapicie=9), w)
    assert not lt.czy_wyjatek(_t(regula, "konto", poczatek_akapitu=False, slow_w_akapicie=2), w)


def test_wyjatek_bez_uzasadnienia_jest_odrzucany(tmp_path: Path) -> None:
    import pytest

    with pytest.raises(ValueError, match="bez uzasadnienia"):
        _wyjatki(tmp_path, {"slowa": [{"slowo": "X"}]})


def _atrapa_lt(monkeypatch, odpowiedzi: list[dict] | None = None, blad: bool = False) -> list[str]:
    wyslane: list[str] = []

    def zapytaj(adres: str, tekst: str) -> dict:
        if blad:
            raise lt.UsługaNiedostępna("atrapa")
        wyslane.append(tekst)
        return {"matches": [m for m in (odpowiedzi or []) if m["fragment"] in tekst]}

    monkeypatch.setattr(lt, "zapytaj", zapytaj)
    return wyslane


def _trafienie(tekst: str, fragment: str, regula: str = "MORFOLOGIK_RULE_PL_PL") -> dict:
    return {
        "fragment": fragment,
        "offset": tekst.index(fragment),
        "length": len(fragment),
        "message": "Możliwa literówka",
        "rule": {"id": regula},
        "context": {"text": tekst},
    }


def _strona(katalog: Path, sciezka: str, tekst: str) -> None:
    plik = katalog / sciezka / "index.html"
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text(f'<html><body><div id="root"><p>{tekst}</p></div></body></html>', encoding="utf-8")


def test_main_kody_wyjscia_i_format_wyniku(tmp_path: Path, monkeypatch, capsys) -> None:
    katalog = tmp_path / "prerender"
    _strona(katalog, "portal/cennik", "Danaco ma literuwka w tekście")
    _strona(katalog, ".", "Poprawny tekst")
    wyjatki = tmp_path / "w.json"
    wyjatki.write_text(json.dumps(WYJATKI_LT, ensure_ascii=False), encoding="utf-8")
    argumenty = [
        "--katalog",
        str(katalog),
        "--adres",
        "http://x",
        "--wyjatki",
        str(wyjatki),
        "--rownolegle",
        "2",
    ]

    tekst = "Danaco ma literuwka w tekście"
    wyslane = _atrapa_lt(monkeypatch, [_trafienie(tekst, "Danaco"), _trafienie(tekst, "literuwka")])
    assert lt.main(argumenty) == 1
    wyjscie = capsys.readouterr().out.splitlines()
    assert wyjscie[0].startswith("/portal/cennik: MORFOLOGIK_RULE_PL_PL: „literuwka”")
    assert wyjscie[-1] == "LanguageTool: 2 adresów, błędów po odsiewie: 1"
    assert len(wyslane) == 2

    _atrapa_lt(monkeypatch, [_trafienie(tekst, "Danaco")])
    assert lt.main(argumenty) == 0

    _atrapa_lt(monkeypatch, blad=True)
    assert lt.main(argumenty) == 2
    assert "niedostępny" in capsys.readouterr().err


def test_main_bledne_wywolanie_daje_kod_2(tmp_path: Path, capsys) -> None:
    wyjatki = tmp_path / "w.json"
    wyjatki.write_text("{}", encoding="utf-8")
    assert lt.main(["--katalog", str(tmp_path / "brak"), "--wyjatki", str(wyjatki)]) == 2
    (tmp_path / "pusty").mkdir()
    assert lt.main(["--katalog", str(tmp_path / "pusty"), "--wyjatki", str(wyjatki)]) == 2
    assert "brak plików index.html" in capsys.readouterr().err


def test_plik_wyjatkow_z_repozytorium_ma_uzasadnienia_i_poprawny_format() -> None:
    plik = SKRYPT_LT.with_name("languagetool_exceptions.json")
    wyjatki = lt.wczytaj_wyjatki(plik)
    assert wyjatki["reguly"] and wyjatki["slowa"] and wyjatki["poprawne"]


def test_wielowierszowy_komentarz_html_nie_jest_tekstem_dla_klienta(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / "frontend").mkdir()
    (tmp_path / "frontend/index.html").write_text(
        "<title>Tytuł – ok</title>\n<!-- komentarz — sam\n  dalej — sam -->\n<p>Tekst — z pauzą</p>\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)
    uwagi = jw.kontrola_zrodel()
    assert [u.split(":")[0] for u in uwagi] == ["pauza „—” zamiast „–”"]
    assert "index.html:4" in uwagi[0]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
