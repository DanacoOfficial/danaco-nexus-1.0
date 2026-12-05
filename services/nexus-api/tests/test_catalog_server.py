# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_catalog_server.py
# Responsibility:   Implements test_catalog_server.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog programów serwera przed wydaniem: skille, ścieżki i działanie programów.

28 września 2026 ręczny przegląd znalazł naraz: 45 programów bez skilla, generator indeksu dzielący
nazwy z odstępem (``npm`` prowadził do skilla operatorów płatności), setki ścieżek sprzed przeprowadzki
katalogów w skillach i w instrukcji agenta, ``danaco-zasoby`` zwracające zawsze zero wyników
z kodem 0, wykrywanie ciężkich modeli ślepe na nowy układ oraz programy okienkowe, które nie
startują bez ekranu. Każda z tych usterek była cicha — agent dostawał złą ścieżkę albo pusty wynik
i nic tego nie zgłaszało. Te testy sprawdzają to samo na żywym katalogu serwera przy każdej kontroli
wydania (``deploy/server-release/build.sh`` uruchamia cały pytest), więc usterka zatrzymuje wydanie,
zamiast wyjść w rozmowie z klientem.

Czytają ``/opt/test-programs`` wprost; na maszynie bez katalogu programów (świeży klon, CI) się
pomijają. Opis poprawki przy każdej porażce mówi, co zrobić.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from conftest import ToolHarness
from product_root import product_root

from nexus import programs_server as programy_serwera
from nexus.agent import sandbox as piaskownica
from nexus.tools.base import registry

PROGRAMY = Path("/opt/test-programs")
KATALOG = PROGRAMY / "katalog"
REJESTR = KATALOG / "rejestr"
SKILLE = KATALOG / "skille"
REPO = product_root()

pytestmark = [
    pytest.mark.serwer,
    pytest.mark.skipif(not REJESTR.is_dir() or not SKILLE.is_dir(), reason="brak katalogu programów serwera"),
]

#: Ścieżka programu w tekście (skill, instrukcja agenta, opis narzędzia).
SCIEZKA = re.compile(r"/opt/test-programs/[A-Za-z0-9_.@+\-/]+")
#: Znak tuż za ścieżką, który robi z niej wzorzec, a nie ścieżkę (``…/<nazwa>/``, ``kroje/*.ttf``).
WZORZEC_ZA = set("<*${[…")
#: Ścieżki w skillach, które celowo nie istnieją — przykład komunikatu błędu albo miejsce, którego
#: program nie może założyć. Każda z uzasadnieniem; lista ma być krótka.
CELOWO_NIEISTNIEJACE = {
    "/opt/test-programs/graphics/fontforge/program/app/usr/skrypt.py": (
        "fontforge: komunikat błędu"
    ),
    f"{PROGRAMY}/serwery/pocketbase/program/pb_data": "pocketbase: komunikat braku uprawnień",
    f"{PROGRAMY}/serwery/meshcentral/srodowisko/meshcentral-backups": "meshcentral: komunikat EACCES",
    f"{PROGRAMY}/assets/sceny-mockupow/sceny/nieistniejaca-scena.py": "blenderproc: przykład błędu",
    f"{PROGRAMY}/modele/obraz/flux2-klein-4b-diffusers": "python-obrazy: opis usuniętego katalogu",
    f"{PROGRAMY}/modele/audio/deepfilternet/": "deepfilternet: pułapka pustego katalogu wag",
    f"{PROGRAMY}/code/rust/cargo/advisory-db..lock": "cargo-audit: nazwa blokady z komunikatu",
    f"{PROGRAMY}/bin/piper": "piper: ostrzeżenie, że nakładki w bin nie ma (program jest w PATH)",
    f"{PROGRAMY}/rabbit/enabled_plugins": "rabbitmq-plugins: przykład błędu zapisu poza katalogiem projektu",
    f"{PROGRAMY}/serwery/postgresql/usr/include/postgresql": "pg-config: oczekiwany brak nagłówków",
    f"{PROGRAMY}/serwery/postgresql/usr/include/postgresql/18/server": "pg-config: oczekiwany brak nagłówków",
    f"{PROGRAMY}/assets/media/instrumenty/brak.sf2": "fluidsynth: przykład brakującego banku dźwięków",
    f"{PROGRAMY}/assets/web/ikony/svgl/plik.svg": "logo-marki: nazwa pliku do wypełnienia",
}
#: Opisy przeprowadzki katalogów (zakończonej 28.09.2026) — skill opisuje obecny serwer.
PRZEPROWADZKA = re.compile(
    r"star(y|ym|ego) układ|mapa\.tsv|w mapie (przeprowadzki|migracji)|po przeprowadzce"
    r"|po przeniesieniu na nowy|/danaco/projekty/|(?<![\w-])/danaco-projects/",
    re.IGNORECASE,
)


def _brakujaca(tekst: str, trafienie: re.Match[str]) -> str | None:
    """Ścieżka z tekstu, której nie ma na dysku; ``None`` dla istniejącej, wzorca albo fragmentu."""
    sciezka = trafienie.group(0).rstrip(".,:;")
    za = tekst[trafienie.end() : trafienie.end() + 1]
    if (za and za in WZORZEC_ZA) or sciezka.endswith("-") or "..." in sciezka.replace("..lock", ""):
        return None
    # Wielkie litery w członie ścieżki to miejsce do wypełnienia (``bin/NAZWA-PROGRAMU``, ``RODZINA.json``).
    if re.search(r"(^|/)[A-Z]{4,}(?=[-_/.]|$)", sciezka):
        return None
    if os.path.lexists(sciezka):
        return None
    # Ścieżka ze spacją albo nawiasem w nazwie pliku kończy się w tekście w pół nazwy
    # (``…/Salamander Grand Piano V3.sfz``, ``…/Inter[opsz,wght].ttf``).
    rodzic, nazwa = os.path.split(sciezka.rstrip("/"))
    if nazwa and os.path.isdir(rodzic) and any(wpis.startswith(nazwa) for wpis in os.listdir(rodzic)):
        return None
    return sciezka


def _pliki_skilli() -> list[Path]:
    return [
        plik
        for plik in SKILLE.rglob("*")
        if plik.is_file()
        and plik.suffix in {".md", ".sh", ".py", ".yaml", ".yml", ".toml", ".txt"}
        and "proby" not in plik.relative_to(SKILLE).parts
        and plik.parent != SKILLE
    ]


# --- skille ---------------------------------------------------------------------------------------


def test_kazdy_program_ma_skill() -> None:
    """Program z wykazu agenta bez skilla to program, którego agent nie umie użyć."""
    instrukcje = programy_serwera.skille()
    assert instrukcje is not None
    bez = sorted(
        wpis["polecenie"]
        for wpis in programy_serwera.wpisy_katalogu()
        if not programy_serwera.uruchamialny(wpis["polecenie"])
        and not instrukcje.id_programu(wpis["polecenie"])
    )
    assert not bez, (
        f"{len(bez)} programów bez skilla: {', '.join(bez)} — napisz skill (zlecenie autorów skilli) "
        "albo dopisz polecenie do wiersza istniejącego skilla w catalog/skills/lista.tsv i przebuduj indeks"
    )


def test_indeks_skilli_spojny_z_katalogiem() -> None:
    """Każde polecenie ``indeks.json`` prowadzi do paczki z ``SKILL.md``, a każda paczka ma dziedzinę.

    Indeks buduje projekt przebudowy katalogu z rejestru (``odswiez-indeks-skilli.py`` pod blokadą
    rejestru); Nexus czyta go przez ``programy_serwera``, więc wpis bez paczki to instrukcja, której
    agent nie dostanie.
    """
    indeks = json.loads((SKILLE / "indeks.json").read_text(encoding="utf-8"))
    skille, polecenia = indeks["skille"], indeks["polecenia"]
    bez_paczki = sorted(paczka for paczka in skille if not (SKILLE / paczka / "SKILL.md").is_file())
    bez_wpisu = sorted(polecenie for polecenie, paczka in polecenia.items() if paczka not in skille)
    bez_dziedziny = sorted(paczka for paczka, wpis in skille.items() if not wpis.get("dziedzina"))
    assert not (bez_paczki or bez_wpisu or bez_dziedziny), (
        f"indeks.json niespójny z katalogiem — paczki bez SKILL.md: {bez_paczki}, polecenia bez paczki: "
        f"{bez_wpisu}, paczki bez dziedziny: {bez_dziedziny}; przebudowa: flock catalog/.blokada-rejestru "
        "python3 …/programs-catalog-rebuild/docs/wznowienie-2026-10-10/odswiez-indeks-skilli.py"
    )


def test_skille_maja_poprawny_naglowek() -> None:
    zle = []
    for skill in sorted(SKILLE.glob("*/SKILL.md")):
        naglowek = skill.read_text(encoding="utf-8").split("---", 2)
        pola = dict(
            (klucz.strip(), wartosc.strip())
            for wiersz in (naglowek[1].splitlines() if len(naglowek) == 3 else [])
            if ":" in wiersz
            for klucz, wartosc in [wiersz.split(":", 1)]
        )
        if pola.get("name") != skill.parent.name or not pola.get("description"):
            zle.append(skill.parent.name)
    assert not zle, f"SKILL.md bez name równego katalogowi albo bez description: {', '.join(zle)}"


def test_sciezki_w_skillach_istnieja() -> None:
    """Każda ścieżka ``/opt/test-programs/…`` w skillu prowadzi do czegoś, co jest na dysku."""
    zle: dict[str, set[str]] = {}
    for plik in _pliki_skilli():
        tekst = plik.read_text(encoding="utf-8", errors="replace")
        for trafienie in SCIEZKA.finditer(tekst):
            sciezka = _brakujaca(tekst, trafienie)
            if sciezka and sciezka not in CELOWO_NIEISTNIEJACE:
                zle.setdefault(sciezka, set()).add(str(plik.relative_to(SKILLE)))
    opis = "\n".join(f"  {sciezka}  ({', '.join(sorted(pliki))})" for sciezka, pliki in sorted(zle.items()))
    assert not zle, f"{len(zle)} ścieżek w skillach nie istnieje — popraw skill, sprawdzając dysk:\n{opis}"


def test_skille_nie_opisuja_przeprowadzki() -> None:
    """Skill opisuje obecny serwer; stary układ katalogów i mapa przeprowadzki już nie istnieją."""
    zle = [
        f"{plik.relative_to(SKILLE)}:{numer}: {wiersz.strip()[:120]}"
        for plik in _pliki_skilli()
        if plik.suffix == ".md"
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8", errors="replace").splitlines(), 1)
        if PRZEPROWADZKA.search(wiersz)
    ]
    assert not zle, f"{len(zle)} wierszy o przeprowadzce — przepisz na obecny stan:\n" + "\n".join(zle[:60])


#: Fakty o starym serwerze (ns3066572), które skille podawały jako fakty o „tym serwerze”: nazwa
#: maszyny i zajętość dysku 91%. Obecne liczby się zmieniają — skill ich nie podaje. Nazwa
#: nazwa jednego z pięciu serwerów wróciła do obiegu (skille ``ssh`` i ``ansible``) — nie jest już znakiem
#: starego układu.
STARY_SERWER = re.compile(r"ns3066572|zaj[eę]t\w* w 91 ?%|91 ?% zaj[eę]to", re.IGNORECASE)


def test_skille_nie_opisuja_starego_serwera() -> None:
    zle = [
        f"{plik.relative_to(SKILLE)}:{numer}: {wiersz.strip()[:120]}"
        for plik in _pliki_skilli()
        if plik.suffix == ".md"
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8", errors="replace").splitlines(), 1)
        if STARY_SERWER.search(wiersz)
    ]
    assert not zle, f"{len(zle)} wierszy o starym serwerze:\n" + "\n".join(zle[:60])


# --- rejestr i programy --------------------------------------------------------------------------


def _wpisy_rejestru() -> list[dict[str, str]]:
    return [
        wpis
        for plik in sorted(REJESTR.glob("*.json"))
        for wpis in json.loads(plik.read_text(encoding="utf-8")).get("narzedzia", [])
    ]


def test_wpisy_rejestru_wskazuja_istniejace_programy() -> None:
    """``wpisy_katalogu`` po cichu pomija wpis bez programu — tu taki wpis zatrzymuje wydanie."""
    zle = sorted(
        f"{wpis.get('polecenie')} → {wpis.get('sciezka')}"
        for wpis in _wpisy_rejestru()
        if not wpis.get("sciezka") or not os.path.lexists(wpis["sciezka"])
    )
    bez_proby = sorted(wpis.get("polecenie", "?") for wpis in _wpisy_rejestru() if not wpis.get("proba"))
    assert not zle, "wpisy rejestru bez programu na dysku:\n" + "\n".join(zle)
    assert not bez_proby, f"wpisy rejestru bez pola proba: {', '.join(bez_proby)}"


@pytest.mark.skipif(
    os.environ.get("DANACO_NEXUS_1_ATTEMPTS_PROGRAMS") != "1",
    reason="próby ponad tysiąca programów sprawdzają stan serwera, nie kod wydania "
           "(DANACO_NEXUS_1_ATTEMPTS_PROGRAMS=1)",
)
def test_proby_programow_z_rejestru(tmp_path: Path) -> None:
    """Pole ``proba`` każdego programu przechodzi tak, jak agent uruchamia programy: bez ekranu.

    Środowisko jak w ``run_program``: własny HOME i TMPDIR, bez DISPLAY — program okienkowy
    ma w próbie ``xvfb-run -a``. Równolegle i z najniższym priorytetem; całość ok. 40 s.
    """
    dom = tmp_path / "dom"
    dom.mkdir()
    ekran = {"DISPLAY", "XAUTHORITY", "WAYLAND_DISPLAY"}
    srodowisko = {klucz: wartosc for klucz, wartosc in os.environ.items() if klucz not in ekran}
    srodowisko.update(HOME=str(dom), TMPDIR=str(tmp_path))
    # Bez środowiska Pythona, w którym stoi pytest: ma własne `httpx` i `piper` (pakiety backendu),
    # które przesłaniały programy serwera o tych nazwach — próby sprawdzały nie ten program.
    venv = Path(sys.prefix) / "bin"
    srodowisko.pop("VIRTUAL_ENV", None)
    srodowisko["PATH"] = os.pathsep.join(
        katalog for katalog in srodowisko.get("PATH", "").split(os.pathsep) if Path(katalog) != venv
    )

    def uruchom(wpis: dict[str, str], limit: int = 120) -> str | None:
        try:
            wynik = subprocess.run(
                ["nice", "-n", "19", "bash", "-c", wpis["proba"]],
                capture_output=True,
                timeout=limit,
                env=srodowisko,
                cwd=dom,
                stdin=subprocess.DEVNULL,
                check=False,
            )
        except subprocess.TimeoutExpired:
            return f"{wpis['polecenie']}: przekroczony czas ({limit} s) — {wpis['proba']}"
        if wynik.returncode == 0:
            return None
        ogon = (wynik.stderr or wynik.stdout).decode(errors="replace").strip().splitlines()[-1:] or [""]
        return f"{wpis['polecenie']}: kod {wynik.returncode} — {wpis['proba']} — {ogon[0][:150]}"

    wpisy = [wpis for wpis in _wpisy_rejestru() if wpis.get("proba")]
    with ThreadPoolExecutor(max_workers=min(12, os.cpu_count() or 4)) as pula:
        nieudane = [wpis for wpis, blad in zip(wpisy, pula.map(uruchom, wpisy), strict=True) if blad]
    # Na obciążonym serwerze pojedyncza próba potrafi paść z braku zasobów (28.09: httpx, piper,
    # krita przy kilku agentach naraz), choć sama przechodzi. Liczy się druga porażka, już pojedynczo.
    zle = sorted(filter(None, (uruchom(wpis, limit=300) for wpis in nieudane)))
    assert not zle, f"{len(zle)} z {len(wpisy)} prób programów nie przechodzi:\n" + "\n".join(zle)


def test_jconsole_dziala_przez_nakladke_i_jdk_jest_narzedziem_agenta() -> None:
    """Program jconsole naprawdę działa na wirtualnym ekranie, także dla agenta.

    Próba czeka na prawdziwe okno (``xdotool search``), nie na ``-version``; nakładka zakłada ekran
    sama. JDK 21 agenta to osobna instalacja w /opt/test-programs/code/java/jdk-21 (katalog, nie
    dowiązanie do JDK usług w /opt/test-services), więc nie jest usługą Nexusa.
    """
    wpis = next(w for w in _wpisy_rejestru() if w["polecenie"] == "jconsole")
    assert wpis["sciezka"] == "/opt/test-programs/bin/jconsole"
    assert "xdotool search" in wpis["proba"] and "xvfb-run -a" in wpis["proba"]
    assert "--list-modules" not in wpis["proba"] and "timeout" in wpis["proba"]
    assert "wisi po starcie" not in wpis["do_czego"]
    nakladka = (PROGRAMY / "bin" / "jconsole").read_text(encoding="utf-8")
    assert "xvfb-run -a" in nakladka and "DISPLAY" in nakladka
    assert os.access(PROGRAMY / "bin" / "jconsole", os.X_OK)
    assert programy_serwera.uruchamialny("jconsole") == ""
    assert programy_serwera.dostep("jconsole") == "run_program"
    jdk = PROGRAMY / "kod" / "java" / "jdk-21" / "bin"
    assert not (PROGRAMY / "kod" / "java" / "jdk-21").is_symlink()
    assert not programy_serwera.usluga_nexusa(jdk / "jconsole")
    assert not programy_serwera.usluga_nexusa(jdk / "javac")
    assert {"java", "javac", "jcmd", "jconsole"} <= set(programy_serwera.katalog_serwera())


@pytest.mark.skipif(
    not piaskownica.dostepna() or not (PROGRAMY / "kod" / "java" / "jdk-21" / "bin" / "java").is_file(),
    reason="brak bwrap albo JDK",
)
def test_piaskownica_run_program_ma_jdk_tylko_do_odczytu(harness: ToolHarness) -> None:
    """W ``run_program`` działają java, javac i jconsole z /opt/test-programs;
    /opt/test-services
    nie istnieje."""
    skrypt = (
        "java -version 2>&1 | head -1; javac -version 2>&1; "
        "echo JAVA=$(command -v java) JAVA_HOME=$JAVA_HOME; "
        "[ -e /opt/test-services ] && echo WIDAC-USLUGI; "
        "touch /opt/test-programs/code/java/jdk-21/proba 2>/dev/null && echo ZAPIS-W-JDK; "
        "timeout -k 2 40 xvfb-run -a sh -c '"
        "jconsole >/dev/null 2>&1 & p=$!; ok=1; "
        "for i in $(seq 1 60); do "
        '[ -n "$(xdotool search --class sun-tools-jconsole-JConsole 2>/dev/null)" ] && { ok=0; break; }; '
        "sleep 0.5; done; kill $p 2>/dev/null; sleep 1; kill -9 $p 2>/dev/null; exit $ok'; "
        "echo JCONSOLE-KOD:$?; echo KONIEC"
    )
    narzedzie = registry.get("run_program")
    wynik = narzedzie.handler(
        harness.context(), narzedzie.parse({"polecenie": "bash", "argumenty": ["-c", skrypt], "limit_s": 120})
    )
    wyjscie = wynik.data["wyjscie"]
    assert "KONIEC" in wyjscie and "ZAPIS-W-JDK" not in wyjscie, wyjscie
    assert "WIDAC-USLUGI" not in wyjscie, wyjscie
    assert re.search(r'^(openjdk|java) version "21\.', wyjscie, re.MULTILINE), wyjscie
    assert re.search(r"^javac 21\.", wyjscie, re.MULTILINE), wyjscie
    assert "JAVA=/opt/test-programs/bin/java" in wyjscie, wyjscie
    assert "JCONSOLE-KOD:0" in wyjscie, wyjscie


def test_programy_pdf_czytaja_pliki_w_katalogach_danaco() -> None:
    """Profile AppArmor `gs` i `qpdf` wpuszczały tylko $HOME, /tmp, /mnt i /media — katalog roboczy
    zadania Nexusa (/opt/test-project/nexus/…) dostawał „Permission denied”,
    a z nim
    rasteryzacja PDF w ImageMagick i ocrmypdf (28.09.2026, naprawa: /etc/apparmor.d/local/{gs,qpdf})."""
    katalog = Path(
        tempfile.mkdtemp(prefix="test-pdf-", dir=REPO / ".tmp" if (REPO / ".tmp").is_dir() else REPO)
    )
    try:
        assert str(katalog).startswith(("/danaco/", "/opt/test-host_root/danaco-projects/")), katalog
        pdf = katalog / "proba.pdf"
        subprocess.run(["magick", "-size", "120x60", "xc:white", str(pdf)], check=True, timeout=60)
        for polecenie in (
            ["qpdf", "--check", str(pdf)],
            ["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=png16m", "-o", str(katalog / "o.png"), str(pdf)],
            ["magick", "-density", "50", str(pdf), str(katalog / "m.png")],
        ):
            wynik = subprocess.run(polecenie, capture_output=True, text=True, timeout=120, check=False)
            assert wynik.returncode == 0, (
                f"{polecenie[0]} nie czyta PDF w /danaco: {wynik.stderr.strip()[-200:]}"
            )
    finally:
        shutil.rmtree(katalog, ignore_errors=True)


def test_narzedzia_danaco_zwracaja_dane() -> None:
    """Narzędzia katalogu zasobów nie mogą po cichu zwracać zera (tak było z danaco-zasoby)."""
    statystyki = subprocess.run(
        ["danaco-zasoby", "statystyki"], capture_output=True, text=True, timeout=120, check=False
    ).stdout
    razem = re.search(r"razem\s+(\d+)", statystyki)
    assert razem and int(razem.group(1)) > 1000, f"danaco-zasoby statystyki: {statystyki.strip()[-200:]}"
    # Liczbę zestawów danaco-ikona podaje na stderr (stdout to sama tabela).
    zestawy = subprocess.run(
        ["danaco-ikona", "zestawy"], capture_output=True, text=True, timeout=120, check=False
    ).stderr
    liczba = re.search(r"(\d+) zestaw", zestawy)
    assert liczba and int(liczba.group(1)) > 100, f"danaco-ikona zestawy: {zestawy.strip()[-200:]}"


# --- Nexus: instrukcja agenta i opisy narzędzi ---------------------------------------------------


def test_instrukcja_i_narzedzia_agenta_wskazuja_istniejace_sciezki() -> None:
    """Ścieżki podawane modelowi w instrukcji i w opisach narzędzi istnieją na tym serwerze."""
    import nexus.tools  # noqa: F401  (rejestruje narzędzia)
    from nexus.agent.prompt import SUBAGENT_PROMPT, system_prompt
    from nexus.tools.base import registry

    teksty = {
        "instrukcja agenta": system_prompt(True, True, 3),
        "instrukcja podagenta": SUBAGENT_PROMPT,
        "opisy narzędzi": json.dumps(registry.definitions(), ensure_ascii=False),
    }
    zle = sorted(
        f"{zrodlo}: {sciezka}"
        for zrodlo, tekst in teksty.items()
        for trafienie in SCIEZKA.finditer(tekst)
        if (sciezka := _brakujaca(tekst, trafienie))
    )
    assert not zle, "ścieżki w instrukcji lub opisach narzędzi nie istnieją:\n" + "\n".join(zle)


# --- środowisko kont: pamięci podręczne poza katalogiem domowym ----------------------------------

PAM_ENV = Path("/etc/security/pam_env.conf")
PROFIL = Path("/etc/profile.d/51-danaco-cache.sh")


@pytest.mark.skipif(not PAM_ENV.is_file() or not PROFIL.is_file(), reason="brak konfiguracji środowiska kont")
def test_zmienne_pamieci_podrecznych_w_pam_i_profilu() -> None:
    """Zmienna tylko w pam_env.conf nie dociera do sesji bez PAM (aplikacja Claude, usługi, cron)
    i program wraca do katalogu domowego — tak powstał ~/.android, ~/.gradle i reszta bałaganu."""
    pam = {
        wiersz.split()[0]
        for wiersz in PAM_ENV.read_text(encoding="utf-8").splitlines()
        if wiersz.strip() and not wiersz.lstrip().startswith("#") and "DEFAULT=" in wiersz
    }
    profil = PROFIL.read_text(encoding="utf-8")
    brak = sorted(nazwa for nazwa in pam if not re.search(rf"\b{re.escape(nazwa)}=", profil))
    assert not brak, f"zmienne tylko w {PAM_ENV}, bez {PROFIL}: {', '.join(brak)}"


def test_wspolne_pamieci_podreczne_sa_zapisywalne() -> None:
    """Pamięć podręczna, do której konto nie może pisać, kieruje program z powrotem do ``$HOME``."""
    wspolne = [
        Path(os.environ[nazwa])
        for nazwa in ("NPM_CONFIG_CACHE", "PIP_CACHE_DIR", "UV_CACHE_DIR", "NLTK_DATA", "HF_HOME")
        if os.environ.get(nazwa, "").startswith("/opt/test-cache/")
    ]
    if not wspolne:
        pytest.skip("środowisko bez zmiennych pamięci podręcznych serwera")
    zle = sorted(str(sciezka) for sciezka in wspolne if sciezka.is_dir() and not os.access(sciezka, os.W_OK))
    assert not zle, f"konto {os.environ.get('USER')} nie może pisać do: {', '.join(zle)}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
