"""Narzędzia na programach serwera z 24 września 2026: generowanie, wykończenie, diagramy.

Modele obrazu, muzyki i głosu liczą na procesorze minutami, więc testy ich nie uruchamiają.
Sprawdzają to, co decyduje o poprawności: że wybory z rozmowy trafiają do polecenia, że
wynik z modelu o licencji niekomercyjnej nie dociera do użytkownika, że raport z uwagami
(kod wyjścia 2) nie jest błędem i że kolejka ciężkich modeli naprawdę trzyma jeden naraz.
Diagramy i wycinanie ciszy trwają sekundy — te idą na prawdziwych programach.
"""

from __future__ import annotations

import fcntl
import json
import os
import subprocess
import time
from pathlib import Path

import pymupdf
import pytest
from conftest import ToolHarness, requires_program
from PIL import Image

from nexus.agent import piaskownica
from nexus.tools import common
from nexus.tools.base import ToolCancelled, ToolError, registry
from nexus.tools.common import bezpieczna_nazwa, ciezki_model
from nexus.tools.generowanie import licencja_komercyjna, wymiary_obrazu

NARZEDZIA = (
    "generate_image",
    "generate_music",
    "voice_over",
    "master_audio",
    "print_ready_pdf",
    "render_diagram",
    "cut_silence",
)
PIPER = "glos Piper pl_PL: dostrojony z glosu lessac — licencja wyklucza uzycie komercyjne"


def wywolaj(harness: ToolHarness, nazwa: str, /, **argumenty: object):  # type: ignore[no-untyped-def]
    narzedzie = registry.get(nazwa)
    return narzedzie.handler(harness.context(), narzedzie.parse(argumenty))


def _udawaj_programy(monkeypatch: pytest.MonkeyPatch, modul: str) -> None:
    monkeypatch.setattr(f"nexus.tools.{modul}.shutil.which", lambda nazwa: f"/udawane/{nazwa}")


def _odpowiedz(arguments: list[str], stdout: str = "") -> subprocess.CompletedProcess[str]:
    return subprocess.CompletedProcess(arguments, 0, stdout, "")


def _ffprobe(arguments: list[str], sekundy: str = "12.5") -> subprocess.CompletedProcess[str] | None:
    """Odpowiedź ffprobe z długością nagrania; ``None`` dla innych programów."""
    return _odpowiedz(arguments, f"{sekundy}\n") if arguments[0] == "ffprobe" else None


def test_narzedzia_sa_w_rejestrze() -> None:
    assert set(NARZEDZIA) <= set(registry.names())


@pytest.mark.parametrize(
    ("licencja", "wolno"),
    [
        ("Apache-2.0", True),
        ("MIT (ACE-Step 1.5) — autorzy prosza o ujawnienie udzialu AI", True),
        ("MIT (Chatterbox, znak wodny Perth)", True),
        (PIPER, False),
        ("CC-BY-NC 4.0", False),
        ("sai-nc-community", False),
        ("", False),
    ],
)
def test_licencja_wag_decyduje_o_wydaniu_wyniku(licencja: str, wolno: bool) -> None:
    assert licencja_komercyjna(licencja) is wolno


@pytest.mark.parametrize(
    ("kadr", "rozmiar", "wymiary"),
    [("1:1", "szkic", (512, 512)), ("9:16", "standard", (432, 768)), ("16:9", "duzy", (1024, 576))],
)
def test_wymiary_obrazu_z_kadru_i_rozmiaru(kadr: str, rozmiar: str, wymiary: tuple[int, int]) -> None:
    assert wymiary_obrazu(kadr, rozmiar) == wymiary
    assert all(bok % 16 == 0 for bok in wymiary)


def test_nazwa_pliku_nie_wychodzi_z_katalogu() -> None:
    assert bezpieczna_nazwa("../../etc/passwd", "obraz") == "etc_passwd"
    assert bezpieczna_nazwa("Plakat — wersja 2", "obraz") == "Plakat _ wersja 2"
    assert bezpieczna_nazwa("../", "obraz") == "obraz"


# --- obraz ---------------------------------------------------------------------------------------


def _generator_obrazu(zapis: list[list[str]], licencja: str = "Apache-2.0"):  # type: ignore[no-untyped-def]
    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        zapis.append(list(arguments))
        cel = Path(arguments[arguments.index("-o") + 1])
        Image.new("RGB", (32, 32), (200, 180, 150)).save(cel)
        cel.with_suffix(".json").write_text(json.dumps({"licencja_wag": licencja}), encoding="utf-8")
        return _odpowiedz(arguments)

    return bieg


def test_obraz_sklada_polecenie_i_oddaje_warianty(
    harness: ToolHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapis: list[list[str]] = []
    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", _generator_obrazu(zapis))

    wynik = wywolaj(
        harness,
        "generate_image",
        opis="-mug on a wooden table",
        kadr="9:16",
        rozmiar="szkic",
        warianty=2,
        ziarno=10,
    )

    assert len(wynik.files) == 2 and len(wynik.images) == 2
    polecenie = zapis[0]
    assert polecenie[0].endswith("danaco-obraz")
    assert polecenie[polecenie.index("--model") + 1] == "z-image"
    assert (polecenie[polecenie.index("-W") + 1], polecenie[polecenie.index("-H") + 1]) == ("288", "512")
    # Opis zaczynający się od myślnika idzie po „--”, więc nie zostanie wzięty za opcję.
    assert polecenie[-2:] == ["--", "-mug on a wooden table"]
    assert [wariant["ziarno"] for wariant in wynik.data["warianty"]] == [10, 11]
    assert "AI" in wynik.data["oznaczenie"]


def test_obraz_z_modelu_niekomercyjnego_nie_trafia_do_uzytkownika(
    harness: ToolHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapis: list[list[str]] = []
    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr(
        "nexus.tools.base.ToolContext.run_command", _generator_obrazu(zapis, "sai-nc-community")
    )

    with pytest.raises(ToolError, match="niedopuszczającą użycia komercyjnego"):
        wywolaj(harness, "generate_image", opis="a product photo", rozmiar="szkic")
    wynik = Path(zapis[0][zapis[0].index("-o") + 1])
    assert not wynik.exists(), "plik z modelu niekomercyjnego ma zniknąć"


def test_obraz_ze_wzorcem_uzywa_edycji_i_zmniejsza_wzorzec(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    zdjecie = tmp_path / "produkt.jpg"
    Image.new("RGB", (3000, 2000), (20, 90, 160)).save(zdjecie)
    zapis: list[list[str]] = []
    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", _generator_obrazu(zapis))

    wywolaj(
        harness,
        "generate_image",
        opis="the product on a beach",
        wzorce=[harness.add(zdjecie)],
        rozmiar="szkic",
    )

    polecenie = zapis[0]
    assert polecenie[polecenie.index("--model") + 1] == "klein"
    wzorzec = Path(polecenie[polecenie.index("--ref") + 1])
    assert max(Image.open(wzorzec).size) <= 1024


def test_obraz_odmawia_zlecenia_ponad_limit_czasu(
    harness: ToolHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    _udawaj_programy(monkeypatch, "generowanie")
    with pytest.raises(ToolError, match="nie zmieszczą się"):
        wywolaj(harness, "generate_image", opis="a landscape", rozmiar="duzy", warianty=4)


# --- muzyka --------------------------------------------------------------------------------------


def test_piosenka_wymaga_tekstu_albo_instrumentalu(
    harness: ToolHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    _udawaj_programy(monkeypatch, "generowanie")
    with pytest.raises(ToolError, match="potrzebuje tekstu"):
        wywolaj(harness, "generate_music", styl="upbeat pop")


def test_muzyka_odrzuca_nieczytelna_tonacje(harness: ToolHarness, monkeypatch: pytest.MonkeyPatch) -> None:
    _udawaj_programy(monkeypatch, "generowanie")
    with pytest.raises(ToolError, match="Tonację"):
        wywolaj(harness, "generate_music", styl="calm piano", instrumentalny=True, tonacja="a-moll")


def test_muzyka_sklada_polecenie_z_tekstem(harness: ToolHarness, monkeypatch: pytest.MonkeyPatch) -> None:
    zapis: list[list[str]] = []

    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        if (odpowiedz := _ffprobe(arguments, "60.0")) is not None:
            return odpowiedz
        zapis.append(list(arguments))
        wav = Path(arguments[arguments.index("-o") + 1])
        wav.write_bytes(b"RIFF")
        meta = {
            "bpm": 96,
            "keyscale": "A minor",
            "seed": 7,
            "_danaco": {"licencja_wag": "MIT (ACE-Step 1.5)"},
        }
        wav.with_suffix(".json").write_text(json.dumps(meta), encoding="utf-8")
        return _odpowiedz(arguments)

    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", bieg)
    wynik = wywolaj(
        harness,
        "generate_music",
        styl="warm acoustic pop, female vocal",
        tekst="[verse]\nRano nad Wisłą\n[chorus]\nZefir, Zefir",
        sekundy=60,
        tempo_bpm=96,
        tonacja="A minor",
        format_wyniku="wav",
    )

    polecenie = zapis[0]
    assert polecenie[0].endswith("danaco-muzyka")
    assert polecenie[polecenie.index("--model") + 1] == "turbo"
    assert polecenie[polecenie.index("-s") + 1] == "60"
    assert polecenie[polecenie.index("--tonacja") + 1] == "A minor"
    tekst = Path(polecenie[polecenie.index("--tekst") + 1]).read_text(encoding="utf-8")
    assert "Rano nad Wisłą" in tekst
    assert polecenie[-2:] == ["--", "warm acoustic pop, female vocal"]
    assert wynik.data["utwory"][0]["tempo_bpm"] == 96
    assert wynik.data["utwory"][0]["sekundy"] == 60.0


# --- lektor --------------------------------------------------------------------------------------


def _lektor(zapis: list[tuple[list[str], dict[str, str] | None]], licencja: str):  # type: ignore[no-untyped-def]
    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        if (odpowiedz := _ffprobe(arguments, "4.2")) is not None:
            return odpowiedz
        zapis.append((list(arguments), env))
        wav = Path(arguments[arguments.index("-o") + 1])
        wav.write_bytes(b"RIFF")
        meta = {"licencja_wag": licencja, "tekst_po_rozpisaniu": "Cena wynosi dwanaście złotych."}
        wav.with_suffix(".json").write_text(json.dumps(meta), encoding="utf-8")
        return _odpowiedz(arguments)

    return bieg


def test_lektor_czyta_z_pliku_bez_sieci(harness: ToolHarness, monkeypatch: pytest.MonkeyPatch) -> None:
    zapis: list[tuple[list[str], dict[str, str] | None]] = []
    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr(
        "nexus.tools.base.ToolContext.run_command", _lektor(zapis, "MIT (Chatterbox, znak wodny Perth)")
    )

    wynik = wywolaj(harness, "voice_over", tekst="- Cena wynosi 12 zł.", glosnosc="emisja")

    polecenie, srodowisko = zapis[0]
    assert polecenie[polecenie.index("--silnik") + 1] == "chatterbox"
    assert polecenie[polecenie.index("--cel") + 1] == "emisja"
    # Tekst idzie plikiem: myślnik na początku nie jest opcją, a długość nie ma limitu wiersza.
    assert Path(polecenie[polecenie.index("-f") + 1]).read_text(encoding="utf-8") == "- Cena wynosi 12 zł."
    assert srodowisko is not None and srodowisko["HF_HUB_OFFLINE"] == "1"
    assert "--glos" not in polecenie, "klonowanie głosu wymaga zgody, której produkt nie odbiera"
    assert wynik.data["przeczytany_tekst"] == "Cena wynosi dwanaście złotych."


def test_lektor_z_glosu_niekomercyjnego_nie_trafia_do_uzytkownika(
    harness: ToolHarness, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapis: list[tuple[list[str], dict[str, str] | None]] = []
    _udawaj_programy(monkeypatch, "generowanie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", _lektor(zapis, PIPER))
    with pytest.raises(ToolError, match="niedopuszczającą"):
        wywolaj(harness, "voice_over", tekst="Dzień dobry.")


# --- kolejka ciężkich modeli ------------------------------------------------------------------------


def test_kolejka_przerywa_czekanie_po_anulowaniu(harness: ToolHarness) -> None:
    """Drugie zlecenie czeka za pierwszym, mówi o tym i daje się anulować."""
    uchwyt = os.open(os.environ["NEXUS_BLOKADA_MODELI"], os.O_RDONLY | os.O_CREAT, 0o666)
    try:
        fcntl.flock(uchwyt, fcntl.LOCK_EX)
        harness.cancel.set()
        with pytest.raises(ToolCancelled), ciezki_model(harness.context(), "Generowanie obrazu"):
            pass
    finally:
        os.close(uchwyt)
        harness.cancel.clear()


def test_kolejka_poddaje_sie_po_limicie(harness: ToolHarness, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(common, "CZEKANIE_NA_MODEL_S", 0)
    uchwyt = os.open(os.environ["NEXUS_BLOKADA_MODELI"], os.O_RDONLY | os.O_CREAT, 0o666)
    try:
        fcntl.flock(uchwyt, fcntl.LOCK_EX)
        with pytest.raises(ToolError, match="Spróbuj ponownie"), ciezki_model(harness.context(), "Obraz"):
            pass
    finally:
        os.close(uchwyt)
    assert any("czekam w kolejce" in komunikat for komunikat in harness.progress)


def test_przekroczenie_czasu_zabija_tez_potomka(harness: ToolHarness, tmp_path: Path) -> None:
    """Nakładka to skrypt, a model liczy jej potomek — ten też musi zginąć, inaczej kolejka
    ciężkich modeli wpuściłaby następne zlecenie obok wciąż liczącego modelu."""
    znacznik = tmp_path / "pid"
    skrypt = f"sleep 30 & echo $! > {znacznik}; wait"
    with pytest.raises(ToolError, match="limit czasu"):
        harness.context().run_command(["sh", "-c", skrypt], timeout=1)
    pid = int(znacznik.read_text(encoding="utf-8"))
    for _ in range(50):
        try:
            if Path(f"/proc/{pid}/stat").read_text(encoding="utf-8").split()[2] == "Z":
                break
        except FileNotFoundError:
            break
        time.sleep(0.1)
    else:
        pytest.fail("proces potomny przeżył przerwanie programu")


def test_plik_blokady_otwiera_sie_bez_zakladania_na_nowo(tmp_path: Path) -> None:
    """Istniejący plik otwieramy bez O_CREAT: przy fs.protected_regular jądro odmawia O_CREAT
    na pliku innego konta w /dev/shm — tak kolejka przestała działać dla usługi."""
    from nexus.tools.common import _otworz_blokade

    nowy = tmp_path / "nowa.lock"
    uchwyt = _otworz_blokade(str(nowy))
    os.close(uchwyt)
    assert nowy.stat().st_mode & 0o777 == 0o666, "plik ma być dostępny także dla innych kont"

    tylko_odczyt = tmp_path / "cudza.lock"
    tylko_odczyt.write_text("", encoding="utf-8")
    tylko_odczyt.chmod(0o444)
    uchwyt = _otworz_blokade(str(tylko_odczyt))
    try:
        fcntl.flock(uchwyt, fcntl.LOCK_EX | fcntl.LOCK_NB)
    finally:
        os.close(uchwyt)


def test_kolejka_zwalnia_blokade_po_pracy(harness: ToolHarness) -> None:
    with ciezki_model(harness.context(), "Obraz"):
        pass
    uchwyt = os.open(os.environ["NEXUS_BLOKADA_MODELI"], os.O_RDONLY)
    try:
        fcntl.flock(uchwyt, fcntl.LOCK_EX | fcntl.LOCK_NB)
    finally:
        os.close(uchwyt)


# --- mastering i druk -------------------------------------------------------------------------------


def test_mastering_poza_norma_to_raport_a_nie_blad(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    nagranie = tmp_path / "miks.wav"
    nagranie.write_bytes(b"RIFF")
    kody: list[tuple[int, ...]] = []

    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        if arguments[0] == "ffmpeg":
            Path(arguments[-1]).write_bytes(b"RIFF")
        if arguments[0].endswith("danaco-mastering"):
            kody.append(accepted_codes)
            master = Path(arguments[arguments.index("-o") + 1])
            master.write_bytes(b"RIFF")
            raport = {"zgodny": False, "przed": {"lufs": -30.0}, "po": {"lufs": -18.2}}
            master.with_suffix(".json").write_text(json.dumps(raport), encoding="utf-8")
        return _odpowiedz(arguments)

    _udawaj_programy(monkeypatch, "wykonczenie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", bieg)
    wynik = wywolaj(harness, "master_audio", file_id=harness.add(nagranie), cel="podcast")

    assert kody == [(0, 2)]
    assert wynik.data["zgodny_z_norma"] is False and wynik.data["uwaga"]
    assert wynik.files[0].name == "miks_master.wav"


def _pdf(sciezka: Path) -> Path:
    with pymupdf.open() as dokument:
        dokument.new_page(width=437, height=612).insert_text((72, 72), "Ulotka")
        dokument.save(sciezka)
    return sciezka


def test_druk_odrzuca_plik_inny_niz_pdf(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _udawaj_programy(monkeypatch, "wykonczenie")
    obraz = tmp_path / "ulotka.png"
    Image.new("RGB", (8, 8)).save(obraz)
    with pytest.raises(ToolError, match="nie jest plikiem PDF"):
        wywolaj(harness, "print_ready_pdf", file_id=harness.add(obraz))


def test_druk_sklada_pdfx_z_profilem_drukarni(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    zapis: list[list[str]] = []

    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        zapis.append(list(arguments))
        cel = Path(arguments[arguments.index("-o") + 1])
        cel.write_bytes(Path(arguments[arguments.index("-o") - 1]).read_bytes())
        cel.with_suffix(".json").write_text(json.dumps({"pdfx": "PDF/X-1a", "uwagi": []}), encoding="utf-8")
        return _odpowiedz(arguments)

    _udawaj_programy(monkeypatch, "wykonczenie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", bieg)
    wynik = wywolaj(
        harness,
        "print_ready_pdf",
        file_id=harness.add(_pdf(tmp_path / "ulotka.pdf")),
        profil="pso-coated",
        standard="pdfx1a",
    )

    polecenie = zapis[0]
    assert any(czesc.endswith("danaco-druk") for czesc in polecenie)
    assert polecenie[polecenie.index("--profil") + 1] == "pso-coated"
    assert polecenie[polecenie.index("--pdfx") + 1] == "1"
    assert polecenie[polecenie.index("--spad") + 1] == "3"
    if piaskownica.dostepna():
        assert "--unshare-all" in polecenie, "Ghostscript czyta plik od użytkownika — tylko w piaskownicy"
    assert wynik.data["gotowy_do_druku"] is True
    assert wynik.files[0].name == "ulotka_druk.pdf"
    assert wynik.images, "podgląd strony po przejściu do CMYK"


def test_kontrola_druku_oddaje_uwagi(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def bieg(self, arguments, timeout=600, cwd=None, env=None, accepted_codes=(0,)):  # type: ignore[no-untyped-def]
        assert "--tylko-kontrola" in arguments and 2 in accepted_codes
        return _odpowiedz(
            arguments, json.dumps({"uwagi": ["brak TrimBox na stronach: [1]"], "wersja_pdf": "1.7"})
        )

    _udawaj_programy(monkeypatch, "wykonczenie")
    monkeypatch.setattr("nexus.tools.base.ToolContext.run_command", bieg)
    wynik = wywolaj(
        harness,
        "print_ready_pdf",
        file_id=harness.add(_pdf(tmp_path / "od-grafika.pdf")),
        tylko_kontrola=True,
    )
    assert wynik.data["gotowy_do_druku"] is False
    assert wynik.data["uwagi"] == ["brak TrimBox na stronach: [1]"]
    assert not wynik.files


# --- diagramy i cisza: prawdziwe programy -------------------------------------------------------------


def test_diagram_wymaga_piaskownicy(harness: ToolHarness, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("nexus.tools.diagramy.piaskownica.dostepna", lambda: False)
    with pytest.raises(ToolError, match="piaskownicy"):
        wywolaj(harness, "render_diagram", jezyk="d2", kod="a -> b")


wymaga_piaskownicy = pytest.mark.skipif(not piaskownica.dostepna(), reason="Brak działającego bwrap")


@wymaga_piaskownicy
@requires_program("d2")
@requires_program("rsvg-convert")
def test_diagram_d2_rysuje_svg_z_podgladem(harness: ToolHarness) -> None:
    wynik = wywolaj(harness, "render_diagram", jezyk="d2", kod="klient -> magazyn: Zamówienie „ekspres”")
    assert wynik.files[0].name == "diagram.svg"
    assert "<svg" in wynik.files[0].path.read_text(encoding="utf-8")
    assert len(wynik.images) == 1


@wymaga_piaskownicy
@requires_program("plantuml")
@requires_program("rsvg-convert")
def test_diagram_plantuml_z_nazwa_w_naglowku_daje_pdf(harness: ToolHarness) -> None:
    """„@startuml Nazwa” zmienia nazwę pliku wynikowego PlantUML — narzędzie ma to wyłapać."""
    kod = "@startuml Obieg\nKlient -> Sklep: Zamówienie (zażółć)\n@enduml\n"
    wynik = wywolaj(harness, "render_diagram", jezyk="plantuml", kod=kod, format_wyniku="pdf", nazwa="obieg")
    assert wynik.files[0].name == "obieg.pdf"
    assert wynik.files[0].path.read_bytes().startswith(b"%PDF")


@wymaga_piaskownicy
@requires_program("d2")
def test_blad_skladni_diagramu_wraca_do_modelu(harness: ToolHarness) -> None:
    with pytest.raises(ToolError, match="zakończył się błędem"):
        wywolaj(harness, "render_diagram", jezyk="d2", kod="a -> {")


@requires_program("auto-editor")
@requires_program("ffmpeg")
def test_cisza_znika_z_nagrania(harness: ToolHarness, tmp_path: Path) -> None:
    nagranie = tmp_path / "wyklad.wav"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=300:duration=2",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=44100:cl=mono:d=3",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=500:duration=2",
            "-filter_complex",
            "[0][1][2]concat=n=3:v=0:a=1",
            "-ar",
            "44100",
            str(nagranie),
        ],
        check=True,
    )
    wynik = wywolaj(harness, "cut_silence", file_id=harness.add(nagranie))
    assert wynik.files[0].name == "wyklad_bez_ciszy.wav"
    assert wynik.data["sekundy_przed"] == 7.0
    assert wynik.data["wycieto_sekund"] >= 2.0
