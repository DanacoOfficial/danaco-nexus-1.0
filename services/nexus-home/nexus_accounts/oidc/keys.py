# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/keys.py
# Responsibility:   Implements keys.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucze podpisu ES256 dostawcy OIDC w katalogu konfiguracji etapu.

Każdy klucz to plik ``<kid>.pem`` (PKCS#8, prawa 0600) w katalogu 0700. ``kid`` zaczyna się
znacznikiem czasu utworzenia, więc najnowszy klucz jest aktywny, a poprzedni zostaje w JWKS
przez ``RETENCJA`` od utworzenia następcy — dłużej niż sesja aplikacji (rodzina refresh, 30 dni):
aplikacja wylogowuje się ``id_token_hint`` z logowania, sprawdzanym bez wygaśnięcia.
"""

from __future__ import annotations

import fcntl
import os
import re
import secrets
import threading
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

ALGORYTM = "ES256"
RETENCJA = timedelta(days=31)
_KID = re.compile(r"^(\d{14})-[0-9a-f]{8}$")
_FORMAT_CZASU = "%Y%m%d%H%M%S"


class BrakKlucza(Exception):
    """Nie ma klucza podpisu, a katalog nie pozwala go założyć."""


@dataclass(frozen=True)
class Klucz:
    kid: str
    utworzony: datetime
    prywatny: ec.EllipticCurvePrivateKey

    @property
    def publiczny(self) -> ec.EllipticCurvePublicKey:
        return self.prywatny.public_key()

    def jwk(self) -> dict[str, Any]:
        dane = ECAlgorithm.to_jwk(self.publiczny, as_dict=True)
        return {**dane, "kid": self.kid, "alg": ALGORYTM, "use": "sig"}


def _czas_kid(kid: str) -> datetime:
    return datetime.strptime(kid.split("-", 1)[0], _FORMAT_CZASU).replace(tzinfo=UTC)


def _teraz() -> datetime:
    return datetime.now(UTC)


class MagazynKluczy:
    """Odczyt, zakładanie i rotacja kluczy; pamięć podręczna odświeża się po zmianie katalogu."""

    def __init__(self, katalog: Path) -> None:
        self.katalog = katalog
        self._blokada = threading.Lock()
        self._stan: tuple[int, list[Klucz]] | None = None

    def _wersja(self) -> int:
        try:
            return self.katalog.stat().st_mtime_ns
        except FileNotFoundError:
            return -1

    def _wczytaj(self) -> list[Klucz]:
        klucze: list[Klucz] = []
        if not self.katalog.is_dir():
            return klucze
        for plik in sorted(self.katalog.glob("*.pem")):
            if not _KID.match(plik.stem):
                continue
            prywatny = serialization.load_pem_private_key(plik.read_bytes(), password=None)
            if isinstance(prywatny, ec.EllipticCurvePrivateKey) and isinstance(prywatny.curve, ec.SECP256R1):
                klucze.append(Klucz(plik.stem, _czas_kid(plik.stem), prywatny))
        return sorted(klucze, key=lambda klucz: klucz.kid)

    def wszystkie(self) -> list[Klucz]:
        """Klucze z katalogu od najstarszego (także już poza okresem retencji)."""
        wersja = self._wersja()
        with self._blokada:
            if self._stan is None or self._stan[0] != wersja:
                self._stan = (wersja, self._wczytaj())
            return self._stan[1]

    def opublikowane(self, teraz: datetime | None = None) -> list[Klucz]:
        """Klucze do weryfikacji: aktywny i poprzednie, dopóki nie minie retencja od następcy."""
        teraz = teraz or _teraz()
        klucze = self.wszystkie()
        return [
            klucz
            for numer, klucz in enumerate(klucze)
            if numer == len(klucze) - 1 or klucze[numer + 1].utworzony + RETENCJA > teraz
        ]

    def publiczny(self, kid: str) -> ec.EllipticCurvePublicKey | None:
        return next((klucz.publiczny for klucz in self.opublikowane() if klucz.kid == kid), None)

    def aktywny(self) -> Klucz:
        """Najnowszy klucz; bez żadnego zakłada pierwszy (pod blokadą pliku — kilka procesów API).

        Usługa na serwerze ma katalog konfiguracji tylko do odczytu (``ProtectSystem=strict``),
        więc tam pierwszy klucz zakłada ``nexus-home-cli oidc-klucze pokaz``; tu zostaje ``BrakKlucza``.
        """
        klucze = self.wszystkie()
        if klucze:
            return klucze[-1]
        try:
            with self._blokada_pliku():
                if not self._wczytaj():
                    self._zapisz_nowy()
        except OSError as blad:
            raise BrakKlucza(f"Brak klucza podpisu w {self.katalog}: {blad.strerror}") from blad
        self._stan = None
        return self.wszystkie()[-1]

    def rotuj(self) -> str:
        """Zakłada nowy aktywny klucz i usuwa klucze po retencji; zwraca ``kid`` nowego."""
        with self._blokada_pliku():
            kid = self._zapisz_nowy()
        self._stan = None
        self.sprzataj()
        return kid

    def sprzataj(self, teraz: datetime | None = None) -> list[str]:
        """Usuwa pliki kluczy, których nie ma już w JWKS; zwraca ich ``kid``."""
        opublikowane = {klucz.kid for klucz in self.opublikowane(teraz)}
        usuniete = [klucz.kid for klucz in self.wszystkie() if klucz.kid not in opublikowane]
        for kid in usuniete:
            (self.katalog / f"{kid}.pem").unlink(missing_ok=True)
        self._stan = None
        return usuniete

    def przyjmij(self, zrodlo: Path) -> list[str]:
        """Kopiuje klucze ``<kid>.pem`` z katalogu ``zrodlo`` (na przykład Nexusa); zwraca ``kid`` nowych.

        Klucz o istniejącym ``kid`` i innej treści to ``ValueError`` — nic nie jest nadpisywane.
        """
        nowe: list[tuple[str, bytes]] = []
        for plik in sorted(zrodlo.glob("*.pem")):
            if not _KID.match(plik.stem):
                continue
            pem = plik.read_bytes()
            prywatny = serialization.load_pem_private_key(pem, password=None)
            if not isinstance(prywatny, ec.EllipticCurvePrivateKey) or not isinstance(
                prywatny.curve, ec.SECP256R1
            ):
                raise ValueError(f"Klucz {plik.stem} nie jest kluczem ES256 (P-256).")
            nowe.append((plik.stem, pem))
        przyjete: list[str] = []
        with self._blokada_pliku():
            for kid, pem in nowe:
                cel = self.katalog / f"{kid}.pem"
                if cel.exists():
                    if cel.read_bytes() != pem:
                        raise ValueError(f"Klucz {kid} istnieje w {self.katalog} z inną treścią.")
                    continue
                self._zapisz(kid, pem)
                przyjete.append(kid)
        self._stan = None
        return przyjete

    def _blokada_pliku(self) -> _BlokadaPliku:
        self.katalog.mkdir(mode=0o700, parents=True, exist_ok=True)
        return _BlokadaPliku(self.katalog / ".blokada")

    def _zapisz_nowy(self) -> str:
        teraz = _teraz()
        ostatni = self._wczytaj()
        # Nowy kid musi być większy od poprzedniego także przy rotacji w tej samej sekundzie.
        if ostatni and _czas_kid(ostatni[-1].kid) >= teraz.replace(microsecond=0):
            teraz = _czas_kid(ostatni[-1].kid) + timedelta(seconds=1)
        kid = f"{teraz.strftime(_FORMAT_CZASU)}-{secrets.token_hex(4)}"
        pem = ec.generate_private_key(ec.SECP256R1()).private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        )
        self._zapisz(kid, pem)
        return kid

    def _zapisz(self, kid: str, pem: bytes) -> None:
        tymczasowy = self.katalog / f".{kid}.tmp"
        deskryptor = os.open(tymczasowy, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(deskryptor, "wb") as plik:
            plik.write(pem)
        tymczasowy.rename(self.katalog / f"{kid}.pem")


class _BlokadaPliku:
    def __init__(self, sciezka: Path) -> None:
        self._sciezka = sciezka
        self._deskryptor = -1

    def __enter__(self) -> None:
        self._deskryptor = os.open(self._sciezka, os.O_RDWR | os.O_CREAT, 0o600)
        fcntl.flock(self._deskryptor, fcntl.LOCK_EX)

    def __exit__(self, *_: object) -> None:
        fcntl.flock(self._deskryptor, fcntl.LOCK_UN)
        os.close(self._deskryptor)


_MAGAZYNY: dict[Path, MagazynKluczy] = {}


def magazyn(katalog: Path) -> MagazynKluczy:
    """Magazyn kluczy katalogu (jeden na proces, żeby pamięć podręczna była wspólna)."""
    klucz = katalog.resolve()
    if klucz not in _MAGAZYNY:
        _MAGAZYNY[klucz] = MagazynKluczy(klucz)
    return _MAGAZYNY[klucz]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
