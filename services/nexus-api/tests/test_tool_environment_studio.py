# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_tool_environment_studio.py
# Responsibility:   Implements test_tool_environment_studio.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Narzędzie ``srodowisko``, strefa ``design-studio``: wybór strefy, projekt klienta, izolacja kont."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import pytest

from nexus import programs_server as programy_serwera
from nexus.agent.spaces import ZMIENNA_KATALOG_PROJEKTU
from nexus.tools import environment as narzedzie_srodowisko
from nexus.tools import registry
from nexus.tools.base import ToolContext, ToolError
from tests.conftest import ToolHarness
from tests.test_tool_environment import AtrapaUslugi, _png, _tar

ROZMOWA = "11111111-2222-3333-4444-555555555555"
GRAFIKA, TROJWYMIAR, FILM = "design-studio-graphics", "design-studio-3d", "design-studio-video"


def _sesja(zadanie: str, profil: str, **dodatkowe: Any) -> dict[str, Any]:
    return {
        "konto": "danaco-nexus",
        "zadanie": zadanie,
        "rola": "nexus",
        "gniazdo": 1,
        "profil": profil,
        "projekt": "/opt/test-host_root/cudzy/projekt",
        "gotowa": True,
        "trwa_s": 5,
        "bezczynna_s": 1,
        **dodatkowe,
    }


def _strefy(
    sesje: dict[str, list[dict[str, Any]]] | None = None,
    rendery: dict[str, list[dict[str, Any]]] | None = None,
) -> dict[str, Any]:
    sesje = sesje or {}
    rendery = rendery or {}
    opisy = {
        GRAFIKA: ("grafika i strony", ["grafika", "strony"]),
        TROJWYMIAR: ("3D i animacja", ["3d", "animacja"]),
        FILM: ("film", ["wideo"]),
    }
    wynik: dict[str, Any] = {
        nazwa: {
            "strefa": nazwa,
            "katalog": f"/opt/test-host_root/danaco-vm/design-studio/{nazwa}",
            "rodzaj": rodzaj,
            "profile": profile,
            "gniazda": 2,
            "sesje": sesje.get(nazwa, []),
            "kolejka": [],
            "rendery": rendery.get(nazwa, []),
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
    monkeypatch.setenv("DANACO_NEXUS_1_CONVERSATION_ID", ROZMOWA)
    ctx = harness.context()
    narzedzie_srodowisko.oznacz_poznana(ctx.run_id, "design-studio")
    usluga.odpowiedzi["strefy"] = {"ok": True, "wynik": _strefy()}
    return ctx


def _zadanie(ctx: ToolContext) -> str:
    return f"nexus:{ctx.owner_id}:{ROZMOWA}"


def _wywolaj(ctx: ToolContext, **argumenty: Any):
    narzedzie = registry.get("srodowisko")
    return narzedzie.handler(ctx, narzedzie.parse({"strefa": "design-studio", **argumenty}))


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
    # `projekt` to nazwa projektu konta; ścieżka nie jest poprawną nazwą i nie dociera do brokera.
    with pytest.raises(ToolError):
        _wywolaj(kontekst, operacja="start", profil="grafika", projekt="/opt/test-host_root/cudzy")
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
            "projekt": "/opt/test-host_root/projekty/klient/projekt",
            "katalog_pracy": "/praca",
            "projekt_w_piaskownicy": "/projekt",
            "sesja": {"konto": "danaco-nexus", "zadanie": "nexus:a:b"},
            "podglad": {
                "gniazdo": "/opt/test-host_root/danaco-vm/podglad/novnc.sock",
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
    assert wynik.data["zrzut_w_projekcie"].startswith("wyniki-design-studio/ekrany/")


def test_pobierz_zapisuje_wyniki_w_katalogu_studia(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}),
    }
    usluga.odpowiedzi["pobierz"] = {"ok": True, "wynik": {"plikow": 1}, "dane": _tar({"znak.svg": b"<svg/>"})}
    wynik = _wywolaj(kontekst, operacja="pobierz", sciezki=["znak.svg"])
    projekt = Path(os.environ[ZMIENNA_KATALOG_PROJEKTU])
    assert (projekt / "wyniki-design-studio" / "znak.svg").read_bytes() == b"<svg/>"
    assert wynik.data["katalog_w_projekcie"] == "wyniki-design-studio"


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
    assert sorted(koncowe) == [GRAFIKA, FILM] and wynik.data["zakonczono"] == 2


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
        with pytest.raises(ToolError, match="design-studio"):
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
            "projekt": "/opt/test-host_root/klient/projekt",
            "podglad": {
                "gniazdo": "/opt/test-host_root/x/novnc.sock",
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
        _wywolaj(kontekst, operacja=operacja, program="code/node")
    assert not usluga.zadania


def test_stan_studia_nie_pokazuje_cudzych_sesji_projektow_i_kont(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    cudza = _sesja(
        "nexus:inny-klient:rozmowa",
        "grafika",
        konto="danaco-nexus",
        projekt="/opt/test-host_root/inny/projekt",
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
        "blad": "projekt /a/b leży poza katalogami dostępnymi dla roli nexus: /opt/test-host_root/korzen",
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
    with pytest.raises(ToolError, match="strefa='design-studio'"):
        _wywolaj(harness.context(), operacja="start", profil="grafika")
    assert not usluga.zadania


def test_opis_narzedzia_wymienia_studio() -> None:
    opis = registry.get("srodowisko").definition()["description"]
    for haslo in ("design-studio", "wyniki-design-studio", "zmien_profil"):
        assert haslo in opis


def test_rodzaje_piaskownic_studia_to_jedna_maszyna_z_instrukcja(
    harness: ToolHarness, usluga: AtrapaUslugi, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wpis = {
        "system": "Piaskownica projektowa",
        "description": "Ekran i narzędzia.",
        "skill": "vm-design-studio",
        "slots": 2,
    }
    plik = tmp_path / "vms.json"
    plik.write_text(
        json.dumps(
            {
                "vms": {
                    "linux": {"skill": "maszyna-linux", "slots": 2},
                    GRAFIKA: wpis,
                    FILM: wpis,
                    "design-studio-3d": wpis,
                }
            }
        ),
        encoding="utf-8",
    )
    skille = tmp_path / "skille" / "vm-design-studio"
    skille.mkdir(parents=True)
    (skille / "SKILL.md").write_text("---\nname: vm-design-studio\n---\n# Studio: start, pobierz\n")
    monkeypatch.setattr(programy_serwera, "MASZYNY", plik)
    monkeypatch.setattr(programy_serwera, "SKILLE", tmp_path / "skille")
    assert sorted(programy_serwera.maszyny()) == ["design-studio", "linux"]
    assert programy_serwera.maszyny()["design-studio"]["gniazda"] == 6
    harness.settings = harness.settings.model_copy(update={"srodowiska_gniazdo": usluga.sciezka})
    kontekst = harness.context()
    wynik = _wywolaj(kontekst, operacja="instrukcja")
    assert wynik.data["instrukcja"] == "vm-design-studio" and "start, pobierz" in wynik.data["tresc"]
    assert _wywolaj(kontekst, operacja="wykaz").data["strefa"] == "design-studio"
    assert programy_serwera.strefa_instrukcji("vm-design-studio") == "design-studio"


# --- arkusz podglądu ---------------------------------------------------------------------------------

ID_ARKUSZA = "20261010-120000-ab12cd"
ID_RENDERU = "0123456789ab"
INNY_ID_RENDERU = "ba9876543210"


def _opis_arkusza(**dodatkowe: Any) -> dict[str, Any]:
    return {
        "arkusz_id": ID_ARKUSZA,
        "czas": 1791633600.0,
        "profil": "grafika",
        "zrodlo": "/praca/znak.svg",
        "czas_generowania_s": 1.4,
        "ocena": {"kontrast": "dobry", "uwagi": ["za mały odstęp"]},
        "uzupelnienie": {"stan": "gotowe"},
        "pliki_dodatkowe": {"obrot": "obrot.gif"},
        **dodatkowe,
    }


def _otworz_grafike(usluga: AtrapaUslugi, kontekst: ToolContext, **kolejne: Any) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")]}, **kolejne),
    }


def test_arkusz_zwraca_ocene_i_obraz_oraz_zapisuje_go_w_projekcie(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_grafike(usluga, kontekst)
    usluga.odpowiedzi["arkusz"] = {
        "ok": True,
        "wynik": _opis_arkusza(katalog="/opt/test-host_root/x"),
        "dane": _png(),
    }
    wynik = _wywolaj(kontekst, operacja="arkusz")
    naglowek = usluga.zadania[-1]
    assert naglowek["strefa"] == GRAFIKA and naglowek["tylko_stan"] is False and naglowek["czekaj_s"] == 30
    assert wynik.images and wynik.data["ocena"]["kontrast"] == "dobry"
    assert wynik.data["obraz"] == {"szerokosc": 1280, "wysokosc": 800}
    zapis = f"wyniki-design-studio/arkusze/studio-arkusz-{ID_ARKUSZA}.png"
    assert wynik.data["arkusz_w_projekcie"] == zapis
    assert (Path(os.environ[ZMIENNA_KATALOG_PROJEKTU]) / zapis).read_bytes() == _png()
    assert "/danaco-nexus" not in json.dumps(wynik.data, ensure_ascii=False)


def test_arkusz_bez_obrazu_nie_czeka_i_nie_zapisuje_plikow(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_grafike(usluga, kontekst)
    usluga.odpowiedzi["arkusz"] = {"ok": True, "wynik": _opis_arkusza()}
    wynik = _wywolaj(kontekst, operacja="arkusz", bez_obrazu=True)
    naglowek = usluga.zadania[-1]
    assert naglowek["tylko_stan"] is True and naglowek["czekaj_s"] == 0
    assert not wynik.images and wynik.data["arkusz_id"] == ID_ARKUSZA
    assert not (Path(os.environ[ZMIENNA_KATALOG_PROJEKTU]) / "wyniki-design-studio").exists()


def test_arkusz_odrzuca_niepoprawny_identyfikator_i_brak_obrazu(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_grafike(usluga, kontekst)
    usluga.odpowiedzi["arkusz"] = {"ok": True, "wynik": _opis_arkusza(arkusz_id="../../x"), "dane": _png()}
    with pytest.raises(ToolError, match="identyfikator"):
        _wywolaj(kontekst, operacja="arkusz")
    usluga.odpowiedzi["arkusz"] = {"ok": True, "wynik": _opis_arkusza()}
    with pytest.raises(ToolError, match="obrazu"):
        _wywolaj(kontekst, operacja="arkusz")
    assert not (Path(os.environ[ZMIENNA_KATALOG_PROJEKTU]) / "wyniki-design-studio").exists()


def test_arkusz_wymaga_wlasnej_piaskownicy(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    cudze = f"nexus:{kontekst.owner_id}x:{ROZMOWA}"
    usluga.odpowiedzi["strefy"] = {"ok": True, "wynik": _strefy({GRAFIKA: [_sesja(cudze, "grafika")]})}
    with pytest.raises(ToolError, match="Nie masz otwartej piaskownicy"):
        _wywolaj(kontekst, operacja="arkusz")
    assert "arkusz" not in _operacje(usluga)


def test_arkusz_przy_kilku_piaskownicach_wymaga_profilu(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(
            {GRAFIKA: [_sesja(_zadanie(kontekst), "grafika")], FILM: [_sesja(_zadanie(kontekst), "wideo")]}
        ),
    }
    with pytest.raises(ToolError, match="podaj `profil`"):
        _wywolaj(kontekst, operacja="arkusz")
    usluga.odpowiedzi["arkusz"] = {"ok": True, "wynik": _opis_arkusza(profil="wideo"), "dane": _png()}
    _wywolaj(kontekst, operacja="arkusz", profil="wideo")
    assert usluga.zadania[-1]["strefa"] == FILM and usluga.zadania[-1]["profil"] == "wideo"


# --- render finalny --------------------------------------------------------------------------------------


@pytest.fixture
def nadane_acl(monkeypatch: pytest.MonkeyPatch) -> list[tuple[Path, str]]:
    wywolania: list[tuple[Path, str]] = []
    monkeypatch.setattr(
        narzedzie_srodowisko, "_nadaj_zapis_uslugi", lambda katalog, konto: wywolania.append((katalog, konto))
    )
    return wywolania


def _projekt() -> Path:
    return Path(os.environ[ZMIENNA_KATALOG_PROJEKTU])


def _zgloszony_render(**dodatkowe: Any) -> dict[str, Any]:
    return {
        "id": ID_RENDERU,
        "konto": "danaco-nexus",
        "rola": "nexus",
        "profil": "3d",
        "plik": "scena.blend",
        "rodzaj": "blend",
        "stan": "w kolejce",
        "ustawienia": {"probki": 64},
        "w_kolejce_od_s": 0,
        "pozycja_w_kolejce": 1,
        "katalog_wynikow": str(_projekt() / "renders"),
        "konto_uslugi": "environments-broker",
        **dodatkowe,
    }


def _znacznik(identyfikator: str) -> None:
    katalog = _projekt() / "renders" / ".zlecenia"
    katalog.mkdir(parents=True, exist_ok=True)
    (katalog / identyfikator).write_bytes(b"")


def _otworz_3d(
    usluga: AtrapaUslugi, kontekst: ToolContext, rendery: list[dict[str, Any]] | None = None
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy({TROJWYMIAR: [_sesja(_zadanie(kontekst), "3d")]}, {TROJWYMIAR: rendery or []}),
    }


def test_renderuj_zglasza_render_i_przygotowuje_katalog_wynikow(
    kontekst: ToolContext, usluga: AtrapaUslugi, nadane_acl: list[tuple[Path, str]]
) -> None:
    _otworz_3d(usluga, kontekst)
    usluga.odpowiedzi["renderuj"] = {"ok": True, "wynik": _zgloszony_render()}
    wynik = _wywolaj(
        kontekst,
        operacja="renderuj",
        plik="scena.blend",
        ustawienia_renderu={"probki": 64, "rozdzielczosc": "1920x1080"},
    )
    naglowek = usluga.zadania[-1]
    assert naglowek["strefa"] == TROJWYMIAR and naglowek["sciezka"] == "scena.blend"
    assert naglowek["ustawienia"] == {"probki": "64", "rozdzielczosc": "1920x1080"}
    assert nadane_acl == [(_projekt() / "renders", "environments-broker")]
    assert (_projekt() / "renders" / ".zlecenia" / ID_RENDERU).is_file()
    assert wynik.data["wyniki_w_projekcie"] == f"renders/render-{ID_RENDERU}/"
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    for zakazane in (str(_projekt()), "katalog_wynikow", "konto_uslugi", "danaco-nexus", "environments-broker"):  # noqa: E501
        assert zakazane not in tekst


def test_renderuj_wymaga_pliku_i_znanych_ustawien(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    _otworz_3d(usluga, kontekst)
    with pytest.raises(ToolError, match="`plik`"):
        _wywolaj(kontekst, operacja="renderuj")
    with pytest.raises(ToolError, match="ustawienia_renderu"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend", ustawienia_renderu={"sciezka": "/etc"})
    assert "renderuj" not in _operacje(usluga)


def test_renderuj_bez_wlasnej_piaskownicy_odrzucony(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    with pytest.raises(ToolError, match="Nie masz otwartej piaskownicy"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert "renderuj" not in _operacje(usluga)


def test_renderuj_limit_renderow_projektu(
    kontekst: ToolContext, usluga: AtrapaUslugi, nadane_acl: list[tuple[Path, str]]
) -> None:
    w_toku = [
        _zgloszony_render(id=ID_RENDERU, stan="w toku"),
        _zgloszony_render(id=INNY_ID_RENDERU, stan="w kolejce"),
        _zgloszony_render(id="ffffffffffff", stan="gotowe"),
    ]
    _otworz_3d(usluga, kontekst, w_toku)
    for identyfikator in (ID_RENDERU, INNY_ID_RENDERU, "ffffffffffff"):
        _znacznik(identyfikator)
    with pytest.raises(ToolError, match="limit"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert "renderuj" not in _operacje(usluga) and not nadane_acl


def test_renderuj_dla_innego_projektu_niz_sesji_anuluje_render(
    kontekst: ToolContext, usluga: AtrapaUslugi, nadane_acl: list[tuple[Path, str]]
) -> None:
    _otworz_3d(usluga, kontekst)
    usluga.odpowiedzi["renderuj"] = {
        "ok": True,
        "wynik": _zgloszony_render(katalog_wynikow="/opt/test-host_root/inny/renders"),
    }
    with pytest.raises(ToolError, match="innego projektu") as blad:
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert "/danaco-nexus" not in str(blad.value) and "anulowano" in str(blad.value)
    anulowanie = usluga.zadania[-1]
    assert anulowanie["op"] == "render-anuluj" and anulowanie["render"] == ID_RENDERU
    assert anulowanie["strefa"] == TROJWYMIAR
    assert not nadane_acl and not (_projekt() / "renders").exists()


def test_renderuj_bez_zapisu_acl_anuluje_render(
    kontekst: ToolContext, usluga: AtrapaUslugi, monkeypatch: pytest.MonkeyPatch
) -> None:
    def odmowa(katalog: Path, konto: str) -> None:
        raise PermissionError("setfacl")

    monkeypatch.setattr(narzedzie_srodowisko, "_nadaj_zapis_uslugi", odmowa)
    _otworz_3d(usluga, kontekst)
    usluga.odpowiedzi["renderuj"] = {"ok": True, "wynik": _zgloszony_render()}
    with pytest.raises(ToolError, match="przygotować katalogu"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert usluga.zadania[-1]["op"] == "render-anuluj"
    assert not (_projekt() / "renders" / ".zlecenia").exists()


def test_renderuj_odrzuca_konto_zapisu_z_ustawieniami_acl(
    kontekst: ToolContext, usluga: AtrapaUslugi, nadane_acl: list[tuple[Path, str]]
) -> None:
    _otworz_3d(usluga, kontekst)
    usluga.odpowiedzi["renderuj"] = {"ok": True, "wynik": _zgloszony_render(konto_uslugi="x:rwx,u:root")}
    with pytest.raises(ToolError, match="konto"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert not nadane_acl and usluga.zadania[-1]["op"] == "render-anuluj"


def test_renderuj_nie_zapisuje_wynikow_przez_dowiazanie_renders(
    kontekst: ToolContext, usluga: AtrapaUslugi, nadane_acl: list[tuple[Path, str]], tmp_path: Path
) -> None:
    cel = tmp_path / "cel"
    cel.mkdir()
    (_projekt() / "renders").symlink_to(cel)
    _otworz_3d(usluga, kontekst)
    usluga.odpowiedzi["renderuj"] = {"ok": True, "wynik": _zgloszony_render()}
    with pytest.raises(ToolError, match="dowiązaniem"):
        _wywolaj(kontekst, operacja="renderuj", plik="scena.blend")
    assert not nadane_acl and not list(cel.iterdir())


def test_lista_renderow_obejmuje_tylko_rendery_projektu_bez_sciezek_serwera(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    projekt = str(_projekt())
    wlasny = _zgloszony_render(
        stan="gotowe",
        wyniki=[f"{projekt}/renders/render-{ID_RENDERU}/klatka.png", "/opt/test-host_root/inny/plik.png"],
        komunikat=f"wyniki w {projekt}/renders/render-{ID_RENDERU}; log /opt/test-host_root/danaco-vm/x.log",
        postep={"procent": 100.0},
    )
    cudzy = _zgloszony_render(id=INNY_ID_RENDERU, plik="cudza-scena.blend")
    _otworz_3d(usluga, kontekst, [wlasny, cudzy])
    _znacznik(ID_RENDERU)
    wynik = _wywolaj(kontekst, operacja="renderuj", dzialanie="lista")
    assert [r["id"] for r in wynik.data["rendery"]] == [ID_RENDERU]
    render = wynik.data["rendery"][0]
    assert render["wyniki"] == [f"renders/render-{ID_RENDERU}/klatka.png"]
    assert render["postep"] == {"procent": 100.0} and "konto" not in render and "rola" not in render
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    assert "/danaco-nexus" not in tekst and projekt not in tekst and "cudza-scena" not in tekst


def test_lista_renderow_nie_wymaga_sesji_i_jest_pusta_bez_znacznikow(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(rendery={TROJWYMIAR: [_zgloszony_render()]}),
    }
    wynik = _wywolaj(kontekst, operacja="renderuj", dzialanie="lista")
    assert wynik.data["rendery"] == []


def test_znacznik_przez_dowiazanie_nie_liczy_sie_jako_zgloszenie(
    kontekst: ToolContext, usluga: AtrapaUslugi, tmp_path: Path
) -> None:
    zewnetrzny = tmp_path / "zewnetrzny"
    (zewnetrzny / ".zlecenia").mkdir(parents=True)
    (zewnetrzny / ".zlecenia" / ID_RENDERU).write_bytes(b"")
    (_projekt() / "renders").symlink_to(zewnetrzny)
    usluga.odpowiedzi["strefy"] = {
        "ok": True,
        "wynik": _strefy(rendery={TROJWYMIAR: [_zgloszony_render()]}),
    }
    assert _wywolaj(kontekst, operacja="renderuj", dzialanie="lista").data["rendery"] == []


def test_anuluj_render_projektu(kontekst: ToolContext, usluga: AtrapaUslugi) -> None:
    _otworz_3d(usluga, kontekst, [_zgloszony_render(stan="w toku")])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-anuluj"] = {"ok": True, "wynik": _zgloszony_render(stan="anulowane")}
    wynik = _wywolaj(kontekst, operacja="renderuj", dzialanie="anuluj", render=ID_RENDERU)
    anulowanie = usluga.zadania[-1]
    assert anulowanie["op"] == "render-anuluj" and anulowanie["strefa"] == TROJWYMIAR
    assert anulowanie["render"] == ID_RENDERU and wynik.data["render"]["stan"] == "anulowane"


def test_anuluj_nie_rusza_cudzego_renderu_ani_niepoprawnego_identyfikatora(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_3d(usluga, kontekst, [_zgloszony_render(id=INNY_ID_RENDERU)])
    _znacznik(ID_RENDERU)
    with pytest.raises(ToolError, match="nie ma renderu"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="anuluj", render=INNY_ID_RENDERU)
    with pytest.raises(ToolError, match="nie ma renderu"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="anuluj", render=ID_RENDERU)
    with pytest.raises(ToolError, match="identyfikator"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="anuluj", render="../x")
    assert "render-anuluj" not in _operacje(usluga)


def _render_do_pobrania(**dodatkowe: Any) -> dict[str, Any]:
    return _zgloszony_render(
        stan="gotowe",
        do_pobrania=True,
        wygasa="2026-10-14T10:00:00+0000",
        wyniki=["kostka.mp4", "kostka/klatka_0001.png"],
        komunikat=(
            "zapis do projektu się nie udał (Permission denied); wyniki czekają na pobranie przez 72 h: "
            f"danaco-srodowisko design-studio renderuj --pobierz {ID_RENDERU} --do <katalog>"
        ),
        **dodatkowe,
    )


def test_lista_renderu_do_pobrania_wskazuje_dzialanie_narzedzia(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    render = _wywolaj(kontekst, operacja="renderuj", dzialanie="lista").data["rendery"][0]
    assert render["do_pobrania"] is True and render["wygasa"] == "2026-10-14T10:00:00+0000"
    assert "dzialanie='pobierz'" in render["komunikat"] and f"render='{ID_RENDERU}'" in render["komunikat"]
    tekst = json.dumps(render, ensure_ascii=False)
    for zakazane in ("danaco-srodowisko", "--pobierz", "--do", "Permission denied", "/danaco-nexus"):
        assert zakazane not in tekst


def test_pobierz_render_zapisuje_wyniki_w_projekcie_i_mozna_powtorzyc(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-pobierz"] = {
        "ok": True,
        "wynik": {"render": ID_RENDERU, "plikow": 2, "bajtow": 9},
        "dane": _tar({"kostka.mp4": b"film", "kostka/klatka_0001.png": b"klatka"}),
    }
    wynik = _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    zadanie = usluga.zadania[-1]
    assert zadanie["op"] == "render-pobierz" and zadanie["strefa"] == TROJWYMIAR
    assert zadanie["render"] == ID_RENDERU and zadanie["zadanie"] == _zadanie(kontekst)
    katalog = _projekt() / "renders" / f"render-{ID_RENDERU}"
    assert (katalog / "kostka.mp4").read_bytes() == b"film"
    assert (katalog / "kostka" / "klatka_0001.png").read_bytes() == b"klatka"
    assert wynik.data["wyniki_w_projekcie"] == f"renders/render-{ID_RENDERU}/"
    assert sorted(wynik.data["pliki"]) == [
        f"renders/render-{ID_RENDERU}/kostka.mp4",
        f"renders/render-{ID_RENDERU}/kostka/klatka_0001.png",
    ]
    assert wynik.data["pliki_razem"] == 2
    tekst = json.dumps(wynik.data, ensure_ascii=False)
    assert str(_projekt()) not in tekst and "/danaco-nexus" not in tekst
    usluga.odpowiedzi["render-pobierz"]["dane"] = _tar({"kostka.mp4": b"nowy film"})
    _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert (katalog / "kostka.mp4").read_bytes() == b"nowy film"


@pytest.mark.parametrize(
    ("stan", "komunikat"),
    [
        ("trwa", "jeszcze trwa"),
        ("blad", "nie ma wyników do pobrania"),
        ("anulowane", "nie ma wyników do pobrania"),
        ("gotowe", "już w renders/"),
    ],
)
def test_pobierz_render_wymaga_gotowego_renderu_z_wynikiem_w_strefie(
    kontekst: ToolContext, usluga: AtrapaUslugi, stan: str, komunikat: str
) -> None:
    _otworz_3d(usluga, kontekst, [_zgloszony_render(stan=stan)])
    _znacznik(ID_RENDERU)
    with pytest.raises(ToolError, match=komunikat):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert "render-pobierz" not in _operacje(usluga)
    assert not (_projekt() / "renders" / f"render-{ID_RENDERU}").exists()


def test_pobierz_nie_rusza_cudzego_renderu_ani_niepoprawnego_identyfikatora(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_3d(usluga, kontekst, [_render_do_pobrania(id=INNY_ID_RENDERU)])
    _znacznik(ID_RENDERU)
    with pytest.raises(ToolError, match="nie ma renderu"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=INNY_ID_RENDERU)
    with pytest.raises(ToolError, match="nie ma renderu"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    with pytest.raises(ToolError, match="identyfikator"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render="../x")
    assert "render-pobierz" not in _operacje(usluga)


@pytest.mark.parametrize(
    ("archiwum", "komunikat"),
    [
        (_tar({"kostka.mp4": b"film"}, dowiazanie="kostka/link"), "dowiązanie"),
        (_tar({"../ucieczka.txt": b"x"}), "niedozwoloną ścieżkę"),
        (b"to nie jest archiwum tar", "nieczytelne"),
    ],
    # Jawne identyfikatory: domyślne powstają z bajtów archiwum gzip, a te niosą czas utworzenia —
    # procesy pytest-xdist zbierały wtedy różne testy i cały przebieg równoległy kończył się błędem.
    ids=["dowiazanie", "sciezka-poza-katalogiem", "nieczytelne"],
)
def test_pobierz_render_odrzuca_niebezpieczne_archiwum_i_nie_zostawia_katalogu(
    kontekst: ToolContext, usluga: AtrapaUslugi, archiwum: bytes, komunikat: str
) -> None:
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-pobierz"] = {"ok": True, "wynik": {}, "dane": archiwum}
    with pytest.raises(ToolError, match=komunikat):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert not (_projekt() / "renders" / f"render-{ID_RENDERU}").exists()
    assert not (_projekt() / "renders" / "ucieczka.txt").exists()
    assert not (_projekt() / "ucieczka.txt").exists()


def test_nieudane_ponowne_pobranie_zostawia_wczesniej_pobrane_wyniki(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    katalog = _projekt() / "renders" / f"render-{ID_RENDERU}"
    katalog.mkdir(parents=True)
    (katalog / "kostka.mp4").write_bytes(b"film")
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-pobierz"] = {"ok": True, "wynik": {}, "dane": _tar({"../x": b"x"})}
    with pytest.raises(ToolError, match="niedozwoloną ścieżkę"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert (katalog / "kostka.mp4").read_bytes() == b"film"


def test_pobierz_render_przerywa_za_duze_archiwum(
    kontekst: ToolContext, usluga: AtrapaUslugi, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(narzedzie_srodowisko, "MAX_WYNIKI_B", 16)
    monkeypatch.setattr(narzedzie_srodowisko, "NADMIAR_ARCHIWUM_B", 0)
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-pobierz"] = {"ok": True, "wynik": {}, "dane": _tar({"kostka.mp4": b"x" * 4096})}
    with pytest.raises(ToolError, match="przekraczają"):
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert not (_projekt() / "renders" / f"render-{ID_RENDERU}").exists()


def test_pobierz_render_odmowa_uslugi_nie_ujawnia_sciezek_serwera(
    kontekst: ToolContext, usluga: AtrapaUslugi
) -> None:
    _otworz_3d(usluga, kontekst, [_render_do_pobrania()])
    _znacznik(ID_RENDERU)
    usluga.odpowiedzi["render-pobierz"] = {
        "ok": False,
        "blad": (
            f"wyniki renderu {ID_RENDERU} trafiły do projektu (wyniki w /opt/test-host_root/cudzy/renders)"
        ),
    }
    with pytest.raises(ToolError, match="trafiły do projektu") as blad:
        _wywolaj(kontekst, operacja="renderuj", dzialanie="pobierz", render=ID_RENDERU)
    assert "/danaco-nexus" not in str(blad.value)
    assert not (_projekt() / "renders" / f"render-{ID_RENDERU}").exists()


def test_opis_narzedzia_wymienia_pobranie_renderu() -> None:
    narzedzie = registry.get("srodowisko")
    assert "dzialanie=pobierz" in narzedzie.definition()["description"]
    assert "pobierz" in narzedzie.parse({"operacja": "renderuj", "dzialanie": "pobierz"}).dzialanie


def test_arkusz_i_renderuj_tylko_w_studiu(kontekst: ToolContext) -> None:
    narzedzie_srodowisko.oznacz_poznana(kontekst.run_id, "linux")
    narzedzie = registry.get("srodowisko")
    for operacja in ("arkusz", "renderuj"):
        with pytest.raises(ToolError, match="design-studio"):
            narzedzie.handler(kontekst, narzedzie.parse({"operacja": operacja, "strefa": "linux"}))


def test_opis_narzedzia_wymienia_arkusz_i_render() -> None:
    opis = registry.get("srodowisko").definition()["description"]
    for haslo in ("arkusz", "renderuj", "renders/"):
        assert haslo in opis

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
