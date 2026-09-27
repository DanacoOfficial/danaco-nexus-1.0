"""Plan właściciela: bez limitów, ale poza cennikiem, Stripe i zakupem."""

from __future__ import annotations

from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.model import STATUS_AKTYWNA
from nexus.platnosci.plany import KATALOG, PLAN_BEZ_LIMITU, do_kupienia, pozycja_katalogu
from nexus.platnosci.uprawnienia import limity_planu


def test_plan_wlasciciela_rozpoznawany_przy_limitach() -> None:
    assert pozycja_katalogu("bez_limitu") is PLAN_BEZ_LIMITU
    limity = limity_planu("bez_limitu", STATUS_AKTYWNA)
    assert limity.limit("zadania_rownolegle") >= 1_000
    assert limity.przestrzen_mb >= 10_000_000


def test_plan_wlasciciela_nie_jest_w_cenniku_ani_do_kupienia() -> None:
    assert PLAN_BEZ_LIMITU not in KATALOG, "cennik i plany w bazie powstają z KATALOG"
    ustawienia = UstawieniaPlatnosci()
    for okres in ("miesiac", "rok"):
        assert do_kupienia(PLAN_BEZ_LIMITU, okres, ustawienia, 10_000) is False
