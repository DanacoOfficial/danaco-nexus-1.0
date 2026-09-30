"""Bramka języka tekstów witryny (``deploy/seo/jezyk_witryny.py``, karta 6.7)."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

SKRYPT = Path(__file__).resolve().parents[2] / "deploy" / "seo" / "jezyk_witryny.py"
_spec = importlib.util.spec_from_file_location("jezyk_witryny", SKRYPT)
assert _spec and _spec.loader
jw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(jw)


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
    (tmp_path / "docs/portal/tresci-blog").mkdir(parents=True)
    (tmp_path / "frontend/src/landing/A.tsx").write_text(
        "// komentarz — z pauzą i sam\n"
        "/* blok\n — też */\n"
        'const t = "Piszesz — Nexus sam dobiera";\n'
        "const h = <h2>Pytania.</h2>;\n",
        encoding="utf-8",
    )
    (tmp_path / "frontend/src/landing/A.test.tsx").write_text('const t = "— sam";\n', encoding="utf-8")
    (tmp_path / "docs/portal/tresci-blog/a.md").write_text(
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
    (tmp_path / "docs/portal/tresci-blog").mkdir(parents=True)
    zrodlo = (
        "// komentarz — zostaje\n"
        'const a = "Jedno — drugie"; // ogon — zostaje\n'
        "/* blok\n"
        " — zostaje */\n"
        'const b = "Trzecie — czwarte — piąte";\n'
        'const url = "https://x.pl/a"; // zwykły\n'
    )
    (tmp_path / "frontend/src/portal/A.ts").write_text(zrodlo, encoding="utf-8")
    (tmp_path / "docs/portal/tresci-blog/a.md").write_text(
        "Tekst — z pauzą\n```\nkod — zostaje\n```\nKoniec — tu\n", encoding="utf-8"
    )
    monkeypatch.setattr(jw, "REPO", tmp_path)

    wynik = jw.zamien_kreski(zastosuj=False)
    assert wynik == {"frontend/src/portal/A.ts": 3, "docs/portal/tresci-blog/a.md": 2}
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
    assert (tmp_path / "docs/portal/tresci-blog/a.md").read_text(encoding="utf-8") == (
        "Tekst – z pauzą\n```\nkod — zostaje\n```\nKoniec – tu\n"
    )
    assert jw.zamien_kreski(zastosuj=False) == {}
