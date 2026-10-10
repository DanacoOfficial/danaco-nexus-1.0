"""Narzędzie ``srodowisko``, strefa ``studio-projektowe``: wybór strefy, projekt klienta, izolacja kont."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import pytest

from nexus import programy_serwera
from nexus.agent.przestrzenie import ZMIENNA_KATALOG_PROJEKTU
from nexus.tools import registry
from nexus.tools import srodowisko as narzedzie_srodowisko
from nexus.tools.base import ToolContext, ToolError
from tests.conftest import ToolHarness
from tests.test_narzedzie_srodowisko import AtrapaUslugi, _png, _tar

ROZMOWA = "11111111-2222-3333-4444-555555555555"
GRAFIKA, TROJWYMIAR, FILM = "studio-projektowe-grafika", "studio-projektowe-3d", "studio-projektowe-film"


def _sesja(zadanie: str, profil: str, **dodatkowe: Any) -> dict[str, Any]:
    return {
        "konto": "danaco-nexus",
        "zadanie": zadanie,
        "rola": "nexus",
        "gniazdo": 1,
        "profil": profil,
        "projekt": "/danaco-nexus/cudzy/projekt",
        "gotowa": True,
        "trwa_s": 5,
        "bezczynna_s": 1,
        **dodatkowe,
    }


def _strefy(sesje: dict[str, list[dict[str, Any]]] | None = None) -> dict[str, Any]:
    sesje = sesje or {}
    opisy = {
        GRAFIKA: ("grafika i strony", ["grafika", "strony"]),
        TROJWYMIAR: ("3D i animacja", ["3d", "animacja"]),
        FILM: ("film", ["wideo"]),
    }
    wynik: dict[str, Any] = {
        nazwa: {
            "strefa": nazwa,
            "katalog": f"/danaco-nexus/danaco-vm-studio-projektowe/{nazwa}",
            "rodzaj": rodzaj,
            "profile": profile,
            "gniazda": 2,
            "sesje": sesje.get(nazwa, []),
            "kolejka": [],
        }
        for nazwa, (rodzaj, profile) in opisy.items()
    }
    wynik["windows"] = {"strefa": "windows", "profile": [], "gniazda": 2, "sesje": []}
    return wynik


@pytest.fixture
def usluga() -> AtrapaUslugi:
    atrapa = AtrapaUslugi()
    yield atrapa
    atrapa.zamknij()


@pytest.fixture
def kontekst(
    harness: ToolHarness, usluga: AtrapaUslugi, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> ToolContext:
    harness.settings = harness.settings.model_copy(update={"srodowiska_gniazdo": usluga.sciezka})
    projekt = tmp_path / "projekt"
    projekt.mkdir()
    monkeypatch.setenv(ZMIENNA_KATALOG_PROJEKTU, str(projekt))
    monkeypatch.setenv("NEXUS_CONVERSATION_ID", ROZMOWA)
    ctx = harness.context()
    narzedzie_srodowisko.oznacz_poznana(ctx.run_id, "studio-projektowe")
    usluga.odpowiedzi["strefy"] = {"ok": True, "wynik": _strefy()}
    return ctx


def _zadanie(ctx: ToolContext) -> str:
    return f"nexus:{ctx.owner_id}:{ROZMOWA}"


def _wywolaj(ctx: ToolContext, **argumenty: Any):
    narzedzie = registry.get("srodowisko")
    return narzedzie.handler(ctx, narzedzie.parse({"strefa": "studio-projektowe", **argumenty}))


def _operacje(usluga: AtrapaUslugi) -> list[str]:
    return [z["op"] for z in usluga.zadania if z["op"] != "strefy"]


@pytest.mark.parametrize(
    ("profil", "strefa"),
    [
        ("grafika", GRAFIKA),
        ("strony", GRAFIKA),
        ("3d", TROJWYMIAR),
        ("animacja", TROJWYMIAR),
        ("wideo", FILM),
    ],
)
def test_start_wybiera_strefe_po_profilu_i_przekazuje_projekt_od_serwera(
    kontekst: ToolContext, usluga: AtrapaUslugi, profil: str, strefa: str
) -> None:
    usluga.odpowiedzi["start"] = {"ok": True, "wynik": {"start_s": 0.7, "profil": profil, "gniazdo": 1}}
    _wywolaj(kontekst, operacja="start", profil=profil)
    naglowek = usluga.zadania[-1]
    assert naglowek["strefa"] == strefa and naglowek["profil"] == profil
    assert naglowek["projekt"] == os.environ[ZMIENNA_KATALOG_PROJEKTU]
    assert naglowek["zadanie"] == _zadanie(kontekst)


def test_start_wymaga_profilu(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    with pytest.raises(ToolError, match="profil"):
        _wywolaj(kontekst, operacja="start")
    assert "start" not in _operacje(usluga)


def test_start_nie_przyjmuje_sciezki_projektu_od_modelu(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    # `projekt` to nazwa projektu konta; ścieżka nie jest poprawną nazwą i nie dociera do pośrednika.
    with pytest.raises(ToolError):
        _wywolaj(kontekst, operacja="start", profil="grafika", projekt="/danaco-nexus/cudzy")
    with pytest.raises(ToolError):
        _wywolaj(kontekst, operacja="start", profil="grafika", projekt="../cudzy")
    assert "start" not in _operacje(usluga)


def test_wynik_startu_bez_sciezek_hasla_i_konta(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["start"] = {
        "ok": True,
        "wynik": {
            "start_s": 0.7,
            "profil": "grafika",
            "rodzaj": "grafika i strony",
            "profile": ["grafika", "strony"],
            "projekt": "/danaco-nexus/projekty/klient/projekt",
            "katalog_pracy": "/praca",
            "projekt_w_piaskownicy": "/projekt",
            "sesja": {"konto": "danaco-nexus", "zadanie": "nexus:a:b"},
            "podglad": {
                "gniazdo": "/danaco-nexus/danaco-vm/podglad/novnc.sock",
                "haslo_vnc": "tajne123",
                "tunel": "ssh",
            },
        },
    }
    wynik = _wywolaj(kontekst, operacja="start", profil="grafika")
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    for zakazane in ("/danaco-nexus", "tajne123", "novnc.sock", "nexus:a:b", "danaco-nexus"):
        assert zakazane not in tekst
    assert wynik.data["katalog_pracy"] == "/praca" and "panelu Studio" in wynik.data["podglad"]


def test_limit_piaskownic_klienta_liczy_wszystkie_jego_rozmowy(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    def rozmowa(numer: int) -> str:
        return f"nexus:{kontekst.owner_id}:{numer}9999999-2222-3333-4444-555555555555"

    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(
            {
                GRAFIKA: [_sesja(rozmowa(1), "grafika")],
                TROJWYMIAR: [_sesja(rozmowa(2), "3d")],
                FILM: [_sesja(rozmowa(3), "wideo")],
            }
        ),
    }
    with pytest.raises(ToolError, match="limit"):
        _wywolaj(kontekst, operacja="start", profil="strony")
    assert "start" not in _operacje(usluga)


def test_limit_nie_blokuje_ponownego_startu_w_tym_samym_rodzaju(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(
            {
                GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")],
                TROJWYMIAR: [_sesja(_zadanie(kontekst), "3d")],
                FILM: [_sesja(_zadanie(kontekst), "wideo")],
            }
        ),
    }
    usluga.odpowiedzi["start"] = {"ok": True, "wynik": {"profil": "strony"}}
    _wywolaj(kontekst, operacja="start", profil="strony")
    assert usluga.zadania[-1]["op"] == "start"


def test_cudze_zadania_nie_sa_moja_sesja(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    cudze = f"nexus:{kontekst.owner_id}x:{ROZMOWA}"
    usluga.odpowiedzi["strefy"] = {"ok": True, "wynik": _strefy({GRAFIKA: [_sesja(cudze, "grafika")]})}
    with pytest.raises(ToolError, match="Nie masz otwartej piaskownicy"):
        _wywolaj(kontekst, operacja="polecenie", polecenie="ls")
    assert "polecenie" not in _operacje(usluga)


def test_polecenie_bez_profilu_trafia_do_jedynej_piaskownicy_rozmowy(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({TROJWYMIAR: [_sesja(_zadanie(kontekst), "3d")]}),
    }
    usluga.odpowiedzi["polecenie"] = {
        "ok": True,
        "ramki": [{"typ": "wyjscie", "tekst": "blender 4.5\n"}],
        "wynik": {"kod": 0, "czas_s": 1.0},
    }
    wynik = _wywolaj(kontekst, operacja="polecenie", polecenie="blender --version")
    assert usluga.zadania[-1]["strefa"] == TROJWYMIAR and "blender 4.5" in wynik.data["wyjscie"]


def test_przy_kilku_piaskownicach_trzeba_podac_profil(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(
            {GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")], FILM: [_sesja(_zadanie(kontekst), "wideo")]}
        ),
    }
    with pytest.raises(ToolError, match="podaj `profil`"):
        _wywolaj(kontekst, operacja="ekran")
    usluga.odpowiedzi["ekran"] = {"ok": True, "wynik": {"bajtow": 1}, "dane": _png()}
    wynik = _wywolaj(kontekst, operacja="ekran", profil="wideo")
    assert usluga.zadania[-1]["strefa"] == FILM
    assert wynik.data["zrzut_w_projekcie"].startswith("wyniki-studio-projektowe/ekrany/")


def test_pobierz_zapisuje_wyniki_w_katalogu_studia(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}),
    }
    usluga.odpowiedzi["pobierz"] = {"ok": True, "wynik": {"plikow": 1}, "dane": _tar({"znak.svg": b"<svg/>"})}
    wynik = _wywolaj(kontekst, operacja="pobierz", sciezki=["znak.svg"])
    projekt = Path(os.environ[ZMIENNA_KATALOG_PROJEKTU])
    assert (projekt / "wyniki-studio-projektowe" / "znak.svg").read_bytes() == b"<svg/>"
    assert wynik.data["katalog_w_projekcie"] == "wyniki-studio-projektowe"


def test_koniec_bez_profilu_konczy_wszystkie_piaskownice_rozmowy(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(
            {
                GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")],
                FILM: [_sesja(_zadanie(kontekst), "wideo"), _sesja("nexus:inny:rozmowa", "wideo", gniazdo=2)],
            }
        ),
    }
    wynik = _wywolaj(kontekst, operacja="koniec")
    koncowe = [z["strefa"] for z in usluga.zadania if z["op"] == "koniec"]
    assert sorted(koncowe) == [FILM, GRAFIKA] and wynik.data["zakonczono"] == 2


def test_koniec_bez_sesji_nie_pyta_o_koniec(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    wynik = _wywolaj(kontekst, operacja="koniec")
    assert wynik.data["zakonczono"] == 0 and "koniec" not in _operacje(usluga)


def test_zmien_profil_w_obrebie_rodzaju(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}),
    }
    usluga.odpowiedzi["zmien-profil"] = {"ok": True, "wynik": {"profil": "strony", "narzedzie": ["chrome"]}}
    wynik = _wywolaj(kontekst, operacja="zmien_profil", profil="strony")
    assert usluga.zadania[-1]["op"] == "zmien-profil" and usluga.zadania[-1]["strefa"] == GRAFIKA
    assert wynik.data["profil"] == "strony"


def test_zmien_profil_na_inny_rodzaj_wymaga_nowej_piaskownicy(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}),
    }
    with pytest.raises(ToolError, match="start z `profil`"):
        _wywolaj(kontekst, operacja="zmien_profil", profil="3d")
    assert "zmien-profil" not in _operacje(usluga)


def test_zmien_profil_i_podglad_tylko_w_studiu(kontekst: ToolContext) -> None:
    narzedzie_srodowisko.oznacz_poznana(kontekst.run_id, "linux")
    narzedzie = registry.get("srodowisko")
    for operacja in ("zmien_profil", "podglad"):
        with pytest.raises(ToolError, match="studio-projektowe"):
            narzedzie.handler(
                kontekst, narzedzie.parse({"operacja": operacja, "strefa": "linux", "profil": "grafika"})
            )


def test_podglad_nie_ujawnia_gniazda_ani_hasla(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}),
    }
    usluga.odpowiedzi["podglad"] = {
        "ok": True,
        "wynik": {
            "rodzaj": "grafika i strony",
            "profil": "grafika",
            "projekt": "/danaco-nexus/klient/projekt",
            "podglad": {
                "gniazdo": "/danaco-nexus/x/novnc.sock",
                "haslo_vnc": "tajne123",
                "adres": "http://127.0.0.1:16080",
            },
        },
    }
    wynik = _wywolaj(kontekst, operacja="podglad")
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    assert "tajne123" not in tekst and "novnc" not in tekst and "/danaco-nexus" not in tekst


@pytest.mark.parametrize("operacja", ["przeslij", "przeslij_program"])
def test_studio_nie_przyjmuje_przesylania(kontekst: ToolContext, usluga: AtrapaUslugi, operacja: str) -> None:
    with pytest.raises(ToolError, match="pobierz"):
        _wywolaj(kontekst, operacja=operacja, program="kod/node")
    assert not usluga.zadania


def test_stan_studia_nie_pokazuje_cudzych_sesji_projektow_i_kont(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    cudza = _sesja(
        "nexus:inny-klient:rozmowa", "grafika", konto="danaco-nexus", projekt="/danaco-nexus/inny/projekt"
    )
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [cudza, _sesja(_zadanie(kontekst), "strony", gniazdo=2)]}),
    }
    wynik = _wywolaj(kontekst, operacja="stan")
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    for zakazane in ("inny-klient", "/danaco-nexus", "danaco-nexus", "projekt"):
        assert zakazane not in tekst
    grafika = next(r for r in wynik.data["piaskownice"] if r["rodzaj"] == "grafika i strony")
    assert grafika["zajete"] == 2 and grafika["twoja_sesja"]["profil"] == "strony"


def test_odmowa_projektu_nie_ujawnia_sciezek_serwera(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["start"] = {
        "ok": False,
        "blad": "projekt /a/b leży poza katalogami dostępnymi dla roli nexus: /danaco-nexus/korzen",
    }
    with pytest.raises(ToolError) as blad:
        _wywolaj(kontekst, operacja="start", profil="grafika")
    assert "/danaco-nexus" not in str(blad.value)


def test_brak_studia_w_konfiguracji_uslugi(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {"ok": True, "wynik": {"windows": {"strefa": "windows"}}}
    with pytest.raises(ToolError, match="studia projektowego"):
        _wywolaj(kontekst, operacja="start", profil="grafika")


def test_start_studia_bez_instrukcji_odrzucony(
    harness: ToolHarness, usluga: AtrapaUslugi, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    harness.settings = harness.settings.model_copy(update={"srodowiska_gniazdo": usluga.sciezka})
    monkeypatch.setenv(ZMIENNA_KATALOG_PROJEKTU, str(tmp_path))
    with pytest.raises(ToolError, match="strefa='studio-projektowe'"):
        _wywolaj(harness.context(), operacja="start", profil="grafika")
    assert not usluga.zadania


def test_opis_narzedzia_wymienia_studio() -> None:
    opis = registry.get("srodowisko").definition()["description"]
    for haslo in ("studio-projektowe", "wyniki-studio-projektowe", "zmien_profil"):
        assert haslo in opis


def test_rodzaje_piaskownic_studia_to_jedna_maszyna_z_instrukcja(
    harness: ToolHarness, usluga: AtrapaUslugi, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wpis = {
        "system": "Piaskownica projektowa",
        "opis": "Ekran i narzędzia.",
        "skill": "maszyna-studio-projektowe",
        "gniazda": 2,
    }
    plik = tmp_path / "maszyny.json"
    plik.write_text(
        json.dumps(
            {
                "maszyny": {
                    "linux": {"skill": "maszyna-linux", "gniazda": 2},
                    GRAFIKA: wpis,
                    FILM: wpis,
                    "studio-projektowe-3d": wpis,
                }
            }
        ),
        encoding="utf-8",
    )
    skille = tmp_path / "skille" / "maszyna-studio-projektowe"
    skille.mkdir(parents=True)
    (skille / "SKILL.md").write_text("---\nname: maszyna-studio-projektowe\n---\n# Studio: start, pobierz\n")
    monkeypatch.setattr(programy_serwera, "MASZYNY", plik)
    monkeypatch.setattr(programy_serwera, "SKILLE", tmp_path / "skille")
    assert sorted(programy_serwera.maszyny()) == ["linux", "studio-projektowe"]
    assert programy_serwera.maszyny()["studio-projektowe"]["gniazda"] == 6
    harness.settings = harness.settings.model_copy(update={"srodowiska_gniazdo": usluga.sciezka})
    kontekst = harness.context()
    wynik = _wywolaj(kontekst, operacja="instrukcja")
    assert wynik.data["instrukcja"] == "maszyna-studio-projektowe" and "start, pobierz" in wynik.data["tresc"]
    assert _wywolaj(kontekst, operacja="wykaz").data["strefa"] == "studio-projektowe"
    assert programy_serwera.strefa_instrukcji("maszyna-studio-projektowe") == "studio-projektowe"
