"""Nieudane logowanie liczy zawsze tyle samo Argon2: czas odpowiedzi nie zdradza, czy konto jest."""

from __future__ import annotations

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from test_api import HEADERS, client, set_password, settings  # noqa: F401
from test_izolacja_kont import zaloz_konto

from nexus.api import auth
from nexus.config import Settings


class LicznikWeryfikacji(PasswordHasher):
    """Haszer liczący weryfikacje — miara pracy, od której zależy czas odpowiedzi logowania."""

    def __init__(self) -> None:
        super().__init__()
        self.weryfikacje = 0

    def verify(self, hash: str | bytes, password: str | bytes) -> bool:  # noqa: A002
        self.weryfikacje += 1
        return super().verify(hash, password)


def test_kazda_nieudana_proba_logowania_liczy_tyle_samo_argon2(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    """Czas odpowiedzi 401 nie może zdradzać, czy adres ma konto ani jaki jest login administratora."""
    set_password(settings)
    zaloz_konto(settings, "klient@example.com")
    licznik = LicznikWeryfikacji()
    monkeypatch.setattr(auth, "hasher", licznik)
    # Cztery nieudane próby z jednego adresu: limit prób testowej aplikacji (3) nie może ich przerwać.
    client.app.state.login_throttle = auth.LoginThrottle(50)

    praca: dict[str, int] = {}
    for login in ("klient@example.com", "nikt@example.com", "nieznany-login", "admin"):
        przed = licznik.weryfikacje
        odpowiedz = client.post(
            "/api/auth/login", json={"username": login, "password": "zle-haslo-123"}, headers=HEADERS
        )
        assert odpowiedz.status_code == 401
        praca[login] = licznik.weryfikacje - przed

    assert set(praca.values()) == {2}, praca
