"""Publiczne pobieranie instalatorów: ``/pobierz/<plik>`` (bez logowania).

Pliki leżą w ``<data_dir>/pobieranie``; serwowane są wyłącznie nazwy z białej listy,
więc katalog nie może posłużyć do udostępnienia niczego innego. Sumy SHA-256 tych plików liczy
publikacja (``nexus-cli pobieranie --sumy`` zapisuje ``SUMY.json``), nie żądanie do API.

Klienci z wydania (Z53): bramka wydań buduje klientów do ``<wersja>/pobieranie`` razem
z ``MANIFEST.json`` (commit, wersja, sha256 każdego pliku; ``deploy/wydania/klienci.sh``).
Przy ``NEXUS_POBIERANIE_Z_WYDANIA=1`` plik z wersji, na której stoi etap, ma pierwszeństwo
przed plikiem z katalogu danych, a lista podaje jego wersję i commit. Publikacja zmienia się
wtedy razem z wersją — przy promocji i przy cofnięciu, jednym przełączeniem dowiązania, bez
kopiowania. Plik wersji o sumie innej niż w manifeście nie jest serwowany wcale (ani zastępczo
z katalogu danych). Domyślnie wyłączone: paczki z wersji zastępują to, co klienci pobierają dziś
(decyzje D04 i D22), więc przełącznik włącza się po akceptacji — najpierw w przedsionku.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import sys
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import FileResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/pobierz", tags=["pobieranie"])

# Nazwa pliku -> (typ MIME, opis).
DOWNLOADS: dict[str, tuple[str, str]] = {
    "nexus-android.apk": ("application/vnd.android.package-archive", "Aplikacja Android"),
    "nexus-desktop-setup.exe": ("application/vnd.microsoft.portable-executable", "Nexus Desktop (Windows)"),
    "nexus-rozszerzenie.zip": ("application/zip", "Rozszerzenie przeglądarki"),
}
#: Plik sum instalatorów z katalogu danych, zapisywany przy publikacji (``zapisz_sumy``).
PLIK_SUM = "SUMY.json"
_digests: dict[str, tuple[float, int, str]] = {}
_manifesty: dict[str, tuple[float, dict[str, Any]]] = {}
_sumy: dict[str, tuple[float, dict[str, Any]]] = {}
_bez_sumy: set[str] = set()


@dataclass(frozen=True)
class PlikWydania:
    """Plik klienta z wersji: ścieżka i dane z ``MANIFEST.json``."""

    sciezka: Path
    sha256: str
    wersja: str
    opis: str
    commit: str


def katalog_wydania() -> Path | None:
    """``<wersja>/pobieranie`` wersji, z której działa ten kod; poza układem wersji ``None``.

    Usługa etapu startuje w ``<wersja>/backend`` (moduł stąd: …/<wersja>/backend/nexus/api/modules)
    z interpreterem ``<wersja>/.venv`` — obie drogi prowadzą do tej samej wersji. W repozytorium
    i w testach żadna z nich nie ma ``pobieranie/MANIFEST.json``.
    """
    for wersja in (Path(__file__).resolve().parents[4], Path(sys.prefix).resolve().parent):
        katalog = wersja / "pobieranie"
        if (katalog / "MANIFEST.json").is_file():
            return katalog
    return None


def _manifest(katalog: Path) -> dict[str, Any]:
    plik = katalog / "MANIFEST.json"
    czas = plik.stat().st_mtime
    zapis = _manifesty.get(str(plik))
    if zapis is None or zapis[0] != czas:
        zapis = (czas, json.loads(plik.read_text(encoding="utf-8")))
        _manifesty[str(plik)] = zapis
    return zapis[1]


def _z_wydania(request: Request, name: str) -> PlikWydania | None:
    """Plik z wersji, gdy przełącznik jest włączony, a manifest wersji go wymienia."""
    if not request.app.state.settings.pobieranie_z_wydania:
        return None
    katalog = katalog_wydania()
    if katalog is None:
        return None
    try:
        manifest = _manifest(katalog)
    except (OSError, ValueError):
        logger.exception("MANIFEST.json klientów wersji nie do odczytu: %s", katalog)
        return None
    for wpis in manifest.get("pliki", []):
        if wpis.get("nazwa") == name and (katalog / name).is_file():
            return PlikWydania(
                sciezka=katalog / name,
                sha256=str(wpis.get("sha256", "")),
                wersja=str(manifest.get("wersja", "")),
                opis=str(manifest.get("opis", "")),
                commit=str(manifest.get("commit", "")),
            )
    return None


def _path(request: Request, name: str) -> Path | None:
    if name not in DOWNLOADS:
        return None
    candidate = request.app.state.settings.downloads_dir / name
    return candidate if candidate.is_file() else None


def _sha256(path: Path) -> str:
    """Suma pliku z wersji, liczona raz na zmianę pliku (kontrola zgodności z manifestem)."""
    stat = path.stat()
    cached = _digests.get(str(path))
    if cached and cached[0] == stat.st_mtime and cached[1] == stat.st_size:
        return cached[2]
    with path.open("rb") as handle:
        digest = hashlib.file_digest(handle, "sha256").hexdigest()
    _digests[str(path)] = (stat.st_mtime, stat.st_size, digest)
    return digest


def zapisz_sumy(katalog: Path) -> dict[str, dict[str, Any]]:
    """Publikacja instalatorów z katalogu danych: liczy SHA-256 i zapisuje obok nich ``SUMY.json``.

    Uruchamia ją operator po położeniu pliku (``nexus-cli pobieranie --sumy``), więc API przy
    żądaniu nie czyta instalatorów; zapis jest atomowy, a wpis niesie rozmiar i czas zmiany pliku,
    po których rozpoznaje plik podmieniony bez ponownej publikacji.
    """
    sumy: dict[str, dict[str, Any]] = {}
    for nazwa in DOWNLOADS:
        plik = katalog / nazwa
        if plik.is_file():
            stat = plik.stat()
            with plik.open("rb") as strumien:
                suma = hashlib.file_digest(strumien, "sha256").hexdigest()
            sumy[nazwa] = {"sha256": suma, "rozmiar": stat.st_size, "zmieniono_ns": stat.st_mtime_ns}
    docelowy = katalog / PLIK_SUM
    tymczasowy = docelowy.with_name(docelowy.name + ".nowy")
    tymczasowy.write_text(json.dumps(sumy, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tymczasowy.replace(docelowy)
    return sumy


def suma_opublikowana(plik: Path) -> str | None:
    """Suma z ``SUMY.json`` obok pliku; ``None``, gdy plik nie był publikowany albo zmienił się po niej."""
    zapis = plik.with_name(PLIK_SUM)
    try:
        czas = zapis.stat().st_mtime
        wpisy = _sumy.get(str(zapis))
        if wpisy is None or wpisy[0] != czas:
            wpisy = (czas, json.loads(zapis.read_text(encoding="utf-8")))
            _sumy[str(zapis)] = wpisy
        wpis = wpisy[1].get(plik.name)
        stat = plik.stat()
    except (OSError, ValueError):
        return None
    aktualny = (
        isinstance(wpis, dict)
        and wpis.get("rozmiar") == stat.st_size
        and wpis.get("zmieniono_ns") == stat.st_mtime_ns
    )
    if not aktualny:
        if str(plik) not in _bez_sumy:
            _bez_sumy.add(str(plik))
            logger.warning(
                "Instalator %s nie ma aktualnej sumy w %s — uruchom: nexus-cli pobieranie --sumy",
                plik.name,
                PLIK_SUM,
            )
        return None
    return str(wpis.get("sha256", "")) or None


async def _zgodny(plik: PlikWydania) -> bool:
    """Czy plik wersji ma sumę z manifestu; niezgodny nie jest serwowany (błąd w dzienniku)."""
    if await asyncio.to_thread(_sha256, plik.sciezka) == plik.sha256:
        return True
    logger.error("Plik klienta %s różni się od MANIFEST.json wersji — nie jest serwowany", plik.sciezka)
    return False


@router.get("")
async def list_downloads(request: Request) -> list[dict[str, Any]]:
    """Dostępne instalatory (strona startowa pokazuje brakujące jako „wkrótce”)."""
    result = []
    for name, (_mime, label) in DOWNLOADS.items():
        entry: dict[str, Any] = {"name": name, "label": label, "available": False}
        wydany = _z_wydania(request, name)
        if wydany is not None:
            if await _zgodny(wydany):
                stat = wydany.sciezka.stat()
                entry.update(
                    available=True,
                    size=stat.st_size,
                    updated_at=datetime.fromtimestamp(stat.st_mtime, UTC).isoformat(),
                    sha256=wydany.sha256,
                    version=wydany.wersja,
                    version_name=wydany.opis,
                    commit=wydany.commit,
                )
            result.append(entry)
            continue
        path = _path(request, name)
        if path is not None:
            stat = path.stat()
            entry["available"] = True
            entry["size"] = stat.st_size
            entry["updated_at"] = datetime.fromtimestamp(stat.st_mtime, UTC).isoformat()
            entry["sha256"] = suma_opublikowana(path)
        result.append(entry)
    return result


@router.api_route("/{name}", methods=["GET", "HEAD"])
async def download(name: str, request: Request) -> FileResponse:
    """Plik instalatora jako załącznik."""
    path: Path | None = None
    if name in DOWNLOADS:
        wydany = _z_wydania(request, name)
        if wydany is not None:
            path = wydany.sciezka if await _zgodny(wydany) else None
        else:
            path = _path(request, name)
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ten plik nie jest jeszcze dostępny do pobrania.")
    return FileResponse(
        path,
        media_type=DOWNLOADS[name][0],
        headers={
            "Content-Disposition": f"attachment; filename=\"{name}\"; filename*=UTF-8''{quote(name)}",
            "Cache-Control": "no-cache",
        },
    )
