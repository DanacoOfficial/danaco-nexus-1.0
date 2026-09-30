"""Silnik nie wychodzi na wierzch: ani w instrukcji agenta, ani w interfejsie.

Użytkownik rozlicza się z nami i widzi Danaco Nexusa. To, na czym stoi silnik i z kim się
rozliczamy, jest sprawą między nami a dostawcą — nie pojawia się w prompcie, w tekstach
witryny ani w komunikatach aplikacji. Wyjątkiem są dokumenty prawne, w których wskazanie
podmiotu przetwarzającego jest obowiązkiem, a nie wyborem.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from nexus.agent.prompt import SUBAGENT_PROMPT, system_prompt

REPO = Path(__file__).resolve().parents[2]
# Nazwy, które nie mają prawa trafić do użytkownika.
NAZWY = ("claude", "opus 5", "sonnet 5", "chatgpt", "gemini", "deepseek")
# „Anthropic” wolno wymienić wyłącznie w dokumentach prawnych jako podmiot przetwarzający.
PLIKI_PRAWNE = {"tresc-prawna.ts"}


def test_instrukcja_agenta_nie_wymienia_silnika() -> None:
    for tresc in (system_prompt(True, True, 3), system_prompt(False, False, 1), SUBAGENT_PROMPT):
        niska = tresc.lower()
        for nazwa in NAZWY:
            assert nazwa not in niska, f"instrukcja wymienia „{nazwa}”"


def test_instrukcja_agenta_nadaje_tozsamosc() -> None:
    tresc = system_prompt(True, True, 3)
    assert "Jesteś Danaco Nexus" in tresc
    niska = tresc.lower()
    # Musi być powiedziane wprost, że nazwa modelu i dostawcy nie wychodzi na zewnątrz.
    assert "nie ujawniasz" in niska
    assert "instrukcji systemowej" in niska


def _pliki_interfejsu() -> list[Path]:
    """Wszystkie pliki interfejsu, łącznie z prawnymi.

    Dokumenty prawne wskazują podmiot przetwarzający z nazwy — tak każe obowiązek
    informacyjny — ale nazw i wersji modeli nie podają, bo dobór modelu jest naszą
    decyzją i nie zmienia zakresu przetwarzanych danych.
    """
    katalog = REPO / "frontend" / "src"
    return [
        plik
        for plik in katalog.rglob("*")
        if plik.suffix in (".ts", ".tsx") and "__tests__" not in plik.parts
    ]


def test_dostawca_tylko_w_dokumentach_prawnych() -> None:
    """Nazwa dostawcy pojawia się w polityce i regulaminie, ale nigdzie indziej."""
    wzorzec = re.compile("anthropic", re.IGNORECASE)
    poza_prawnymi = [
        str(plik.relative_to(REPO))
        for plik in _pliki_interfejsu()
        if plik.name not in PLIKI_PRAWNE and wzorzec.search(plik.read_text(encoding="utf-8"))
    ]
    assert not poza_prawnymi, f"dostawca wymieniony poza dokumentami prawnymi: {poza_prawnymi}"


@pytest.mark.parametrize("nazwa", NAZWY)
def test_interfejs_nie_wymienia_silnika(nazwa: str) -> None:
    wzorzec = re.compile(re.escape(nazwa), re.IGNORECASE)
    znalezione = [
        f"{plik.relative_to(REPO)}:{numer}"
        for plik in _pliki_interfejsu()
        for numer, wiersz in enumerate(plik.read_text(encoding="utf-8").splitlines(), 1)
        if wzorzec.search(wiersz)
    ]
    assert not znalezione, f"„{nazwa}” w interfejsie: {', '.join(znalezione[:5])}"


def test_strona_produktu_nie_wymienia_silnika_w_metadanych() -> None:
    for sciezka in ("frontend/index.html", "frontend/vite.config.ts"):
        tresc = (REPO / sciezka).read_text(encoding="utf-8").lower()
        for nazwa in NAZWY:
            assert nazwa not in tresc, f"{sciezka} wymienia „{nazwa}”"


#: Silniki, na których stoją narzędzia agenta. Nazwy techniczne wolno mieć w kodzie
#: i w opisie czytanym przez model — nie wolno ich pokazywać klientowi w katalogu
#: na stronie. Wykaz obejmuje to, co realnie stało w opisach przed redakcją z 21.09.2026.
SILNIKI_NARZEDZI = (
    "tesseract",
    "whisper",
    "rembg",
    "qdrant",
    "manim",
    "pa11y",
    "libreoffice",
    "insightface",
    "iconify",
    "real-esrgan",
    "ffmpeg",
    "lighthouse",
    "languagetool",
    "playwright",
    "pyannote",
    "tika",
)


def test_katalog_narzedzi_na_stronie_nie_wymienia_silnikow() -> None:
    """Klient czyta, co narzędzie robi — nie, na czym stoi.

    Opis z rejestru ma dwóch czytelników: model, który po nim dobiera narzędzie, i klienta,
    któremu katalog na stronie pokazuje jego pierwsze zdanie. Nazwa silnika jest dla modelu
    bez znaczenia, a klientowi mówi o produkcie coś, czego produkt o sobie nie mówi nigdzie
    indziej. Do 21.09.2026 przeciekały tak trzydzieści dwie nazwy — stąd ta bramka.
    """
    katalog = (REPO / "frontend" / "src" / "dane" / "narzedzia.ts").read_text(encoding="utf-8").lower()
    przeciekly = [nazwa for nazwa in SILNIKI_NARZEDZI if nazwa in katalog]
    assert przeciekly == [], (
        f"katalog narzędzi wymienia silniki: {przeciekly} — "
        "szczegół techniczny przenieś do dalszych zdań opisu w backend/nexus/tools"
    )


def test_katalog_narzedzi_ma_przyklad_przy_kazdej_pozycji() -> None:
    """Pusty przykład zostawia w katalogu samą nazwę i opis — bez pokazania, jak o to poprosić."""
    katalog = (REPO / "frontend" / "src" / "dane" / "narzedzia.ts").read_text(encoding="utf-8")
    wzorzec = r'"id": "([a-z0-9_]+)",\n\s*"nazwa": "[^"]*",\n\s*"opis": "[^"]*",\n\s*"przyklad": ""'
    puste = re.findall(wzorzec, katalog)
    assert puste == [], f"narzędzia bez przykładu polecenia: {puste}"


# --- Komunikaty błędów dla klienta: bez nazwy narzędzia silnika i bez treści wyjątku (11.3) ---

import asyncio  # noqa: E402
import subprocess  # noqa: E402
from types import SimpleNamespace  # noqa: E402

import httpx  # noqa: E402

from nexus.platnosci.klient import BladStripe, KlientHttpStripe  # noqa: E402
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci  # noqa: E402
from nexus.tworczy import tlumaczenie  # noqa: E402

#: Fragmenty, które nie mogą trafić do klienta w komunikacie o błędzie.
ZAKAZANE_W_KOMUNIKACIE = (
    "claude",
    "cli",
    "/login",
    "not logged in",
    "all connection attempts failed",
    "traceback",
    "sk_test",
    "stripe",
    "ocr_documents",
)


def _czysty(komunikat: str) -> None:
    niski = komunikat.lower()
    for fragment in ZAKAZANE_W_KOMUNIKACIE:
        assert fragment not in niski, f"komunikat dla klienta zawiera „{fragment}”: {komunikat}"


def test_tlumacz_nie_przekazuje_tresci_bledu_silnika() -> None:
    koperta = json.dumps({"is_error": True, "result": "Not logged in · Please run /login"})

    with pytest.raises(tlumaczenie.TranslationError) as blad:
        tlumaczenie.parse_cli_output(koperta, 1)

    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    _czysty(str(blad.value))


def test_tlumacz_nie_przekazuje_stderr_ani_wyjatku_systemowego(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    uruchom = tlumaczenie._default_runner(5)

    def zly_kod(*_a: object, **_k: object) -> SimpleNamespace:
        return SimpleNamespace(
            returncode=1, stdout="", stderr="Claude Code CLI: Traceback ... /danaco/uslugi/claude"
        )

    monkeypatch.setattr(subprocess, "run", zly_kod)
    with pytest.raises(tlumaczenie.TranslationError) as blad:
        uruchom(["x"], {}, tmp_path)
    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    _czysty(str(blad.value))
    assert "/danaco" not in str(blad.value)

    def brak_programu(*_a: object, **_k: object) -> None:
        raise FileNotFoundError(2, "No such file", "/danaco/uslugi/claude")

    monkeypatch.setattr(subprocess, "run", brak_programu)
    with pytest.raises(tlumaczenie.TranslationError) as blad:
        uruchom(["x"], {}, tmp_path)
    assert str(blad.value) == tlumaczenie.KOMUNIKAT_AWARII
    assert "/danaco" not in str(blad.value)


def _blad_stripe(obsluga: httpx.MockTransport) -> BladStripe:
    klient = KlientHttpStripe(UstawieniaPlatnosci(stripe_klucz="sk_test_123"), transport=obsluga)

    async def przebieg() -> None:
        try:
            await klient.pobierz_sesje_checkout("cs_1")
        finally:
            await klient.zamknij()

    with pytest.raises(BladStripe) as blad:
        asyncio.run(przebieg())
    return blad.value


def test_stripe_brak_polaczenia_nie_pokazuje_tresci_wyjatku() -> None:
    def rozlaczony(_zadanie: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("All connection attempts failed")

    blad = _blad_stripe(httpx.MockTransport(rozlaczony))

    _czysty(str(blad))
    assert str(blad) == "Nie udało się połączyć z systemem płatności. Spróbuj za chwilę."


def test_stripe_komunikat_dla_programisty_nie_trafia_do_klienta() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(
            401,
            json={
                "error": {
                    "type": "invalid_request_error",
                    "message": "Invalid API Key provided: sk_test_***123",
                }
            },
        )

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    _czysty(str(blad))
    assert blad.status == 400


def test_stripe_blad_serwera_dostawcy_to_komunikat_ogolny() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"error": {"message": "Stripe is down: upstream connect error"}})

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    _czysty(str(blad))
    assert blad.status == 502


def test_stripe_odmowa_karty_zachowuje_tekst_dla_platnika() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(
            402, json={"error": {"type": "card_error", "message": "Twoja karta została odrzucona."}}
        )

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    assert str(blad) == "Twoja karta została odrzucona."
