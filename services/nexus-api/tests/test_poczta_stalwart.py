# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Serwer poczty Stalwart w repozytorium (deploy/poczta, platforma/caddy/mail.caddy repozytorium głównego).

Plan konfiguracji stosuje ``stalwart-cli apply`` na ns341156, a błąd w planie wychodzi dopiero
tam — w połowie stosowania. Testy pilnują tego, co da się sprawdzić bez serwera: budowy planu,
braku sekretów w repozytorium, ustaleń Załącznika C (nasłuchy, limity, nazwa hosta) i zgodności
jednostki z wersją instalowaną przez ``instaluj.sh``.
"""

from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

from nexus.config import KATALOG_PLATFORMY

KORZEN = Path(__file__).resolve().parents[2]
POCZTA = KORZEN / "deploy/poczta"
#: Plan końcowy (katalog tokenów poczty jako domyślny, konta bez poświadczeń) i plan pierwszego etapu
#: (konta z hasłami z plików). Oba generuje nexus-mail/serwer/scripts/render-host-plan.sh z jednego źródła.
PLAN = POCZTA / "konfiguracja.ndjson"
PLAN_START = POCZTA / "konfiguracja-start.ndjson"


def _modul_planu():
    spec = importlib.util.spec_from_file_location("plan_poczty", POCZTA / "plan.py")
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


plan_py = _modul_planu()


def _operacja(obiekt: str, plan: Path = PLAN) -> dict:
    (op,) = [op for op in plan_py.wczytaj(plan) if op["object"] == obiekt]
    return op


@pytest.mark.parametrize("plan", [PLAN, PLAN_START])
def test_plany_z_repozytorium_sa_poprawne_i_bez_jawnych_sekretow(plan: Path) -> None:
    operacje = plan_py.wczytaj(plan)
    assert plan_py.sprawdz(operacje) == []
    tekst = plan.read_text(encoding="utf-8")
    assert "BEGIN" not in tekst and '"secret":"' not in tekst
    hasla = [p for rodzaj, p in plan_py.pliki(operacje) if rodzaj == "haslo"]
    assert all(p.startswith("/etc/danaco/secrets/danaco-mail/passwords/") for p in hasla)


def test_plan_koncowy_bez_poswiadczen_kont_i_z_katalogiem_tokenow() -> None:
    """ADR-0032 pkt 3 i 4: po przełączeniu katalogu hasła kont nie obowiązują, więc plan ich nie ustawia."""
    tekst = PLAN.read_text(encoding="utf-8")
    assert "credentials" not in tekst
    assert [rodzaj for rodzaj, _ in plan_py.pliki(plan_py.wczytaj(PLAN)) if rodzaj == "haslo"] == []
    (katalog,) = _operacja("Directory")["value"].values()
    assert katalog["@type"] == "Oidc" and katalog["issuerUrl"] == "http://127.0.0.1:8913/mail-tokens"
    assert _operacja("Authentication")["value"] == {"directoryId": "#dir-nexus-mail-tokens"}
    domeny = {d["name"]: d["directoryId"] for d in _operacja("Domain")["value"].values()}
    assert domeny == {"danaco-nexus.pl": None, "nexus.mail.pl": "#dir-nexus-mail-tokens"}


def test_plan_pierwszego_etapu_bez_katalogu_tokenow_z_haslami_z_plikow() -> None:
    obiekty = [op["object"] for op in plan_py.wczytaj(PLAN_START)]
    assert "Directory" not in obiekty and "Authentication" not in obiekty


@pytest.mark.parametrize("plan", [PLAN, PLAN_START])
def test_plan_ma_slad_wiadomosci_i_uwierzytelnianie_nadawcow(plan: Path) -> None:
    (webhook,) = _operacja("WebHook", plan)["value"].values()
    assert webhook["url"] == "http://127.0.0.1:8913/internal/webhooks/stalwart"
    # Klucz podpisu czyta Stalwart ze swojego środowiska (stalwart.env), plan go nie zawiera.
    assert webhook["signatureKey"] == {"@type": "EnvironmentVariable", "variableName": "NEXUS_WEBHOOK_KEY"}
    obiekty = {op["object"] for op in plan_py.wczytaj(plan)}
    assert {"SenderAuth", "MtaStageAuth", "MtaExtensions", "SpamSettings", "SieveUserInterpreter"} <= obiekty
    assert _operacja("SieveUserInterpreter", plan)["value"] == {"maxRedirects": 3, "maxOutMessages": 3}


def test_skrzynki_systemowe_w_obu_domenach_i_administrator() -> None:
    konta = _operacja("Account", PLAN_START)["value"].values()
    nazwy = {f"{k['name']}{k['domainId']}" for k in konta}
    for domena in ("#dom-danaco-nexus-pl", "#dom-nexus-mail-pl"):
        for skrzynka in ("postmaster", "abuse", "dmarc", "tlsrpt"):
            assert f"{skrzynka}{domena}" in nazwy
    assert "noreply#dom-danaco-nexus-pl" in nazwy
    # Skrzynka obsługi klientów (decyzja właściciela z 28.09.2026), zwykłe konto bez roli Admin.
    (support,) = [k for k in konta if k["name"] == "support"]
    assert support["domainId"] == "#dom-danaco-nexus-pl" and support["roles"] == {"@type": "User"}
    assert support["credentials"]["0"]["secret"] == {
        "@plik": "/etc/danaco/secrets/danaco-mail/passwords/support@danaco-nexus.pl"
    }
    (admin,) = [k for k in konta if k["roles"]["@type"] == "Admin"]
    assert admin["credentials"]["0"]["allowedIps"] == {"127.0.0.1/32": True, "::1/128": True}
    nazwy_domen = {d["name"] for d in _operacja("Domain")["value"].values()}
    assert nazwy_domen == {"danaco-nexus.pl", "nexus.mail.pl"}
    for domena in _operacja("Domain")["value"].values():
        assert domena["dkimManagement"] == {"@type": "Manual"}
    # Konta końcowego planu te same, bez poświadczeń.
    konta_koncowe = {f"{k['name']}{k['domainId']}" for k in _operacja("Account")["value"].values()}
    assert konta_koncowe == nazwy


def test_podpis_dkim_obu_domen_kluczami_z_katalogu_sekretow() -> None:
    """Klucze r202609/e202609 w planie jako pliki z /etc/danaco/secrets (19.10.2026).

    Dawniej (MS-021) plan pomijał DkimSignature, a obiekty z 28.09 wskazywały dawny katalog kluczy:
    Stalwart nie mógł ich odczytać i wysyłał pocztę bez podpisu. Rotację nadal prowadzi płaszczyzna
    sterowania; nowy selektor trzeba dopisać do środowiska hosta (README, wiersz 5).
    """
    katalog = "/etc/danaco/secrets/danaco-mail/dkim"
    oczekiwane = {
        (f"#dom-{domena.replace('.', '-')}", selektor, typ, f"{katalog}/{domena}/{selektor}.key")
        for domena in ("danaco-nexus.pl", "nexus.mail.pl")
        for selektor, typ in (("r202609", "Dkim1RsaSha256"), ("e202609", "Dkim1Ed25519Sha256"))
    }
    for plan in (PLAN, PLAN_START):
        op = _operacja("DkimSignature", plan)
        assert op["@type"] == "upsert" and op["matchOn"] == ["selector", "domainId"]
        klucze = op["value"].values()
        assert {k["stage"] for k in klucze} == {"active"}
        assert {k["privateKey"]["@type"] for k in klucze} == {"File"}
        wpisy = {(k["domainId"], k["selector"], k["@type"], k["privateKey"]["filePath"]) for k in klucze}
        assert wpisy == oczekiwane


@pytest.mark.parametrize("plan", [PLAN, PLAN_START])
def test_nasluchy_wedlug_zalacznika_c_z_pop3_imap_i_managesieve(plan: Path) -> None:
    op = _operacja("NetworkListener", plan)
    assert op["@type"] == "reconcile"  # nasłuchy spoza planu (domyślne 443, 110) znikają
    nasluchy = {n["name"]: n for n in op["value"].values()}
    porty = {adres for n in nasluchy.values() for adres in n["bind"]}
    assert porty == {
        "[::]:25",
        "[::]:587",
        "[::]:465",
        "[::]:143",
        "[::]:993",
        "[::]:995",
        "[::]:4190",
        "127.0.0.1:8080",
    }
    assert nasluchy["submissions"]["tlsImplicit"] and nasluchy["imaps"]["tlsImplicit"]
    assert nasluchy["pop3s"]["tlsImplicit"] and not nasluchy["imap"]["tlsImplicit"]
    assert nasluchy["managesieve"]["protocol"] == "manageSieve"
    assert nasluchy["http"]["bind"] == {"127.0.0.1:8080": True}
    assert nasluchy["http"]["useTls"] is False and nasluchy["http"]["tlsImplicit"] is False


def test_limity_trasa_i_nazwa_hosta() -> None:
    # Poczta bez limitów wysyłania i odbierania: plan uzgadnia pustą listę dławików, więc dawne znikają.
    op = _operacja("MtaInboundThrottle")
    assert op["@type"] == "reconcile" and op["value"] == {}
    (dziennik,) = _operacja("Tracer")["value"].values()
    assert _operacja("Tracer")["@type"] == "reconcile"
    # Domyślne /var/log/stalwart jest tylko do odczytu przy ProtectSystem=strict.
    assert dziennik["path"] == "/danaco-nexus/danaco-mail/server/logs"
    # Limit dzienny całego serwera obowiązuje tylko w rozgrzewaniu IP (warmupMessagesPerDay).
    assert "MtaOutboundThrottle" not in {op["object"] for op in plan_py.wczytaj(PLAN)}
    assert _operacja("MtaStageRcpt")["value"]["maxRecipients"] == {"else": "100", "match": {}}
    assert _operacja("MtaStageData")["value"]["maxMessageSize"] == {
        "else": str(50 * 1024 * 1024),
        "match": {},
    }
    (mx,) = [r for r in _operacja("MtaRoute")["value"].values() if r["@type"] == "Mx"]
    assert mx["ipLookupStrategy"] == "v4Only"
    ustawienia = _operacja("SystemSettings")["value"]
    assert ustawienia["defaultHostname"] == "mail.danaco-nexus.pl"
    assert ustawienia["defaultCertificateId"] == "#cert-main"


def test_renderuj_wstawia_hasla_z_plikow(tmp_path: Path) -> None:
    haslo = tmp_path / "haslo"
    haslo.write_text("tajne-haslo\n", encoding="utf-8")
    plan = tmp_path / "plan.ndjson"
    plan.write_text(
        PLAN_START.read_text(encoding="utf-8").replace(
            "/etc/danaco/secrets/danaco-mail/passwords/noreply@danaco-nexus.pl", str(haslo)
        ),
        encoding="utf-8",
    )
    operacje = plan_py.wczytaj(plan)
    with pytest.raises(plan_py.BladPlanu, match="administrator@danaco-nexus.pl"):
        plan_py.renderuj(operacje)
    atrapy = plan_py.renderuj(operacje, atrapy=True)
    assert "@plik" not in atrapy and "tajne-haslo" not in atrapy
    for wiersz in atrapy.splitlines():
        json.loads(wiersz)
    # Tylko jedno konto z pliku z próby — reszta planu bez zmian.
    jeden = tmp_path / "jeden.ndjson"
    wiersz_kont = [w for w in plan.read_text(encoding="utf-8").splitlines() if '"object":"Account"' in w][0]
    op = json.loads(wiersz_kont)
    klucz_konta = "account-noreply-dom-danaco-nexus-pl"
    op["value"] = {klucz_konta: op["value"][klucz_konta]}
    jeden.write_text(
        '{"@type":"upsert","object":"Domain","matchOn":["name"],'
        '"value":{"dom-danaco-nexus-pl":{"name":"danaco-nexus.pl"}}}\n'
        + json.dumps(op, ensure_ascii=False)
        + "\n",
        encoding="utf-8",
    )
    wynik = plan_py.renderuj(plan_py.wczytaj(jeden))
    konto = json.loads(wynik.splitlines()[1])["value"][klucz_konta]
    assert konto["credentials"]["0"]["secret"] == "tajne-haslo"


@pytest.mark.parametrize(
    ("wiersz", "komunikat"),
    [
        (
            '{"@type":"upsert","object":"Account","matchOn":["name"],"value":{"a":{"name":"x","credentials":{"0":{"@type":"Password","secret":"jawne"}}}}}',
            "jawny sekret",
        ),
        (
            '{"@type":"upsert","object":"Domain","matchOn":["name"],"value":{"d":{"name":"x","opis":{"@plik":"/a"}}}}',
            "tylko w polu secret",
        ),
        (
            '{"@type":"update","object":"SystemSettings","value":{"defaultDomainId":"#brak"}}',
            "bez wcześniejszej operacji",
        ),
        (
            '{"@type":"upsert","object":"Domain","matchOn":["name"],"value":{"d":{"opis":"x"}}}',
            "brak pola dopasowania name",
        ),
        ('{"@type":"destroy","object":"Domain"}', "destroy"),
    ],
)
def test_sprawdz_odrzuca_bledne_plany(tmp_path: Path, wiersz: str, komunikat: str) -> None:
    plan = tmp_path / "plan.ndjson"
    plan.write_text(wiersz + "\n", encoding="utf-8")
    bledy = plan_py.sprawdz(plan_py.wczytaj(plan))
    assert any(komunikat in b for b in bledy), bledy


def test_zgodnosc_ze_schematem_wykrywa_pola_i_kodowanie(tmp_path: Path) -> None:
    schemat = {
        "objects": {"x:Domain": {"type": "object"}, "x:SystemSettings": {"type": "singleton"}},
        "schemas": {},
        "enums": {"Strategia": [{"name": "v4Only"}]},
        "fields": {
            "x:Domain": {
                "properties": {
                    "name": {"type": {"type": "string"}},
                    "aliases": {"type": {"type": "set", "class": {"type": "string"}}},
                    "strategia": {"type": {"type": "enum", "enumName": "Strategia"}},
                    "createdAt": {"type": {"type": "utcDateTime"}, "update": "serverSet"},
                }
            },
            "x:SystemSettings": {"properties": {"defaultHostname": {"type": {"type": "string"}}}},
        },
    }
    plan = tmp_path / "plan.ndjson"
    plan.write_text(
        '{"@type":"upsert","object":"Domain","matchOn":["name"],"value":{"d":{"name":"a.pl","aliases":["b.pl"],"strategia":"v4only","createdAt":"x","nieznane":1}}}\n'
        '{"@type":"update","object":"SystemSettings","value":{"defaultHostname":"mail.a.pl"}}\n',
        encoding="utf-8",
    )
    bledy = "\n".join(plan_py.zgodnosc_ze_schematem(plan_py.wczytaj(plan), schemat))
    assert "zbiór zapisany jako obiekt" in bledy
    assert "'v4only' spoza Strategia" in bledy
    assert "'createdAt' ustawia serwer" in bledy
    assert "'nieznane' nie istnieje" in bledy
    assert "SystemSettings" not in bledy


def test_jednostka_poczty_zgodna_z_instalacja() -> None:
    jednostka = (POCZTA / "danaco-mail-server.service").read_text(encoding="utf-8")
    wersja = re.search(r"^WERSJA=(\S+)$", (POCZTA / "instaluj.sh").read_text(encoding="utf-8"), re.M)
    assert wersja
    for wpis in (
        "User=danaco-nexus-mail-gateway",
        "AmbientCapabilities=CAP_NET_BIND_SERVICE",
        "LimitNOFILE=65536",
        "KillMode=process",
        "KillSignal=SIGINT",
        "Restart=on-failure",
        "EnvironmentFile=-/etc/danaco/secrets/danaco-mail/stalwart.env",
        f"ExecStart=/danaco-nexus/danaco-mail/server/app/{wersja[1]}/stalwart"
        " --config=/danaco-nexus/danaco-mail/server/app/config.json",
        "RequiresMountsFor=/danaco-nexus",
    ):
        assert wpis in jednostka.splitlines(), wpis
    assert json.loads((POCZTA / "config.json").read_text(encoding="utf-8")) == {
        "@type": "RocksDb",
        "path": "/danaco-nexus/danaco-mail/server/data/",
    }
    sciezka = (POCZTA / "danaco-mail-cert.path").read_text(encoding="utf-8")
    assert (
        "PathModified=/var/lib/caddy/certificates/acme-v02.api.letsencrypt.org-directory/mail.danaco-nexus.pl/mail.danaco-nexus.pl.crt"
        in sciezka
    )


def test_bez_wpisu_w_katalogu_programow_agenta() -> None:
    """Usługi z /danaco-nexus/danaco-services nie należą do katalogu programów agenta (decyzja
    właściciela)."""
    assert not (POCZTA / "rejestr-poczta.json").exists()
    instalacja = (POCZTA / "instaluj.sh").read_text(encoding="utf-8")
    polecenia = [w for w in instalacja.splitlines() if not w.lstrip().startswith("#")]
    for zakazane in ("zbuduj_indeks", "rejestr-poczta", 'install -D -m 0644 "$TMP/poczta.json"'):
        assert not any(zakazane in w for w in polecenia), zakazane
    # Jedyny kontakt z katalogiem: komunikat o zastanym wpisie, bez zapisu.
    wpisy = [w for w in polecenia if "catalog/registry" in w]
    assert wpisy and all(w.lstrip().startswith(("if [[ -f", "info ")) for w in wpisy), wpisy


def test_sprzatanie_dziennikow_poczty_po_30_dniach() -> None:
    usluga = (POCZTA / "danaco-mail-logs-cleanup.service").read_text(encoding="utf-8").splitlines()
    for wpis in (
        "Type=oneshot",
        "User=danaco-nexus-mail-gateway",
        "ReadWritePaths=/danaco-nexus/danaco-mail/server/logs",
        "ExecStart=/usr/bin/find /danaco-nexus/danaco-mail/server/logs -mindepth 1 -maxdepth 1 -type f"
        " -mtime +29 -print -delete",
    ):
        assert wpis in usluga, wpis
    zegar = (POCZTA / "danaco-mail-logs-cleanup.timer").read_text(encoding="utf-8").splitlines()
    assert {"OnCalendar=daily", "Persistent=true", "WantedBy=timers.target"} <= set(zegar)
    instalacja = (POCZTA / "instaluj.sh").read_text(encoding="utf-8")
    assert re.search(
        r'^JEDNOSTKI_POCZTY\+=" danaco-mail-logs-cleanup\.service danaco-mail-logs-cleanup\.timer"$',
        instalacja,
        re.M,
    )
    assert "danaco-mail-cert.path danaco-mail-cert.timer danaco-mail-logs-cleanup.timer" in instalacja
    assert "danaco-poczta-sondy.timer danaco-poczta-listy.timer; do" in instalacja


def test_sondy_stanu_i_list_dnsbl_z_powiadomieniem_przy_bledzie() -> None:
    """MS-085: porty poczty, kolejka, dysk co 15 minut i adres wychodzący na listach DNSBL raz na dobę."""
    for nazwa, tryb in (("sondy", "--stan"), ("listy", "--listy")):
        jednostka = (POCZTA / f"danaco-poczta-{nazwa}.service").read_text(encoding="utf-8").splitlines()
        assert "Type=oneshot" in jednostka
        assert f"ExecStart=/usr/local/sbin/danaco-poczta-sondy {tryb}" in jednostka
        assert "OnFailure=danaco-notify@%n.service" in jednostka
        zegar = (POCZTA / f"danaco-poczta-{nazwa}.timer").read_text(encoding="utf-8").splitlines()
        assert "WantedBy=timers.target" in zegar
    assert "OnUnitActiveSec=15min" in (POCZTA / "danaco-poczta-sondy.timer").read_text(encoding="utf-8")
    skrypt = (POCZTA / "danaco-poczta-sondy").read_text(encoding="utf-8")
    for port in ("25", "587", "465", "993", "995", "143", "4190"):
        assert re.search(rf"\b{port}\b", skrypt), port
    instalacja = (POCZTA / "instaluj.sh").read_text(encoding="utf-8")
    assert "danaco-poczta-sondy zarzadzanie.py config.json; do" in instalacja


def test_stalwart_i_caddy_z_uslug_nexusa_a_nie_z_katalogu_programow() -> None:
    """Usługi samego Nexusa leżą na ns341156 w /danaco-nexus/danaco-services (decyzja właściciela z
    28.09.2026).

    Katalog programów (/danaco-nexus/danaco-programs, w nim bin/) widzi piaskownica agenta — polecenie
    Stalwarta tam byłoby obejściem ukrycia.
    """
    for plik in (
        "danaco-mail-server.service",
        "zastosuj.sh",
        "danaco-mail-cert",
        "danaco-mail-logs-cleanup.service",
    ):
        tekst = (POCZTA / plik).read_text(encoding="utf-8")
        assert "/danaco-nexus/danaco-programs/" not in tekst, plik
    instalacja = (POCZTA / "instaluj.sh").read_text(encoding="utf-8")
    assert "/danaco-nexus/danaco-programs/stalwart" not in instalacja
    assert "/danaco-nexus/danaco-programs/caddy" not in instalacja
    assert re.search(r"^STALWART=/danaco-nexus/danaco-mail/server/app$", instalacja, re.M)
    assert re.search(r"^CADDY_BIN=/danaco-nexus/danaco-services/caddy/caddy$", instalacja, re.M)
    # Jedyny zapis w $PROGRAMY/bin to usunięcie dawnego dowiązania skryptu.
    zapisy = re.findall(r"^\s+(?:ln|install|rm)\b.*\$PROGRAMY/bin\S*", instalacja, re.M)
    assert [z.strip() for z in zapisy] == ['rm -f "$PROGRAMY/bin/stalwart-cli"'], zapisy
    # Dawne dowiązanie mogło wskazywać każdy z wcześniejszych katalogów Stalwarta.
    assert "../stalwart/* | ../uslugi/stalwart/* | ../serwery/stalwart/*)" in instalacja


def test_mta_sts_autoconfig_i_witryny_caddy() -> None:
    polityka = dict(
        wiersz.split(": ", 1)
        for wiersz in (POCZTA / "www/mta-sts/.well-known/mta-sts.txt")
        .read_text(encoding="utf-8")
        .splitlines()
    )
    assert polityka == {
        "version": "STSv1",
        "mode": "testing",
        "mx": "mail.danaco-nexus.pl",
        "max_age": "604800",
    }
    xml = ET.parse(POCZTA / "www/autoconfig/mail/config-v1.1.xml").getroot()
    assert {d.text for d in xml.iter("domain")} == {"danaco-nexus.pl", "nexus.mail.pl"}
    assert {s.findtext("port") for s in xml.iter("incomingServer")} == {"993", "995"}
    caddy = (KATALOG_PLATFORMY / "caddy" / "mail.caddy").read_text(encoding="utf-8")
    for naglowek in (
        "mail.danaco-nexus.pl {",
        "mta-sts.danaco-nexus.pl, mta-sts.nexus.mail.pl {",
        "autoconfig.danaco-nexus.pl, autoconfig.nexus.mail.pl {",
        "nexus.mail.pl, www.nexus.mail.pl {",
    ):
        assert f"\n{naglowek}\n" in caddy
    for katalog in re.findall(r"root \* /var/www/(\S+)", caddy):
        assert (POCZTA / "www" / katalog).is_dir(), katalog


@pytest.mark.parametrize(
    ("cel", "usuwa"),
    [
        ("../stalwart/0.16.24/stalwart-cli", True),
        ("../uslugi/stalwart/stalwart-cli", True),
        ("../serwery/stalwart/stalwart-cli", True),
        ("../inne/stalwart-cli", False),
    ],
)
def test_instalacja_sprzata_tylko_wlasne_dawne_polecenie(tmp_path: Path, cel: str, usuwa: bool) -> None:
    """--sprawdz: dawne bin/stalwart-cli z każdego wcześniejszego katalogu Stalwarta, cudze zostaje."""
    programy = tmp_path / "programy"
    (programy / "bin").mkdir(parents=True)
    (programy / "bin" / "stalwart-cli").symlink_to(cel)
    (programy / "catalog" / "registry").mkdir(parents=True)
    (programy / "catalog" / "registry" / "poczta.json").write_text("{}", encoding="utf-8")
    wynik = subprocess.run(
        ["bash", str(POCZTA / "instaluj.sh"), "--sprawdz", "--programy", str(programy)]
        + ["--stalwart", str(tmp_path / "stalwart"), "--dziennik", str(tmp_path / "dziennik.log")],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )

    wyjscie = wynik.stdout + wynik.stderr
    assert ("ZROBIŁBYM: usunięcie dawnego polecenia" in wyjscie) is usuwa, wyjscie[-2000:]
    assert "UWAGA: w katalogu programów agenta jest" in wyjscie, wyjscie[-2000:]
    # --sprawdz niczego nie zmienia: ani dowiązania, ani wpisu w katalogu.
    assert (programy / "bin" / "stalwart-cli").is_symlink()
    assert (programy / "catalog" / "registry" / "poczta.json").read_text(encoding="utf-8") == "{}"


def test_identyfikator_przyjmuje_none_tylko_dla_pola_nullable() -> None:
    typ = {"type": "objectId", "nullable": True}
    assert plan_py._typ_zgodny(None, typ, {}, "pole") == []
    assert plan_py._typ_zgodny("abc", typ, {}, "pole") == []
    assert plan_py._typ_zgodny(None, {"type": "objectId"}, {}, "pole") == ["pole: oczekiwany identyfikator"]
    assert plan_py._typ_zgodny(5, typ, {}, "pole") == ["pole: oczekiwany identyfikator"]


# --- klient IMAP: stronicowanie listy i wyszukiwanie z nadawcą spoza ASCII (mail.py) ---


class _AtrapaImap:
    """Minimalne połączenie IMAP: zwraca z góry ustalone UID-y i zapisuje polecenia SEARCH."""

    def __init__(self, uids: list[int]) -> None:
        self.uids = uids
        self.literal: bytes | None = None
        self.wyszukiwania: list[tuple[tuple[str, ...], bytes | None]] = []

    def select(self, mailbox: str, readonly: bool = False) -> tuple[str, list[bytes]]:
        return "OK", [str(len(self.uids)).encode()]

    def uid(self, command: str, *args: str) -> tuple[str, list[bytes]]:
        assert command == "SEARCH"
        self.wyszukiwania.append((args, self.literal))
        self.literal = None
        return "OK", [" ".join(str(uid) for uid in self.uids).encode()]


def _klient(uids: list[int], utf8: bool = False):  # type: ignore[no-untyped-def]
    from nexus.mail import MailClient, MailConfig

    klient = MailClient(MailConfig(login="biuro", password="x", address="biuro@example.pl"))
    klient.imap = _AtrapaImap(uids)  # type: ignore[assignment]
    klient.utf8 = utf8
    klient._headers = lambda page: [{"uid": uid, "from": []} for uid in page]  # type: ignore[method-assign]
    return klient


def test_lista_poczty_total_to_rozmiar_folderu_na_kazdej_stronie() -> None:
    """Folder 100 wiadomości, strona 60: ``total`` = 100 także po doładowaniu (BUG-01)."""
    klient = _klient(list(range(1, 101)))

    pierwsza = klient.list_messages(limit=60)
    assert pierwsza["total"] == 100
    assert len(pierwsza["messages"]) == 60
    assert pierwsza["more"] is True

    kursor = pierwsza["messages"][0]["uid"]
    druga = klient.list_messages(limit=60, before_uid=kursor)
    assert kursor == 41
    assert druga["total"] == 100
    assert [m["uid"] for m in druga["messages"]] == list(range(1, 41))
    assert druga["more"] is False


def test_kryteria_nadawca_spoza_ascii_nie_skleja_sie_z_fraza_text() -> None:
    from nexus.mail import kryteria_wyszukiwania

    kryteria, literal, klient = kryteria_wyszukiwania([], "faktura", "Żółć", utf8=False)
    assert kryteria == ["TEXT"]
    assert literal == "faktura"
    assert klient == "Żółć"
    assert "Żółć faktura" not in [literal, *kryteria]


def test_kryteria_nadawca_spoza_ascii_bez_frazy_idzie_jako_literal_from() -> None:
    from nexus.mail import kryteria_wyszukiwania

    assert kryteria_wyszukiwania(["UNSEEN"], "", "Żółć", utf8=False) == (["UNSEEN", "FROM"], "Żółć", "")
    assert kryteria_wyszukiwania([], "faktura", "Żółć", utf8=True) == (
        ["FROM", '"Żółć"', "TEXT"],
        "faktura",
        "",
    )
    assert kryteria_wyszukiwania([], "", "jan", utf8=False) == (["FROM", '"jan"'], None, "")


def test_wyszukiwanie_z_nadawca_spoza_ascii_filtruje_nadawce_po_stronie_klienta() -> None:
    klient = _klient([1, 2, 3])
    nadawcy = {1: "Żółć Sp. z o.o.", 2: "Ktoś Inny", 3: "żółć sklep"}
    klient._headers = lambda page: sorted(  # type: ignore[method-assign]
        ({"uid": uid, "from": [{"name": nadawcy[uid], "email": f"a{uid}@example.pl"}]} for uid in page),
        key=lambda m: m["uid"],
        reverse=True,
    )

    wynik = klient.search(text="faktura", sender="Żółć")

    ((argumenty, literal),) = klient.imap.wyszukiwania  # type: ignore[union-attr]
    assert argumenty == ("TEXT", '"faktura"')
    assert literal is None
    assert [m["uid"] for m in wynik["messages"]] == [3, 1]
    assert wynik["total"] == 2
    assert wynik["more"] is False
