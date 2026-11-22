# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Jednostki systemd z szablonów i wartości serwera ns341156.

Platforma repozytorium głównego trzyma wyłącznie szablony (`platforma/jednostki/szablony`)
i plik wartości serwera; gotowe jednostki renderuje się do repozytorium konfiguracji serwera, a do
/etc/systemd/system wdraża je danaco-config-deploy (`deploy/instalacja.sh` tylko sprawdza zgodność).
"""

from __future__ import annotations

import importlib.util
import pwd
import re
import subprocess
import sys
from pathlib import Path
from types import ModuleType

import pytest

from nexus.config import KATALOG_PLATFORMY
from nexus.sciezki_programow import UKLAD, katalog_programu

KORZEN = Path(__file__).resolve().parents[2]
SYSTEMD = KATALOG_PLATFORMY / "jednostki"
RENDERER = SYSTEMD / "renderuj.py"
WARTOSCI_NS341156 = KATALOG_PLATFORMY / "kontrole" / "wartosci-ns341156.env"
PRODUKCJA = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus"
PRZEDSIONEK = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus"
SEKRETY = "/etc/danaco/secrets/danaco-nexus-1.0/nexus"
KATALOGI_PROGRAMOW = tuple(f"{katalog_programu(pozycja)}/" for pozycja in UKLAD)


def _renderer() -> ModuleType:
    spec = importlib.util.spec_from_file_location("renderuj_jednostki", RENDERER)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def _uruchom(*argumenty: str, renderer: Path = RENDERER) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(renderer), *argumenty], capture_output=True, text=True, check=False
    )


def _szablony() -> list[Path]:
    return sorted((SYSTEMD / "szablony").glob("*.szablon"))


def _zaleznosci(jednostka: str) -> dict[str, set[str]]:
    """Jednostki z wierszy After=, Wants= i Requires= (wszystkie wystąpienia)."""
    wynik: dict[str, set[str]] = {"After": set(), "Wants": set(), "Requires": set()}
    for wiersz in jednostka.splitlines():
        klucz, _, wartosc = wiersz.partition("=")
        if klucz in wynik:
            wynik[klucz].update(wartosc.split())
    return wynik


def test_aplikacja_startuje_po_valkey(tmp_path: Path) -> None:
    """API, worker i przedsionek potrzebują Valkey (kolejka, zdarzenia) — przy zimnym starcie
    nie mogą wstać przed nim ani bez niego. Przed oddzieleniem przedsionek korzysta z Valkey
    produkcji."""
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    for nazwa in (
        "danaco-nexus-api.service",
        "danaco-nexus-worker.service",
        "danaco-nexus-staging.service",
        "danaco-nexus-worker-staging.service",
    ):
        zaleznosci = _zaleznosci((tmp_path / nazwa).read_text(encoding="utf-8"))
        assert "danaco-nexus-valkey.service" in zaleznosci["Wants"] & zaleznosci["After"], nazwa
        # Wants, nie Requires: restart Valkey nie może zabierać ze sobą API ani zadań w toku.
        assert "danaco-nexus-valkey.service" not in zaleznosci["Requires"], nazwa


APLIKACJA = (
    "danaco-nexus-api.service",
    "danaco-nexus-worker.service",
    "danaco-nexus-staging.service",
    "danaco-nexus-worker-staging.service",
)
#: Przełączniki, które psują piaskownicę bwrap (agent, terminal modułu Kod): zakrywają części /proc albo
#: blokują przestrzenie nazw — bwrap nie zamontuje własnego /proc.
PSUJA_BWRAP = ("ProtectKernelTunables=", "ProtectKernelLogs=", "ProtectHostname=", "RestrictNamespaces=")


def test_utwardzenie_i_limity_aplikacji(tmp_path: Path) -> None:
    """Utwardzenie zgodne z bwrap, limity pamięci, pierwszeństwo baz przy rywalizacji o procesor."""
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    jednostki = {
        p.name: p.read_text(encoding="utf-8").splitlines() for p in tmp_path.iterdir() if p.is_file()
    }
    for nazwa in APLIKACJA:
        wiersze = jednostki[nazwa]
        for wpis in (
            "CapabilityBoundingSet=",
            "PrivateDevices=true",
            "ProtectProc=invisible",
            "SystemCallArchitectures=native",
            "RestrictSUIDSGID=true",
            "LockPersonality=true",
        ):
            assert wpis in wiersze, f"{nazwa}: {wpis}"
        assert not [w for w in wiersze if w.startswith(PSUJA_BWRAP)], nazwa
        assert [w for w in wiersze if w.startswith("MemoryMax=")], nazwa
        # Program ponad limit (także polecenie terminala modułu Kod w API) ginie sam, usługa zostaje.
        assert "OOMPolicy=continue" in wiersze, nazwa
        # To samo konto co PostgreSQL: RemoveIPC= skasowałby jego pamięć dzieloną przy zatrzymaniu usług.
        assert not [w for w in wiersze if w.startswith("RemoveIPC=")], nazwa
    for nazwa in ("danaco-nexus-worker.service", "danaco-nexus-worker-staging.service"):
        assert {"OOMPolicy=continue", "MemorySwapMax=0"} <= set(jednostki[nazwa]), nazwa
    for nazwa in ("postgres", "valkey", "qdrant"):
        assert "CPUWeight=200" in jednostki[f"danaco-nexus-{nazwa}.service"], nazwa
    assert "RequiresMountsFor=/danaco-nexus" in jednostki["danaco-nexus-languagetool.service"]


def _wartosc_jednostki(wiersze: list[str], klucz: str) -> list[str]:
    return [w.partition("=")[2] for w in wiersze if w.startswith(f"{klucz}=")]


def test_languagetool_planowe_zatrzymanie_to_nie_awaria(tmp_path: Path) -> None:
    """Java kończy się kodem 143 na SIGTERM; bez SuccessExitStatus każdy restart wołał OnFailure=."""
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    wiersze = (tmp_path / "danaco-nexus-languagetool.service").read_text(encoding="utf-8").splitlines()
    assert "143" in " ".join(_wartosc_jednostki(wiersze, "SuccessExitStatus")).split()
    assert "OnFailure=danaco-notify@%n.service" in wiersze


def test_terminal_ma_katalog_sesji_konta_z_uid_uzytkownika_jednostki(tmp_path: Path) -> None:
    """Terminal modułu Kod zakłada zakres ``systemd-run --user``: jednostka API i przedsionka niesie
    ``XDG_RUNTIME_DIR`` konta z ``User=`` i zostawia ten jeden katalog widoczny mimo ``ProtectHome``.

    W jednostce systemowej ``%U`` to UID menedżera (0), więc UID pochodzi z pliku wartości;
    ``ProtectHome=true`` zakrywa ``/run/user`` (``systemd-run --user`` kończy się „Operation not
    permitted”), stąd ``tmpfs`` z ``BindReadOnlyPaths=``.
    """
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    wartosci = _renderer().wczytaj_wartosci(WARTOSCI_NS341156)
    for nazwa, uzytkownik, uid in (
        # Etap B podziału kont: API i przedsionek na koncie agenta (NEXUS_ETAP_B_*, STAGING_ETAP_B_*).
        ("danaco-nexus-api.service", "NEXUS_ETAP_B_UZYTKOWNIK", "NEXUS_ETAP_B_UID"),
        ("danaco-nexus-staging.service", "STAGING_ETAP_B_UZYTKOWNIK", "STAGING_ETAP_B_UID"),
    ):
        wiersze = (tmp_path / nazwa).read_text(encoding="utf-8").splitlines()
        katalog = f"/run/user/{wartosci[uid]}"
        assert f"XDG_RUNTIME_DIR={katalog}" in _wartosc_jednostki(wiersze, "Environment"), nazwa
        assert _wartosc_jednostki(wiersze, "ProtectHome") == ["tmpfs"], nazwa
        assert _wartosc_jednostki(wiersze, "BindReadOnlyPaths") == [f"-{katalog}"], nazwa
        # ReadWritePaths= nie odwraca zakrycia /run/user, a brak katalogu w tmpfs zatrzymałby start (226).
        assert not [p for p in _wartosc_jednostki(wiersze, "ReadWritePaths") if p.startswith("/run/")], nazwa
        assert _wartosc_jednostki(wiersze, "User") == [wartosci[uzytkownik]], nazwa
        try:
            zapisany = pwd.getpwnam(wartosci[uzytkownik]).pw_uid
        except KeyError:
            continue  # konto usług istnieje tylko na serwerze
        assert str(zapisany) == wartosci[uid], f"{uid} w pliku wartości różni się od UID konta na hoście"


@pytest.mark.skipif(not Path("/usr/bin/systemd-analyze").exists(), reason="brak systemd-analyze")
def test_ocena_bezpieczenstwa_aplikacji(tmp_path: Path) -> None:
    """Kryterium: systemd-analyze security — API ≤ 5,0, proces roboczy ≤ 6,5 (przed utwardzeniem: 8,3)."""
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    for nazwa, prog in zip(APLIKACJA, (5.0, 6.5, 5.0, 6.5), strict=True):
        ocena = subprocess.run(
            ["/usr/bin/systemd-analyze", "security", "--offline=true", str(tmp_path / nazwa)],
            capture_output=True,
            text=True,
            check=False,
            timeout=60,
        ).stdout
        poziom = re.search(r"Overall exposure level for \S+: ([0-9.]+)", ocena)
        assert poziom and float(poziom[1]) <= prog, f"{nazwa}: {poziom[1] if poziom else ocena[-300:]}"


def test_bez_ukladu_starego_serwera() -> None:
    """Gotowe jednostki starego serwera (danaco-server, konto danaco-serwis) nie wracają do repozytorium.

    Leżały w ``deploy/systemd`` (dziś ``platforma/jednostki``) obok szablonów, a instalator miał tryb
    „stary” domyślnie — ktoś,
    kto instalował „jak zawsze”, mógł wdrożyć układ, którego już nie ma.
    """
    gotowe = [p.name for p in SYSTEMD.iterdir() if p.suffix in {".service", ".timer", ".target", ".path"}]
    assert not gotowe, gotowe
    assert "NEXUS_UKLAD" not in (KORZEN / "deploy" / "instalacja.sh").read_text(encoding="utf-8")
    ze_starym_kontem = [
        str(p.relative_to(KORZEN))
        for p in (KORZEN / "deploy").rglob("*")
        if p.is_file()
        and "archiwum" not in p.parts
        and "danaco-serwis" in p.read_text(encoding="utf-8", errors="ignore")
    ]
    assert not ze_starym_kontem, ze_starym_kontem


def _zapis(jednostka: str) -> set[str]:
    """Ścieżki ze wszystkich wierszy ReadWritePaths= jednostki."""
    return {
        sciezka
        for wiersz in jednostka.splitlines()
        if wiersz.startswith("ReadWritePaths=")
        for sciezka in wiersz.removeprefix("ReadWritePaths=").split()
    }


def test_wartosci_ns341156_daja_uklad_planu(tmp_path: Path) -> None:
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    jednostki = {p.name: p.read_text(encoding="utf-8") for p in tmp_path.iterdir() if p.is_file()}
    uslugi = {nazwa: tekst for nazwa, tekst in jednostki.items() if nazwa.endswith(".service")}
    assert len(jednostki) == len(_szablony())
    # Powiadomienie o awarii to ogólnoserwerowa jednostka danaco-notify@ spoza platformy Nexusa.
    assert "danaco-powiadom@.service" not in uslugi
    for nazwa in POZA_KONTAMI_NEXUSA:
        uslugi.pop(nazwa)
    # W repozytorium nie ma już wyrenderowanych jednostek — tylko szablony i renderer.
    assert not [p for p in SYSTEMD.iterdir() if p.suffix in {".service", ".timer", ".target"}]

    for nazwa, tekst in jednostki.items():
        naglowek = tekst.splitlines()[:2]
        assert naglowek[0].startswith("# Wygenerowane z danaco-config: "), nazwa
        assert naglowek[1].startswith("# Wygenerowano z szablonu platforma/jednostki/szablony/"), nazwa
        # Jednostki nie mogą zależeć od drzewa roboczego — przełączenie gałęzi zmieniałoby produkcję.
        wiersze = tekst.splitlines()
        obce_sciezki = (
            "/danaco/projekty",
            "/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus/",
            "danaco-serwis",
        )
        for obce in (*obce_sciezki, "danaco-projekty"):
            assert not [w for w in wiersze if obce in w and not w.startswith("Documentation=")], (
                f"{nazwa}: {obce}"
            )
        # Wpis bez wartości zeruje ustawienie, np. pusty ReadWritePaths= kasuje wcześniejsze.
        # Wyjątek zamierzony: pusty CapabilityBoundingSet= to pusty zbiór uprawnień.
        puste = re.findall(r"^([A-Za-z]+)=[ \t]*$", tekst, re.MULTILINE)
        assert not [klucz for klucz in puste if klucz != "CapabilityBoundingSet"], nazwa
        # Programy usług z katalogów sciezki_programow (usługi Nexusa w /danaco-nexus/danaco-services).
        for program in re.findall(r"/danaco/(?:programy|uslugi)/[^\s]+", tekst):
            assert f"{program}/".startswith(KATALOGI_PROGRAMOW), f"{nazwa}: {program}"

    # Usługi samego Nexusa biorą programy z /danaco-nexus/danaco-services — także Javę; z
    # /danaco-nexus/danaco-programs nic.
    for nazwa, usluga in (
        ("danaco-nexus-postgres.service", "postgresql"),
        ("danaco-nexus-valkey.service", "valkey"),
        ("danaco-nexus-qdrant.service", "qdrant"),
        ("danaco-nexus-languagetool.service", "languagetool"),
        ("danaco-nexus-cloud.service", "frankenphp"),
        ("danaco-nexus-cloud-cron.service", "frankenphp"),
        ("danaco-nexus-cloud-staging.service", "frankenphp"),
        ("danaco-nexus-cloud-cron-staging.service", "frankenphp"),
    ):
        start = [w for w in uslugi[nazwa].splitlines() if w.startswith("ExecStart=")]
        assert len(start) == 1 and f"/danaco-nexus/danaco-services/{usluga}/" in start[0], f"{nazwa}: {start}"
    programy = {p for t in uslugi.values() for p in re.findall(r"/danaco-nexus/danaco-programs/[^\s]+", t)}
    assert programy == set(), programy
    languagetool = uslugi["danaco-nexus-languagetool.service"].splitlines()
    (start,) = [w for w in languagetool if w.startswith("ExecStart=")]
    assert start.startswith("ExecStart=/danaco-nexus/danaco-services/runtimes/java/jdk-21/bin/java "), start

    wartosci = _renderer().wczytaj_wartosci(WARTOSCI_NS341156)
    konta_przedsionka = {
        "danaco-nexus-staging.service",
        "danaco-nexus-worker-staging.service",
        "danaco-nexus-valkey-staging.service",
        "danaco-nexus-cloud-staging.service",
        "danaco-nexus-cloud-cron-staging.service",
        "danaco-nexus-media-staging.service",
    }
    # Etap B podziału kont (19.10.2026): usługi z sesjami Code CLI w procesie przejściowo na koncie agenta.
    etap_b = {
        "danaco-nexus-api.service",
        "danaco-nexus-api-replika.service",
        "danaco-nexus-worker.service",
        "danaco-nexus-worker-2.service",
        "danaco-nexus-media.service",
        "danaco-nexus-monitor.service",
        "danaco-nexus-agent-cli-production@.service",
        "danaco-nexus-agent-cli-staging@.service",
        "danaco-nexus-staging.service",
        "danaco-nexus-worker-staging.service",
        "danaco-nexus-media-staging.service",
        "danaco-nexus-code-cli@.service",
    }
    assert wartosci["NEXUS_UZYTKOWNIK"] == wartosci["STAGING_UZYTKOWNIK"] == "danaco-nexus"
    for nazwa, tekst in uslugi.items():
        wiersze = tekst.splitlines()
        # Konto usług Nexusa z wartości (NEXUS_UZYTKOWNIK/NEXUS_GRUPA, danaco-nexus); etap B — *_ETAP_B_*.
        przedrostek = "STAGING" if nazwa in konta_przedsionka else "NEXUS"
        if nazwa.startswith("danaco-nexus-accounts"):
            przedrostek = "NEXUS_ACCOUNTS"
        if nazwa in etap_b:
            przedrostek += "_ETAP_B"
        konto = wartosci[f"{przedrostek}_UZYTKOWNIK"]
        grupa = wartosci[f"{przedrostek}_GRUPA"]
        assert f"User={konto}" in wiersze and f"Group={grupa}" in wiersze, nazwa
        assert "Environment=LANG=C.UTF-8" in wiersze, nazwa
        # Każda usługa Nexusa zgłasza upadek e-mailem — także przy samoczynnym restarcie.
        assert "OnFailure=danaco-notify@%n.service" in wiersze, nazwa
        montowania = [w for w in wiersze if w.startswith("RequiresMountsFor=")]
        assert montowania in ([], ["RequiresMountsFor=/danaco-nexus"]), nazwa

    for nazwa in ("danaco-nexus-api.service", "danaco-nexus-worker.service"):
        wiersze = uslugi[nazwa].splitlines()
        assert f"WorkingDirectory={PRODUKCJA}/current/backend" in wiersze, nazwa
        assert any(w.startswith(f"ExecStart={PRODUKCJA}/current/.venv/bin/python -m ") for w in wiersze)
        assert f"EnvironmentFile={SEKRETY}/production/nexus.env" in wiersze, nazwa
        assert f"EnvironmentFile={SEKRETY}/production/production.env" in wiersze, nazwa
        assert _zapis(uslugi[nazwa]) == {f"{PRODUKCJA}/data", f"{PRODUKCJA}/data/uzytkownicy"}

    for nazwa in ("danaco-nexus-staging.service", "danaco-nexus-worker-staging.service"):
        wiersze = uslugi[nazwa].splitlines()
        assert f"WorkingDirectory={PRZEDSIONEK}/current/backend" in wiersze, nazwa
        assert any(w.startswith(f"ExecStart={PRZEDSIONEK}/current/.venv/bin/python -m ") for w in wiersze)
        assert f"EnvironmentFile={SEKRETY}/staging/staging.env" in wiersze, nazwa
        assert f"Environment=HOME={PRZEDSIONEK}/data" in wiersze, nazwa
        # Przedsionek pisze tylko u siebie; z produkcji dostaje wyłącznie gniazda bazy i Valkey.
        zapis = _zapis(uslugi[nazwa])
        assert f"{PRZEDSIONEK}/data" in zapis, nazwa
        assert zapis - {f"{PRZEDSIONEK}/data"} <= {wartosci["STAGING_GNIAZDA"]}, nazwa

    konfiguracja = f"{PRODUKCJA}/config"
    assert f"hba_file={konfiguracja}/postgres/pg_hba.conf" in uslugi["danaco-nexus-postgres.service"]
    # Mapa pg_ident dla roli aplikacji bez superużytkownika.
    assert f"ident_file={konfiguracja}/postgres/pg_ident.conf" in uslugi["danaco-nexus-postgres.service"]
    assert f"valkey-server {konfiguracja}/valkey/valkey.conf" in uslugi["danaco-nexus-valkey.service"]
    assert f"--config-path {konfiguracja}/qdrant/config.yaml" in uslugi["danaco-nexus-qdrant.service"]
    assert f"--config {konfiguracja}/chmura/Caddyfile" in uslugi["danaco-nexus-cloud.service"]
    for nazwa in ("danaco-nexus-cloud.service", "danaco-nexus-cloud-cron.service"):
        assert f"{PRODUKCJA}/data/uzytkownicy/chmura" in _zapis(uslugi[nazwa]), nazwa
    # Chmura testowa przedsionka: osobny Nextcloud na danych i konfiguracji przedsionka — nic z produkcji.
    assert f"--config {PRZEDSIONEK}/config/chmura/Caddyfile" in uslugi["danaco-nexus-cloud-staging.service"]
    for nazwa in ("danaco-nexus-cloud-staging.service", "danaco-nexus-cloud-cron-staging.service"):
        wiersze = uslugi[nazwa].splitlines()
        assert _zapis(uslugi[nazwa]) == {f"{PRZEDSIONEK}/data/nextcloud", f"{PRZEDSIONEK}/data/tmp"}, nazwa
        assert f"Environment=PHP_INI_SCAN_DIR={PRZEDSIONEK}/config/chmura/php" in wiersze, nazwa
        assert not [w for w in wiersze if PRODUKCJA in w and not w.startswith("Documentation=")], nazwa

    # Klucz API Qdranta: Qdrant dostaje go z pliku środowiska (bez pliku nie wstaje).
    qdrant = uslugi["danaco-nexus-qdrant.service"].splitlines()
    assert f"EnvironmentFile={SEKRETY}/production/qdrant.env" in qdrant

    # Kontrola cykliczna: lekka diagnostyka co 5 minut z kodu wydania, bez zapytań online.
    kontrola = uslugi["danaco-nexus-monitor.service"].splitlines()
    assert f"ExecStart={PRODUKCJA}/current/deploy/nexus-cli.sh doctor --cykliczny" in kontrola
    assert not [w for w in kontrola if "--online" in w]
    zegar = jednostki["danaco-nexus-monitor.timer"].splitlines()
    assert "OnCalendar=*-*-* 06,18:00:00 Europe/Warsaw" in zegar and "WantedBy=timers.target" in zegar

    # Raport marży planów: z kodu wydania Nexus Home (faktury i księga kredytów), w poniedziałek rano.
    raport = uslugi["danaco-nexus-margin-report.service"].splitlines()
    home = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus-home/current"
    assert f"ExecStart={home}/deploy/nexus-home-cli.sh produkcja marza --wyslij" in raport
    zegar = jednostki["danaco-nexus-margin-report.timer"].splitlines()
    assert "OnCalendar=Mon *-*-* 07:00:00 Europe/Warsaw" in zegar and "WantedBy=timers.target" in zegar

    # Target uruchamia każdą usługę, która się do niego instaluje — od ns341156 także przedsionek.
    target = jednostki["danaco-nexus.target"]
    chciane = {j for w in target.splitlines() if w.startswith("Wants=") for j in w.split("=", 1)[1].split()}
    do_targetu = {n for n, t in uslugi.items() if "WantedBy=danaco-nexus.target" in t.splitlines()}
    assert {
        "danaco-nexus-staging.service",
        "danaco-nexus-worker-staging.service",
        "danaco-nexus-cloud-staging.service",
    } <= do_targetu
    assert "danaco-nexus-cloud-cron-staging.timer" in chciane
    # Procesy wymagane przez wydanie (deploy/wydania/aplikacja.sh, sprawdz_jednostki_procesow) instalują się
    # do targetu; włącza je wiersz danaco-nexus.target.wants/… w enabled.tsv repozytorium konfiguracji
    # serwera, tak jak repliki, mowę i indeksowanie (opcjonalne). Alarmy idą z timers.target.
    assert {
        "danaco-nexus-media.service",
        "danaco-nexus-notify.service",
        "danaco-nexus-cleanup.service",
        "danaco-nexus-media-staging.service",
        "danaco-nexus-notify-staging.service",
        "danaco-nexus-cleanup-staging.service",
    } | PROCESY_OPCJONALNE <= do_targetu
    assert "WantedBy=timers.target" in jednostki["danaco-nexus-alerts.timer"].splitlines()


def test_renderer_odrzuca_to_co_daloby_zla_jednostke() -> None:
    renderuj = _renderer()
    wartosci = {"KONTO": "danaco-nexus", "JEZYK": "", "FLAGA": "tak"}

    assert renderuj.renderuj("User=@KONTO@\n", wartosci) == "User=danaco-nexus\n"
    # Wiersz warunkowy: pusta wartość go usuwa, niepusta zostawia bez znacznika.
    assert renderuj.renderuj("A=1\n@?JEZYK@Environment=LANG=@JEZYK@\nB=2\n", wartosci) == "A=1\nB=2\n"
    assert renderuj.renderuj("@?FLAGA@Wants=x.service\n", wartosci) == "Wants=x.service\n"

    bledne = {
        "User=@JEZYK@\n": "jest pusta",
        "User=@BRAK@\n": "brak BRAK",
        "  @?FLAGA@Wants=x.service\n": "na początku wiersza",
        "User=@konto@\n": "nierozpoznany symbol @konto@",
    }
    for szablon, komunikat in bledne.items():
        with pytest.raises(renderuj.BladSzablonu, match=komunikat):
            renderuj.renderuj(szablon, wartosci)
    with pytest.raises(renderuj.BladSzablonu, match="wyłącza go pusta wartość"):
        renderuj.renderuj("@?FLAGA@Wants=x.service\n", {"FLAGA": "nie"})


def test_plik_wartosci_czytaja_tak_samo_renderer_i_powloka(tmp_path: Path) -> None:
    renderuj = _renderer()
    wartosci = renderuj.wczytaj_wartosci(WARTOSCI_NS341156)
    # Każdy symbol szablonów ma wartość, a plik nie ma wartości bez czytelnika: poza szablonami
    # wolno tylko wartościom, które czyta wskazany kod (decyzje serwera sprawdzane w doctor).
    kontrole = KORZEN / "backend" / "nexus" / "kontrole"
    poza_szablonami = {
        "LIMIT_CZASU_ZADANIA_MIN": kontrole / "limit_czasu.py",
        "STAGING_CHMURA_ADRES": KORZEN / "deploy" / "chmura" / "staging.sh",
    }
    symbole = {
        s for p in _szablony() for s in re.findall(r"@\??([A-Z][A-Z0-9_]*)@", p.read_text(encoding="utf-8"))
    }
    # Ten sam plik czyta renderer plików usług (platforma/kontrole/renderuj.py, symbole {{NAZWA}}).
    szablony_uslug = [
        p for p in (KORZEN / "deploy").rglob("*.szablon") if p.is_file() and SYSTEMD not in p.parents
    ]
    for szablon in szablony_uslug:
        symbole |= set(re.findall(r"\{\{([A-Z][A-Z0-9_]*)\}\}", szablon.read_text(encoding="utf-8")))
    # Katalog sekretów chmury podają skrypty instalacji (instalacja.sh, chmura/staging.sh), nie plik wartości.
    symbole -= {"CHMURA_SEKRETY"}
    assert symbole | set(poza_szablonami) == set(wartosci), (symbole | set(poza_szablonami)) ^ set(wartosci)
    for nazwa, czytelnik in poza_szablonami.items():
        assert nazwa in czytelnik.read_text(encoding="utf-8"), czytelnik

    wypisz = f'for n in {" ".join(wartosci)}; do printf "%s=%s\\n" "$n" "${{!n}}"; done'
    skrypt = f'set -euo pipefail; set -a; . "{WARTOSCI_NS341156}"; {wypisz}'
    wynik = subprocess.run(["bash", "-c", skrypt], capture_output=True, text=True, check=False)
    assert wynik.returncode == 0, wynik.stderr[-300:]
    assert wynik.stdout.splitlines() == [f"{n}={w}" for n, w in wartosci.items()]

    zly = tmp_path / "zly.env"
    for tresc, komunikat in (
        ("A=a b\n", "spoza"),
        ('A="a"\n', "spoza"),
        ("A=1\nA=2\n", "drugi raz"),
        ("a=1\n", "oczekiwano"),
    ):
        zly.write_text(tresc, encoding="utf-8")
        with pytest.raises(renderuj.BladSzablonu, match=komunikat):
            renderuj.wczytaj_wartosci(zly)


def test_renderer_nie_zapisuje_w_katalogu_szablonow(tmp_path: Path) -> None:
    """Zapis do platforma/jednostki zaśmieciłby repozytorium gotowymi jednostkami."""
    kopia = tmp_path / "systemd"
    kopia.mkdir()
    (kopia / "renderuj.py").write_bytes(RENDERER.read_bytes())
    (kopia / "danaco-nexus.target").write_text("oryginał\n", encoding="utf-8")

    wynik = _uruchom(
        "--wartosci",
        str(WARTOSCI_NS341156),
        "--do",
        str(kopia),
        "--szablony",
        str(SYSTEMD / "szablony"),
        renderer=kopia / "renderuj.py",
    )

    assert wynik.returncode == 2 and "katalog szablonów" in wynik.stderr, wynik.stderr
    assert (kopia / "danaco-nexus.target").read_text(encoding="utf-8") == "oryginał\n"
    assert sorted(p.name for p in kopia.iterdir()) == ["danaco-nexus.target", "renderuj.py"]


INSTALACJA = KORZEN / "deploy" / "instalacja.sh"


def _sprawdz_jednostki(projekt: Path, cel: Path) -> subprocess.CompletedProcess[str]:
    """``sprawdz_jednostki`` z deploy/instalacja.sh z katalogiem ``cel`` zamiast /etc/systemd/system."""
    skrypt = (
        "set -euo pipefail\n"
        f"eval \"$(sed -n '/^sprawdz_jednostki() {{/,/^}}/p' {INSTALACJA})\"\n"
        'sudo() { echo "instalacja nie wywołuje sudo w tej funkcji: $*" >&2; return 99; }\n'
        f"PROJEKT={projekt} PLATFORMA={projekt}/platforma"
        f" WARTOSCI_JEDNOSTEK={projekt}/platforma/kontrole/{WARTOSCI_NS341156.name}"
        f" JEDNOSTKI_SYSTEMD={cel}\n"
        f"cd {projekt}\n"
        "sprawdz_jednostki\n"
    )
    return subprocess.run(
        ["bash", "-c", skrypt],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
        stdin=subprocess.DEVNULL,
    )


def test_instalacja_sprawdza_jednostki_wdrozone_z_repozytorium_konfiguracji(tmp_path: Path) -> None:
    """Instalacja niczego nie kopiuje do katalogu jednostek; porównuje wdrożone pliki z szablonami."""
    projekt = tmp_path / "projekt"
    (projekt / "platforma" / "kontrole").mkdir(parents=True)
    (projekt / "platforma" / "jednostki").mkdir()
    (projekt / "platforma" / "jednostki" / "renderuj.py").write_bytes(RENDERER.read_bytes())
    (projekt / "platforma" / "jednostki" / "szablony").symlink_to(SYSTEMD / "szablony")
    (projekt / "platforma" / "kontrole" / WARTOSCI_NS341156.name).write_bytes(WARTOSCI_NS341156.read_bytes())
    (projekt / ".venv" / "bin").mkdir(parents=True)
    (projekt / ".venv" / "bin" / "python").symlink_to(sys.executable)
    cel = tmp_path / "systemd-system"

    pusty = _sprawdz_jednostki(projekt, cel)
    assert pusty.returncode == 1, pusty.stderr[-2000:]
    assert "BRAK     danaco-nexus-api.service" in pusty.stderr
    assert "danaco-config-deploy --deploy" in pusty.stderr
    assert not cel.exists(), "sprawdzenie zapisało jednostki"

    # Stan po danaco-config-deploy: pliki wyrenderowane z szablonów, z nadpisaniami *.service.d.
    assert _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(cel)).returncode == 0
    zgodny = _sprawdz_jednostki(projekt, cel)
    assert zgodny.returncode == 0, zgodny.stderr[-2000:]

    (cel / "danaco-nexus-api.service.d" / "api-gateway.conf").write_text("[Service]\n", encoding="utf-8")
    rozjazd = _sprawdz_jednostki(projekt, cel)
    assert rozjazd.returncode == 1
    assert "RÓŻNICA  danaco-nexus-api.service.d/api-gateway.conf" in rozjazd.stderr


@pytest.mark.parametrize(
    ("srodowisko", "komunikat"),
    [
        ({"NEXUS_SERWER": "nie-ma-takiego"}, "brak pliku wartości"),
        ({"NEXUS_KONTO": "inne-konto"}, "NEXUS_UZYTKOWNIK=danaco-nexus, a instalacja ma inne-konto"),
        ({"NEXUS_DANE": "/inne/dane"}, "PRODUCTION_DANE="),
    ],
)
def test_instalacja_odrzuca_rozjazd_z_plikiem_wartosci(srodowisko: dict[str, str], komunikat: str) -> None:
    """Rozjazd parametrów z plikiem wartości zatrzymuje instalację przed pierwszym krokiem."""
    wynik = subprocess.run(
        ["bash", str(INSTALACJA)],
        # Kopia budowy nie leży obok repozytorium głównego: platformę wskazuje się jawnie.
        env={
            "PATH": "/usr/bin:/bin",
            "NEXUS_REPOZYTORIUM_GLOWNE": str(KATALOG_PLATFORMY.parent),
            **srodowisko,
        },
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
        stdin=subprocess.DEVNULL,
    )

    assert wynik.returncode == 2, wynik.stdout[-1000:] + wynik.stderr[-1000:]
    assert komunikat in wynik.stderr
    assert "==" not in wynik.stdout, "instalacja zaczęła kroki mimo rozjazdu"


def test_oddzielony_przedsionek_nie_siega_katalogow_produkcji(tmp_path: Path) -> None:
    """Po oddzieleniu przedsionka: konto przedsionka, gniazda przez katalog wspólny, własny Valkey."""
    tekst = WARTOSCI_NS341156.read_text(encoding="utf-8")
    for nazwa, wartosc in (
        ("STAGING_UZYTKOWNIK", "danaco-nexus-test"),
        ("STAGING_GRUPA", "danaco-nexus-test"),
        ("STAGING_ETAP_B_UZYTKOWNIK", "danaco-nexus-test"),
        ("STAGING_ETAP_B_GRUPA", "danaco-nexus-test"),
        ("STAGING_GNIAZDA", "/run/danaco-nexus-sockets/nexus-1.0"),
        ("GNIAZDA_WSPOLNE", "/run/danaco-nexus-sockets/nexus-1.0"),
        ("STAGING_VALKEY", "danaco-nexus-valkey-staging.service"),
    ):
        tekst = re.sub(rf"^{nazwa}=.*$", f"{nazwa}={wartosc}", tekst, flags=re.MULTILINE)
    wartosci = tmp_path / "wartosci.env"
    wartosci.write_text(tekst, encoding="utf-8")
    wynik = _uruchom("--wartosci", str(wartosci), "--do", str(tmp_path / "jednostki"))
    assert wynik.returncode == 0, wynik.stderr
    jednostki = {
        p.name: p.read_text(encoding="utf-8") for p in (tmp_path / "jednostki").iterdir() if p.is_file()
    }

    for nazwa in (
        "danaco-nexus-staging.service",
        "danaco-nexus-worker-staging.service",
        "danaco-nexus-valkey-staging.service",
    ):
        wiersze = jednostki[nazwa].splitlines()
        assert "User=danaco-nexus-test" in wiersze and "Group=danaco-nexus-test" in wiersze, nazwa
        # Poza wpisem dokumentacji żaden wiersz nie wskazuje katalogów produkcji.
        assert not [w for w in wiersze if PRODUKCJA in w and not w.startswith("Documentation=")], nazwa
    for nazwa in ("danaco-nexus-staging.service", "danaco-nexus-worker-staging.service"):
        zaleznosci = _zaleznosci(jednostki[nazwa])
        assert "danaco-nexus-valkey-staging.service" in zaleznosci["Wants"] & zaleznosci["After"], nazwa
        assert "danaco-nexus-valkey.service" not in zaleznosci["Wants"] | zaleznosci["After"], nazwa
    assert _zapis(jednostki["danaco-nexus-staging.service"]) == {
        f"{PRZEDSIONEK}/data",
        "/run/danaco-nexus-sockets/nexus-1.0",
    }
    postgres = jednostki["danaco-nexus-postgres.service"]
    assert f"unix_socket_directories={PRODUKCJA}/data/run,/run/danaco-nexus-sockets/nexus-1.0" in postgres
    # Z „-”: brak katalogu gniazd przedsionka nie może zatrzymać bazy produkcji.
    assert "-/run/danaco-nexus-sockets/nexus-1.0" in _zapis(postgres)
    valkey = jednostki["danaco-nexus-valkey-staging.service"]
    assert f"--unixsocket {PRZEDSIONEK}/data/run/valkey.sock" in valkey
    assert "WantedBy=danaco-nexus-staging.service" in valkey.splitlines()


def test_postgres_ma_katalog_gniazd_wspolnych_dla_sync() -> None:
    """Serwer Sync Nexus One sięga bazy przez katalog gniazd wspólnych, nie przez grupę danaco-nexus.

    Przedsionek zostaje na koncie i gniazdach produkcji (decyzja właściciela 04.10.2026).
    """
    renderuj = _renderer()
    wartosci = renderuj.wczytaj_wartosci(WARTOSCI_NS341156)
    assert wartosci["GNIAZDA_WSPOLNE"] == "/run/danaco-nexus-sockets/nexus-1.0"
    assert wartosci["STAGING_GNIAZDA"] == (
        "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/run"
    )
    szablon = (SYSTEMD / "szablony" / "danaco-nexus-postgres.service.szablon").read_text(encoding="utf-8")
    jednostka = renderuj.renderuj(szablon, wartosci)
    assert f"unix_socket_directories={PRODUKCJA}/data/run,/run/danaco-nexus-sockets/nexus-1.0" in jednostka
    assert "ReadWritePaths=-/run/danaco-nexus-sockets/nexus-1.0" in jednostka


#: Górne granice pamięci i liczby zadań każdej długo działającej usługi Nexusa (MemoryMax, TasksMax).
#: Bez nich wyciek pamięci albo burza procesów jednej usługi (publiczna chmura, baza wiedzy) zabiera
#: serwer pozostałym — domyślnie systemd daje ``MemoryMax=infinity`` i TasksMax z całego systemu.
LIMITY_USLUG = {
    "danaco-nexus-api.service": ("8G", "4096"),
    "danaco-nexus-staging.service": ("4G", "2048"),
    "danaco-nexus-worker.service": ("40%", "4096"),
    "danaco-nexus-worker-staging.service": ("16%", "2048"),
    "danaco-nexus-cloud.service": ("4G", "1024"),
    "danaco-nexus-cloud-cron.service": ("2G", "256"),
    "danaco-nexus-cloud-staging.service": ("2G", "512"),
    "danaco-nexus-cloud-cron-staging.service": ("1G", "128"),
    "danaco-nexus-qdrant.service": ("4G", "1024"),
    "danaco-nexus-postgres.service": ("8G", "512"),
    "danaco-nexus-valkey.service": ("1536M", "128"),
    "danaco-nexus-valkey-staging.service": ("512M", "64"),
    "danaco-nexus-languagetool.service": ("3G", "256"),
    "danaco-nexus-home.service": ("2G", "512"),
    "danaco-nexus-home-staging.service": ("1G", "256"),
    "danaco-nexus-media.service": ("28%", "2048"),
    "danaco-nexus-media-staging.service": ("12%", "1024"),
    "danaco-nexus-notify.service": ("1G", "256"),
    "danaco-nexus-notify-staging.service": ("1G", "256"),
    "danaco-nexus-cleanup.service": ("1G", "256"),
    "danaco-nexus-cleanup-staging.service": ("1G", "256"),
    "danaco-nexus-speech.service": ("6G", "512"),
    "danaco-nexus-indexer.service": ("3G", "256"),
    "danaco-nexus-api-replika.service": ("8G", "4096"),
    "danaco-nexus-worker-2.service": ("20%", "4096"),
    "danaco-nexus-code-cli@.service": ("3G", "512"),
    "danaco-nexus-accounts.service": ("2G", "512"),
    "danaco-nexus-accounts-staging.service": ("1G", "256"),
    "danaco-nexus-agent-cli-production@.service": ("6G", "1024"),
    "danaco-nexus-agent-cli-staging@.service": ("6G", "1024"),
    "danaco-nexus-occ-production@.service": ("1G", "128"),
    "danaco-nexus-occ-staging@.service": ("1G", "128"),
}
#: Jednostki z szablonów platformy działające poza kontami Nexusa: stosy Nexus Mail i Nexus One (Docker)
#: oraz agregaty SEO na koncie serwera Caddy.
POZA_KONTAMI_NEXUSA = frozenset(
    {
        "danaco-nexus-mail@.service",
        "danaco-nexus-one@.service",
        "danaco-nexus-one-threats@.service",
        "danaco-nexus-seo-aggregates.service",
    }
)
#: Procesy włączane osobno (skalowanie, dokumentacja/eksploatacja/SKALOWANIE.md): nie w Wants= targetu.
PROCESY_OPCJONALNE = {
    "danaco-nexus-api-replika.service",
    "danaco-nexus-worker-2.service",
    "danaco-nexus-speech.service",
    "danaco-nexus-indexer.service",
}


def test_kazda_usluga_ma_limit_pamieci_i_zadan(tmp_path: Path) -> None:
    wynik = _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path))
    assert wynik.returncode == 0, wynik.stderr
    # Krótkie zadania z timerów nie są usługami stałymi.
    krotkie = {
        "danaco-nexus-monitor.service",
        "danaco-nexus-margin-report.service",
        "danaco-nexus-alerts.service",
        "danaco-nexus-home-check.service",
        "danaco-nexus-one-chromium-check.service",
        *POZA_KONTAMI_NEXUSA,
    }
    uslugi = {p.name for p in tmp_path.glob("*.service") if p.name not in krotkie}
    assert uslugi == set(LIMITY_USLUG), uslugi ^ set(LIMITY_USLUG)
    for nazwa, (pamiec, zadania) in LIMITY_USLUG.items():
        wiersze = (tmp_path / nazwa).read_text(encoding="utf-8").splitlines()
        assert _wartosc_jednostki(wiersze, "MemoryMax") == [pamiec], nazwa
        assert _wartosc_jednostki(wiersze, "TasksMax") == [zadania], nazwa


def test_dwa_procesy_robocze_dziela_limit_pamieci_jednego(tmp_path: Path) -> None:
    """D23: nadpisanie pierwszej instancji i szablon drugiej sumują się do limitu z szablonu pierwszej."""
    assert _uruchom("--wartosci", str(WARTOSCI_NS341156), "--do", str(tmp_path)).returncode == 0
    pierwsza = (tmp_path / "danaco-nexus-worker.service").read_text(encoding="utf-8").splitlines()
    nadpisanie = (tmp_path / "danaco-nexus-worker.service.d" / "memory.conf").read_text(encoding="utf-8")
    druga = (tmp_path / "danaco-nexus-worker-2.service").read_text(encoding="utf-8").splitlines()
    for klucz in ("MemoryHigh", "MemoryMax"):
        (z_szablonu,) = _wartosc_jednostki(pierwsza, klucz)
        (po_podziale,) = _wartosc_jednostki(nadpisanie.splitlines(), klucz)
        assert _wartosc_jednostki(druga, klucz) == [po_podziale], klucz
        assert 2 * int(po_podziale.removesuffix("%")) == int(z_szablonu.removesuffix("%")), klucz
