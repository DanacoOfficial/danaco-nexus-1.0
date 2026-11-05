"""Instrukcje programów serwera (skille): narzędzie ``program_instrukcja`` i generator indeksu.

Agent ma w instrukcji systemowej tylko zwięzły indeks programów; pełną instrukcję programu
(``catalog/skills/<id>/SKILL.md``, a na żądanie plik z ``references/``) dociąga narzędziem dopiero
wtedy, gdy chce programu użyć. Narzędzie czyta pliki z dysku serwera na polecenie modelu, więc
testy pilnują przede wszystkim granicy: tylko pliki .md z katalogu skilla, bez wyjścia wyżej
ani przez ``..``, ani przez dowiązanie, i bez instrukcji programów ukrytych przed agentem.
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from types import ModuleType

import pytest

from nexus import programy_serwera
from nexus.config import KATALOG_PLATFORMY
from nexus.tools.base import ToolError, ToolResult, registry

REPO = Path(__file__).resolve().parents[2]


def _instrukcja(**argumenty: object) -> ToolResult:
    narzedzie = registry.get("program_instrukcja")
    return narzedzie.handler(None, narzedzie.parse(argumenty))  # type: ignore[arg-type]


def _skill(katalog: Path, id_: str, tresc: str = "", opis: str = "") -> Path:
    sciezka = katalog / id_
    sciezka.mkdir(parents=True)
    naglowek = f"---\nname: {id_}\ndescription: {opis or f'Program {id_}.'}\n---\n"
    (sciezka / "SKILL.md").write_text(naglowek + (tresc or f"# {id_}\n"), encoding="utf-8")
    return sciezka


@pytest.fixture
def skille(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    katalog = tmp_path / "skille"
    darktable = _skill(katalog, "darktable", "# darktable\nWywołanie: darktable-cli wejscie.raw wynik.jpg\n")
    (darktable / "references").mkdir()
    (darktable / "references" / "style.md").write_text("# Style\n", encoding="utf-8")
    (darktable / "references" / "przyklad.html").write_text("<p>x</p>", encoding="utf-8")
    (darktable / "scripts").mkdir()
    (darktable / "scripts" / "wsadowo.sh").write_text("#!/bin/sh\n", encoding="utf-8")
    (darktable / "proby").mkdir()
    (darktable / "proby" / "notatka.md").write_text("próba\n", encoding="utf-8")
    _skill(katalog, "magick")
    _skill(katalog, "claude", "# silnik\n")
    (katalog / "indeks.json").write_text(
        json.dumps(
            {"skille": {"darktable": {"dziedzina": "grafika"}}, "polecenia": {"darktable-cli": "darktable"}}
        ),
        encoding="utf-8",
    )
    # Plik poza katalogiem skilli, do którego prowadzą próby wyjścia.
    (tmp_path / "sekret.md").write_text("tajne\n", encoding="utf-8")
    monkeypatch.setattr(programy_serwera, "SKILLE", katalog)
    return katalog


def test_narzedzie_jest_w_rejestrze_agenta() -> None:
    assert "program_instrukcja" in registry.agent_names()


def test_znany_skill_po_nazwie_programu_i_po_id(skille: Path) -> None:
    wynik = _instrukcja(nazwa="darktable-cli")
    assert wynik.data["instrukcja"] == "darktable"
    assert wynik.data["plik"] == "SKILL.md"
    assert "darktable-cli wejscie.raw" in wynik.data["tresc"]
    # Tylko pliki .md, bez próbek autora; skrypty pełną ścieżką do run_program.
    assert wynik.data["dodatkowe"] == ["references/style.md"]
    assert wynik.data["skrypty"] == [f"{skille / 'darktable'}/scripts/wsadowo.sh"]
    assert _instrukcja(nazwa="darktable").data["instrukcja"] == "darktable"
    # Katalog skilla bez wpisu w indeksie odpowiada programowi o tej samej nazwie.
    assert _instrukcja(nazwa="magick").data["instrukcja"] == "magick"


def test_plik_z_references(skille: Path) -> None:
    for plik in ("references/style.md", "style.md"):
        wynik = _instrukcja(nazwa="darktable-cli", plik=plik)
        assert wynik.data["plik"] == "references/style.md" and wynik.data["tresc"] == "# Style\n"


def test_nieznany_skill_podpowiada_podobne(skille: Path) -> None:
    with pytest.raises(ToolError, match="Nie ma instrukcji programu „magik”.*Podobne: magick"):
        _instrukcja(nazwa="magik")


@pytest.mark.parametrize(
    "argumenty",
    [
        {"nazwa": "../sekret"},
        {"nazwa": "../../etc/passwd"},
        {"nazwa": "darktable", "plik": "../../sekret.md"},
        {"nazwa": "darktable", "plik": "references/../../magick/SKILL.md"},
        {"nazwa": "darktable", "plik": "/etc/passwd.md"},
        {"nazwa": "darktable", "plik": "references\\..\\SKILL.md"},
        {"nazwa": "darktable", "plik": "references/przyklad.html"},
        {"nazwa": "darktable", "plik": "scripts/wsadowo.sh"},
        {"nazwa": "darktable", "plik": "references/brak.md"},
    ],
)
def test_proba_wyjscia_poza_katalog_skilla_albo_nie_md(skille: Path, argumenty: dict[str, str]) -> None:
    with pytest.raises(ToolError):
        _instrukcja(**argumenty)


def test_dowiazanie_poza_katalog_skilla_nie_przechodzi(skille: Path, tmp_path: Path) -> None:
    (skille / "darktable" / "references" / "zewnetrzny.md").symlink_to(tmp_path / "sekret.md")
    with pytest.raises(ToolError):
        _instrukcja(nazwa="darktable", plik="references/zewnetrzny.md")
    assert "references/zewnetrzny.md" not in _instrukcja(nazwa="darktable").data["dodatkowe"]


def test_katalog_skilla_dowiazaniem_poza_korzen_nie_przechodzi(skille: Path, tmp_path: Path) -> None:
    obcy = _skill(tmp_path / "obce", "wyciek", "# spoza katalogu skilli\n")
    (skille / "wyciek").symlink_to(obcy)
    indeks = json.loads((skille / "indeks.json").read_text(encoding="utf-8"))
    indeks["polecenia"]["wyciek-cli"] = "wyciek"
    (skille / "indeks.json").write_text(json.dumps(indeks), encoding="utf-8")
    # Ani po id (nazwa katalogu), ani po poleceniu z indeks.json; indeks instrukcji go nie zna.
    for nazwa in ("wyciek", "wyciek-cli"):
        with pytest.raises(ToolError, match="Nie ma instrukcji"):
            _instrukcja(nazwa=nazwa)
    instrukcje = programy_serwera.skille()
    assert instrukcje is not None and instrukcje.id_programu("wyciek-cli") == ""


def test_znak_nul_to_blad_narzedzia(skille: Path) -> None:
    with pytest.raises(ToolError, match="NUL"):
        _instrukcja(nazwa="darktable", plik="references/style.md\x00.md")
    with pytest.raises(ToolError, match="NUL"):
        _instrukcja(nazwa="dark\x00table")


def test_instrukcja_programu_ukrytego_przed_agentem_nie_wychodzi(skille: Path) -> None:
    with pytest.raises(ToolError, match="Nie ma instrukcji"):
        _instrukcja(nazwa="claude")
    # Podpowiedzi nie zdradzają ani ukrytego skilla, ani poleceń, które na niego wskazują.
    indeks = json.loads((skille / "indeks.json").read_text(encoding="utf-8"))
    indeks["polecenia"]["claude-kod"] = "claude"
    (skille / "indeks.json").write_text(json.dumps(indeks), encoding="utf-8")
    for nazwa in ("claud", "claude-ko"):
        with pytest.raises(ToolError) as blad:
            _instrukcja(nazwa=nazwa)
        assert "claude" not in str(blad.value).split("„")[1].split("”", 1)[1]
    with pytest.raises(ToolError, match="Nie ma instrukcji"):
        _instrukcja(nazwa="claude-kod")


def test_dluga_instrukcja_w_czesciach(skille: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus.tools import programy

    monkeypatch.setattr(programy, "MAX_INSTRUKCJI", 50)
    pierwsza = _instrukcja(nazwa="darktable")
    assert len(pierwsza.data["tresc"]) == 50 and "od = 50" in pierwsza.data["ucieto"]
    druga = _instrukcja(nazwa="darktable", od=50)
    assert druga.data["tresc"] == (skille / "darktable" / "SKILL.md").read_text(encoding="utf-8")[50:100]


def _rejestr_darktable(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    rejestr = tmp_path / "rejestr"
    rejestr.mkdir()
    program = tmp_path / "darktable-cli"
    program.write_text("#!/bin/sh\n", encoding="utf-8")
    wpisy = [
        {
            "command": "darktable-cli",
            "path": str(program),
            "category": "obraz",
            "short_description": "Wywołuje RAW bez okna.",
            "purpose": "RAW.",
            "detailed_description": "Do czego: wywoływanie RAW.\nPułapki:\n- styl z XMP.",
            "invocation": "darktable-cli wejscie.raw wynik.jpg",
        }
    ]
    (rejestr / "obraz.json").write_text(json.dumps({"tools": wpisy}), encoding="utf-8")
    monkeypatch.setattr(programy_serwera, "REJESTR", rejestr)
    return rejestr


def test_opis_programu_to_opis_szczegolowy_wywolanie_i_skill(
    skille: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _rejestr_darktable(tmp_path, monkeypatch)
    wynik = _instrukcja(nazwa="darktable-cli")
    assert wynik.data["program"] == "darktable-cli" and wynik.data["dziedzina"] == "obraz"
    assert wynik.data["opis_szczegolowy"].startswith("Do czego: wywoływanie RAW.")
    assert wynik.data["wywolanie"] == "darktable-cli wejscie.raw wynik.jpg"
    assert wynik.data["instrukcja"] == "darktable" and "darktable-cli wejscie.raw" in wynik.data["tresc"]
    # Plik dodatkowy instrukcji to tylko on — bez powtarzania opisu programu.
    dodatkowy = _instrukcja(nazwa="darktable-cli", plik="references/style.md")
    assert dodatkowy.data["tresc"] == "# Style\n" and "opis_szczegolowy" not in dodatkowy.data


def test_instrukcja_wspolna_po_id_przypomina_o_opisie_programu(
    skille: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _rejestr_darktable(tmp_path, monkeypatch)
    wynik = _instrukcja(nazwa="darktable")
    assert wynik.data["instrukcja"] == "darktable" and "program" not in wynik.data
    assert "po jego nazwie" in wynik.data["uwaga"]


def test_bez_katalogu_skilli_czytelny_komunikat(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(programy_serwera, "SKILLE", tmp_path / "nie-ma")
    monkeypatch.setattr(programy_serwera, "REJESTR", tmp_path / "rejestr-nie-ma")
    with pytest.raises(ToolError, match="Instrukcji programów nie ma jeszcze na tym serwerze"):
        _instrukcja(nazwa="magick")
    # Program z rejestru bez skilla: opis szczegółowy i tak przychodzi.
    _rejestr_darktable(tmp_path, monkeypatch)
    wynik = _instrukcja(nazwa="darktable-cli")
    assert wynik.data["opis_szczegolowy"] and wynik.data["instrukcja"] == ""


# --- generator indeksu (platforma/kontrole/indeks-skilli.py) --------------------------------------------


def _generator() -> ModuleType:
    sciezka = KATALOG_PLATFORMY / "kontrole" / "indeks-skilli.py"
    spec = importlib.util.spec_from_file_location("indeks_skilli", sciezka)
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def test_generator_buduje_indeks_z_listy_i_uwag_autorow(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    katalog = tmp_path / "skille"
    _skill(katalog, "node", "npm install, npx vite\n", "Node.js 24: JavaScript poza przeglądarką.")
    _skill(katalog, "ffmpeg-9", "ffmpeg -i wejscie.mp4, parametry: ffprobe wejscie.mp4\n")
    _skill(katalog, "postgresql", "psql i pg_dump\n")
    _skill(katalog, "python-3.12-3.13")
    (katalog / "comfyui").mkdir()  # skill w przygotowaniu: katalog bez SKILL.md
    (katalog / "lista.tsv").write_text(
        "id\tdzial\tkatalog\tpolecenia\n"
        "node\tjezyk-javascript\tkod/node\tnode\n"
        "npm\tjezyk-javascript\t\tnpm\n"
        "ffmpeg-9\tmedia-wideo\twideo/ffmpeg-9\trvm ffmpeg ffprobe\n"
        "postgresql\tdane\tuslugi/postgresql\tpsql pg_dump pg_ctl initdb pg_waldump\n"
        "comfyui\tmedia-wideo\tobraz/comfyui\tcomfyui\n"
        "python-3.12-/-3.13\tuzupelnienie\t\tpython-3.12-/-3.13\n",
        encoding="utf-8",
    )
    (katalog / "stan-01.tsv").write_text(
        "node\t100\t100\t12\tobejmuje tez npx (ten sam pakiet)\n"
        "npm\t0\t0\t0\tscalony z node, patrz node/SKILL.md\n",
        encoding="utf-8",
    )
    generator = _generator()
    assert generator.main(["--skille", str(katalog)]) == 0
    bledy = capsys.readouterr().err
    indeks = json.loads((katalog / "indeks.json").read_text(encoding="utf-8"))

    assert indeks["polecenia"]["npm"] == indeks["polecenia"]["npx"] == "node"
    assert indeks["skille"]["node"]["dziedzina"] == "kod"
    assert indeks["skille"]["node"]["opis"] == "Node.js 24: JavaScript poza przeglądarką."
    # Katalog uslugi/ nowego układu to dziedzina „serwery”; pakiet poleceń bez kontroli treści.
    assert indeks["skille"]["postgresql"]["dziedzina"] == "serwery"
    assert indeks["polecenia"]["pg_waldump"] == "postgresql"
    # Pomyłka listy (rvm w wierszu ffmpeg-9, a skill o nim nie mówi) nie trafia do indeksu.
    assert "rvm" not in indeks["polecenia"] and indeks["polecenia"]["ffprobe"] == "ffmpeg-9"
    assert "rvm z listy, ale skill o nim nie mówi" in bledy
    assert "comfyui: skill w przygotowaniu" in bledy
    # Zapis z listy „python-3.12-/-3.13” spotyka się z katalogiem „python-3.12-3.13”.
    assert indeks["polecenia"]["python-3.12-3.13"] == "python-3.12-3.13"

    # Kontrola aktualności: zgodny — 0, po zmianie listy — 1 i bez zapisu.
    assert generator.main(["--skille", str(katalog), "--sprawdz"]) == 0
    with (katalog / "lista.tsv").open("a", encoding="utf-8") as lista:
        lista.write("magick\tmedia-grafika\tgrafika/magick\tmagick\n")
    _skill(katalog, "magick")
    przed = (katalog / "indeks.json").read_text(encoding="utf-8")
    assert generator.main(["--skille", str(katalog), "--sprawdz"]) == 1
    assert (katalog / "indeks.json").read_text(encoding="utf-8") == przed

    # Nexus czyta indeks: polecenie rejestru → skill, także w zapisie rejestru.
    monkeypatch.setattr(programy_serwera, "SKILLE", katalog)
    instrukcje = programy_serwera.skille()
    assert instrukcje is not None
    assert instrukcje.id_programu("python 3.12 / 3.13") == "python-3.12-3.13"
    assert instrukcje.id_programu("npx") == "node" and instrukcje.id_programu("psql") == "postgresql"
    assert _instrukcja(nazwa="npm").data["instrukcja"] == "node"


def test_generator_nie_dzieli_nazw_z_odstepem(tmp_path: Path) -> None:
    """Rejestr ma nazwy z dopiskiem w nawiasie i wielowyrazowe — lista rozdziela polecenia spacją.

    Wcześniej „platnosci-pl (npm)” rozpadało się na „platnosci-pl” i „(npm)”, a „(npm)” trafiało
    do indeksu jako „npm” — skill operatorów płatności przejmował polecenie npm od skilla node.
    """
    generator = _generator()
    znane = {programy_serwera.klucz_polecenia(nazwa) for nazwa in ("mix credo", "elixir", "expert")}
    assert generator.polecenia_wiersza("platnosci-pl (npm) platnosci-pl (php)") == [
        "platnosci-pl (npm)",
        "platnosci-pl (php)",
    ]
    assert generator.polecenia_wiersza("comfyui (wezly P2)") == ["comfyui (wezly P2)"]
    assert generator.polecenia_wiersza("elixir mix credo expert", znane) == ["elixir", "mix credo", "expert"]
    # Bez rejestru słowa zostają osobno — sklejanie tylko według znanych poleceń.
    assert generator.polecenia_wiersza("elixir mix credo") == ["elixir", "mix", "credo"]

    katalog = tmp_path / "skille"
    _skill(katalog, "node", "npm install\n")
    _skill(katalog, "platnosci-pl-biblioteki", "pnpm add w projekcie\n")
    _skill(katalog, "elixir", "mix credo --strict\n")
    (katalog / "lista.tsv").write_text(
        "id\tdzial\tkatalog\tpolecenia\n"
        "node\tkod\tkod/node\tnode npm\n"
        "platnosci-pl-biblioteki\tweb\tzasoby/web-biblioteki\tplatnosci-pl (npm) platnosci-pl (php)\n"
        "elixir\tkod\tkod/elixir\telixir mix credo expert\n",
        encoding="utf-8",
    )
    lista = generator.wczytaj_liste(katalog / "lista.tsv")
    indeks, _ostrzezenia = generator.zbuduj(katalog, lista, {}, znane)
    polecenia = indeks["polecenia"]
    assert polecenia["npm"] == "node"
    assert polecenia["platnosci-pl-npm"] == polecenia["platnosci-pl-php"] == "platnosci-pl-biblioteki"
    assert polecenia["mix-credo"] == "elixir"
    assert not {"platnosci-pl", "mix", "credo"} & polecenia.keys()


def test_zapis_indeksu_zachowuje_prawa_istniejacego_pliku(tmp_path: Path) -> None:
    """Przebudowa ``indeks.json`` nie odbiera kontom zapisu: prawa istniejącego pliku zostają."""
    plik = tmp_path / "indeks.json"
    plik.write_text("{}\n", encoding="utf-8")
    plik.chmod(0o664)
    _generator().zapisz_atomowo(plik, '{"wersja": 1}\n')
    assert plik.read_text(encoding="utf-8") == '{"wersja": 1}\n'
    assert plik.stat().st_mode & 0o777 == 0o664
    nowy = tmp_path / "nowy.json"
    _generator().zapisz_atomowo(nowy, "{}\n")
    assert nowy.stat().st_mode & 0o777 == 0o644
    assert not [wpis for wpis in tmp_path.iterdir() if wpis.name.startswith(".")]
