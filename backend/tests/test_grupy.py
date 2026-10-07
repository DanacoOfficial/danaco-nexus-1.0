"""Grupa: wspólna pula dostępu, miejsca, zaproszenia i przekazanie roli założyciela.

Plan „Grupa” dawało się kupić, ale nie dawało się nikogo do grupy dodać — cennik obiecywał
mechanikę, której nie było. Te testy pilnują tego, co w grupie kosztuje pieniądze i czyjeś
dane: kto płaci, kto może kogo dodać i usunąć, i co się dzieje, gdy rola założyciela
przechodzi na kogoś innego.
"""

from __future__ import annotations

import uuid
from pathlib import Path

import pytest
import pytest_asyncio

from nexus_home.db import Database
from nexus_home.konta import utworz_konto
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci import grupy

HASLO = "Haslo-Testera-2026!"


@pytest_asyncio.fixture
async def baza(tmp_path: Path):
    database = Database(f"sqlite+aiosqlite:///{tmp_path / 'grupy.db'}")
    await database.create_schema()
    yield database
    await database.close()


async def konto(database: Database, email: str, plan: str = "zespol") -> uuid.UUID:
    async with database.session() as session:
        user = await utworz_konto(session, email=email, haslo=HASLO, name=email.split("@")[0])
        await session.flush()
        identyfikator = user.id
    async with database.session() as session:
        rekord = await session.get(PortalUser, identyfikator)
        rekord.plan = plan
    return identyfikator


@pytest.mark.asyncio
async def test_grupe_zaklada_tylko_konto_na_planie_grupowym(baza: Database) -> None:
    osobiste = await konto(baza, "sam@example.com", plan="osobisty")
    with pytest.raises(grupy.BladGrupy, match="planie Grupa"):
        await grupy.zaloz(baza, osobiste)


@pytest.mark.asyncio
async def test_grupe_zaklada_konto_z_oplaconym_planem_grupa_z_kasy(baza: Database) -> None:
    """Plan Grupa kupiony w kasie albo zmieniony w aplikacji (S52) zapisuje tylko subskrypcja —
    webhook nie ustawia ``PortalUser.plan``, więc sama subskrypcja wystarcza do założenia grupy."""
    kupujacy = await konto(baza, "kupujacy@example.com", plan="start")
    with pytest.raises(grupy.BladGrupy, match="planie Grupa"):
        await grupy.zaloz(baza, kupujacy)
    await subskrypcja(baza, kupujacy, grupy.PLAN_GRUPY, "anulowana")
    with pytest.raises(grupy.BladGrupy, match="planie Grupa"):
        await grupy.zaloz(baza, kupujacy)
    await zmien_status(baza, kupujacy, "aktywna")
    grupa = await grupy.zaloz(baza, kupujacy, "Pracownia")
    assert grupa.zalozyciel_id == kupujacy


@pytest.mark.asyncio
async def test_rozwiazanie_po_zmianie_planu_zwraca_czlonkow_do_powiadomienia(baza: Database) -> None:
    """Zejście założyciela z planu Grupa (S52): grupa znika, a członkowie wracają do własnych planów."""
    grupa, szef, pracownik = await grupa_z_czlonkiem(baza)
    assert await grupy.czlonkowie_do_odlaczenia(baza, szef) == [pracownik]
    assert await grupy.czlonkowie_do_odlaczenia(baza, pracownik) == []
    assert await grupy.rozwiaz_po_zmianie_planu(baza, pracownik) is None

    rozwiazana = await grupy.rozwiaz_po_zmianie_planu(baza, szef)
    assert rozwiazana is not None
    wynik = (rozwiazana.grupa_id, rozwiazana.nazwa, rozwiazana.czlonkowie)
    assert wynik == (grupa.id, "Kancelaria", [pracownik])
    assert await grupy.grupa_uzytkownika(baza, szef) is None
    assert await grupy.konto_rozliczeniowe(baza, pracownik) == pracownik
    assert await grupy.rozwiaz_po_zmianie_planu(baza, szef) is None


@pytest.mark.asyncio
async def test_zalozyciel_rozlicza_sie_sam_ze_soba(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    await grupy.zaloz(baza, szef, "Kancelaria")
    assert await grupy.konto_rozliczeniowe(baza, szef) == szef


@pytest.mark.asyncio
async def test_praca_czlonka_schodzi_z_puli_zalozyciela(baza: Database) -> None:
    """To jest sedno planu: płaci jeden, pracuje kilku."""
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef, "Kancelaria")

    # Poza grupą każdy rozlicza się sam.
    assert await grupy.konto_rozliczeniowe(baza, pracownik) == pracownik

    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(baza, token, pracownik)

    assert await grupy.konto_rozliczeniowe(baza, pracownik) == szef


@pytest.mark.asyncio
async def test_zaproszenie_dziala_raz(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    inny = await konto(baza, "inny@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(baza, token, pracownik)
    with pytest.raises(grupy.BladGrupy, match="wykorzystane"):
        await grupy.przyjmij(baza, token, inny)


@pytest.mark.asyncio
async def test_zaproszenia_nie_da_sie_przejac_z_innego_konta(baza: Database) -> None:
    """Odsyłacz z cudzej skrzynki nie wpuszcza na cudzy rachunek."""
    szef = await konto(baza, "szef@example.com")
    obcy = await konto(baza, "obcy@example.com", plan="osobisty")
    await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    with pytest.raises(grupy.BladGrupy, match="inny adres"):
        await grupy.przyjmij(baza, token, obcy)


@pytest.mark.asyncio
async def test_zaprasza_wylacznie_zalozyciel(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(baza, token, pracownik)
    with pytest.raises(grupy.BladGrupy, match="założyciel"):
        await grupy.zapros(baza, grupa, pracownik, "ktos@example.com")


@pytest.mark.asyncio
async def test_grupa_nie_przyjmuje_wiecej_niz_ma_miejsc(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    grupa = await grupy.zaloz(baza, szef)
    miejsca = grupy.miejsca_planu("zespol")
    for numer in range(miejsca - 1):
        await grupy.zapros(baza, grupa, szef, f"k{numer}@example.com")
    with pytest.raises(grupy.BladGrupy, match="miejsc"):
        await grupy.zapros(baza, grupa, szef, "ostatni@example.com")


@pytest.mark.asyncio
async def test_zalozyciel_nie_wychodzi_bez_przekazania_roli(baza: Database) -> None:
    """Inaczej zostałaby grupa bez nikogo, kto za nią płaci."""
    szef = await konto(baza, "szef@example.com")
    grupa = await grupy.zaloz(baza, szef)
    with pytest.raises(grupy.BladGrupy, match="przekaże roli"):
        await grupy.usun_czlonka(baza, grupa, szef, szef)


@pytest.mark.asyncio
async def test_przekazanie_roli_przenosi_rachunek(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    nastepca = await konto(baza, "nastepca@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "nastepca@example.com")
    await grupy.przyjmij(baza, token, nastepca)
    await subskrypcja(baza, nastepca, grupy.PLAN_GRUPY, "aktywna")

    await grupy.przekaz_zalozyciela(baza, grupa, szef, nastepca)

    # Od tej chwili płaci następca — także za poprzedniego założyciela.
    assert await grupy.konto_rozliczeniowe(baza, nastepca) == nastepca
    assert await grupy.konto_rozliczeniowe(baza, szef) == nastepca
    role = {pozycja.email: pozycja.rola for pozycja in await grupy.czlonkowie(baza, grupa.id)}
    assert role["nastepca@example.com"] == grupy.ROLA_ZALOZYCIEL
    assert role["szef@example.com"] == grupy.ROLA_CZLONEK


@pytest.mark.asyncio
@pytest.mark.parametrize("stan", [None, "anulowana"], ids=["bez-subskrypcji", "subskrypcja-anulowana"])
async def test_rola_zalozyciela_tylko_dla_konta_z_oplaconym_planem_grupa(
    baza: Database, stan: str | None
) -> None:
    """Subskrypcja, która płaci za grupę, zostaje na koncie płacącego.

    Przekazanie roli komuś bez własnego planu Grupa odebrałoby wszystkim członkom limity
    planu i pulę pracy, a Stripe dalej obciążałby poprzedniego założyciela.
    """
    szef = await konto(baza, "szef@example.com")
    nastepca = await konto(baza, "nastepca@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    await grupy.przyjmij(baza, await grupy.zapros(baza, grupa, szef, "nastepca@example.com"), nastepca)
    if stan is not None:
        await subskrypcja(baza, nastepca, grupy.PLAN_GRUPY, stan)

    with pytest.raises(grupy.BladGrupy, match="plan Grupa"):
        await grupy.przekaz_zalozyciela(baza, grupa, szef, nastepca)

    assert await grupy.konto_rozliczeniowe(baza, nastepca) == szef
    role = {pozycja.email: pozycja.rola for pozycja in await grupy.czlonkowie(baza, grupa.id)}
    assert role["szef@example.com"] == grupy.ROLA_ZALOZYCIEL


@pytest.mark.asyncio
async def test_czlonek_moze_wyjsc_sam(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(baza, token, pracownik)

    await grupy.usun_czlonka(baza, grupa, pracownik, pracownik)
    assert await grupy.konto_rozliczeniowe(baza, pracownik) == pracownik


@pytest.mark.asyncio
async def test_czlonek_nie_usuwa_innego_czlonka(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    jeden = await konto(baza, "jeden@example.com", plan="osobisty")
    dwa = await konto(baza, "dwa@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    for adres, identyfikator in (("jeden@example.com", jeden), ("dwa@example.com", dwa)):
        await grupy.przyjmij(baza, await grupy.zapros(baza, grupa, szef, adres), identyfikator)
    with pytest.raises(grupy.BladGrupy, match="założyciel"):
        await grupy.usun_czlonka(baza, grupa, jeden, dwa)


@pytest.mark.asyncio
async def test_rozwiazanie_grupy_przywraca_wlasne_rachunki(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(baza, token, pracownik)

    await grupy.rozwiaz(baza, grupa, szef)

    assert await grupy.grupa_uzytkownika(baza, szef) is None
    assert await grupy.konto_rozliczeniowe(baza, pracownik) == pracownik


@pytest.mark.asyncio
async def test_konto_nalezy_najwyzej_do_jednej_grupy(baza: Database) -> None:
    pierwszy = await konto(baza, "pierwszy@example.com")
    drugi = await konto(baza, "drugi@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa_a = await grupy.zaloz(baza, pierwszy)
    grupa_b = await grupy.zaloz(baza, drugi)
    token_a = await grupy.zapros(baza, grupa_a, pierwszy, "pracownik@example.com")
    await grupy.przyjmij(baza, token_a, pracownik)
    token_b = await grupy.zapros(baza, grupa_b, drugi, "pracownik@example.com")
    with pytest.raises(grupy.BladGrupy, match="już należy"):
        await grupy.przyjmij(baza, token_b, pracownik)


# --- punkty API -------------------------------------------------------------------------------
#
# Reguły grupy pilnuje warstwa usług (testy wyżej). Tu sprawdzamy, że API ich nie omija
# i że odmowa dochodzi do użytkownika jako czytelny powód, a nie jako pięćsetka.

from collections.abc import Iterator  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402

from nexus_home.api.app import create_app  # noqa: E402
from nexus_home.config import Settings  # noqa: E402

HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://danaco-nexus.test",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zaloguj(klient: TestClient, ustawienia: Settings) -> None:
    """Zakłada konto na planie Osobistym i loguje je sesją Nexus Home."""
    w_bazie(ustawienia, lambda baza: konto(baza, "sam@example.com", plan="osobisty"))
    zaloguj_konto(klient, "sam@example.com")


def test_bez_grupy_api_mowi_ile_jest_miejsc(
    client: TestClient,
    settings: Settings,
) -> None:
    zaloguj(client, settings)
    odpowiedz = client.get("/api/konto/grupa", headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    dane = odpowiedz.json()
    assert dane["grupa"] is None
    assert dane["miejsca"] >= 2


def test_zalozenie_bez_planu_grupowego_konczy_sie_czytelna_odmowa(
    client: TestClient,
    settings: Settings,
) -> None:
    """Odmowa mówi, co zrobić: grupę zakłada się na planie Grupa — a nie wygląda na awarię."""
    zaloguj(client, settings)
    odpowiedz = client.post("/api/konto/grupa", json={"nazwa": "Zespół"}, headers=HEADERS)
    assert odpowiedz.status_code == 400, odpowiedz.text
    detal = odpowiedz.json()["detail"]
    assert "planie Grupa" in detal
    assert "Nie znaleziono" not in detal


def test_dzialania_w_nieistniejacej_grupie_daja_404(
    client: TestClient,
    settings: Settings,
) -> None:
    zaloguj(client, settings)
    for metoda, adres, tresc in (
        ("post", "/api/konto/grupa/zaproszenia", {"email": "ktos@example.com"}),
        ("delete", "/api/konto/grupa", None),
    ):
        odpowiedz = getattr(client, metoda)(adres, headers=HEADERS, **({"json": tresc} if tresc else {}))
        assert odpowiedz.status_code == 404, f"{adres}: {odpowiedz.text}"


def test_punkty_grupy_wymagaja_sesji(client: TestClient) -> None:
    assert client.get("/api/konto/grupa", headers=HEADERS).status_code == 401
    assert client.post("/api/konto/grupa", json={"nazwa": "x"}, headers=HEADERS).status_code == 401
    assert (
        client.post("/api/konto/grupa/podglad", json={"token": "t" * 20}, headers=HEADERS).status_code == 401
    )


@pytest.mark.asyncio
async def test_miejsca_bierze_sie_z_oplaconej_subskrypcji(baza: Database) -> None:
    """Plan „Grupa” kosztuje za użytkownika — miejsc jest tyle, ile opłacono, nie tyle, ile w limicie."""
    from nexus_home.platnosci.model import Subskrypcja

    szef = await konto(baza, "szef@example.com")
    async with baza.session() as session:
        session.add(Subskrypcja(uzytkownik=str(szef), plan_kod=grupy.PLAN_GRUPY, okres="miesiac", miejsca=9))
    assert await grupy.miejsca_grupy(baza, szef) == 9


@pytest.mark.asyncio
async def test_bez_subskrypcji_miejsca_biora_sie_z_limitu_planu(baza: Database) -> None:
    """Konto testowe albo chwila przed pierwszą płatnością — limit planu jako wartość zastępcza."""
    szef = await konto(baza, "szef@example.com")
    assert await grupy.miejsca_grupy(baza, szef) == grupy.miejsca_planu(grupy.PLAN_GRUPY)


# --- limity planu u członka grupy ------------------------------------------------------------
#
# Członek grupy dostawał z grupy wyłącznie pulę dostępu założyciela, a przestrzeń, zadania
# naraz i synchronizację brał z własnej subskrypcji — bez niej z zakresu próbnego (100 MB,
# cztery zadania, bez synchronizacji). Cennik obiecuje w Grupie co innego.


async def subskrypcja(database: Database, konto_id: uuid.UUID, plan: str, status: str) -> None:
    from nexus_home.platnosci.model import Subskrypcja

    async with database.session() as session:
        session.add(Subskrypcja(uzytkownik=str(konto_id), plan_kod=plan, status=status, okres="miesiac"))


async def zmien_status(database: Database, konto_id: uuid.UUID, status: str) -> None:
    from sqlalchemy import update

    from nexus_home.platnosci.model import Subskrypcja

    async with database.session() as session:
        await session.execute(
            update(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto_id)).values(status=status)
        )


async def grupa_z_czlonkiem(database: Database) -> tuple[grupy.Grupa, uuid.UUID, uuid.UUID]:
    szef = await konto(database, "szef@example.com")
    pracownik = await konto(database, "pracownik@example.com", plan="osobisty")
    await subskrypcja(database, szef, grupy.PLAN_GRUPY, "aktywna")
    grupa = await grupy.zaloz(database, szef, "Kancelaria")
    token = await grupy.zapros(database, grupa, szef, "pracownik@example.com")
    await grupy.przyjmij(database, token, pracownik)
    return grupa, szef, pracownik


def zakres(limity) -> tuple[int, int, bool]:
    return limity.zadania_rownolegle, limity.przestrzen_mb, limity.synchronizacja


@pytest.mark.asyncio
async def test_czlonek_oplaconej_grupy_ma_limity_planu_grupa(baza: Database) -> None:
    """Członek pracuje na tym samym planie co założyciel: 8 zadań naraz, 10 GB, synchronizacja."""
    from nexus_home.platnosci.uprawnienia import limity_uzytkownika

    _, szef, pracownik = await grupa_z_czlonkiem(baza)

    zalozyciel = await limity_uzytkownika(baza, str(szef))
    czlonek = await limity_uzytkownika(baza, str(pracownik))
    assert zakres(zalozyciel) == (8, 2_048, True)
    assert zakres(czlonek) == zakres(zalozyciel)
    assert czlonek.nazwa_planu == "Grupa"
    assert czlonek.probny is False


@pytest.mark.asyncio
async def test_po_wyjsciu_z_grupy_czlonek_wraca_do_wlasnych_limitow(baza: Database) -> None:
    from nexus_home.platnosci.uprawnienia import limity_uzytkownika

    grupa, _, pracownik = await grupa_z_czlonkiem(baza)
    await grupy.usun_czlonka(baza, grupa, pracownik, pracownik)

    assert zakres(await limity_uzytkownika(baza, str(pracownik))) == (4, 100, False)


@pytest.mark.asyncio
async def test_po_wygasnieciu_subskrypcji_grupy_czlonek_wraca_do_wlasnego_planu(baza: Database) -> None:
    """Grupa bez opłaty nie daje nic ponad własny plan członka — także gdy ten ma własny Pro."""
    from nexus_home.platnosci.uprawnienia import limity_uzytkownika

    _, szef, pracownik = await grupa_z_czlonkiem(baza)
    await subskrypcja(baza, pracownik, "pro", "aktywna")
    w_grupie = await limity_uzytkownika(baza, str(pracownik))
    assert zakres(w_grupie) == (8, 2_048, True) and w_grupie.nazwa_planu == "Grupa"

    await zmien_status(baza, szef, "anulowana")

    # Pro i Grupa dają tyle samo zadań i miejsca, więc o powrocie rozstrzyga nazwa planu.
    po_grupie = await limity_uzytkownika(baza, str(pracownik))
    assert zakres(po_grupie) == (8, 2_048, True) and po_grupie.nazwa_planu == "Pro"
    # Pula dostępu dalej należy do założyciela — to osobna zasada, limity jej nie zmieniają.
    assert await grupy.konto_rozliczeniowe(baza, pracownik) == szef


@pytest.mark.asyncio
async def test_grupa_bez_oplaconego_planu_nie_rozszerza_limitow_czlonka(baza: Database) -> None:
    from nexus_home.platnosci.uprawnienia import limity_uzytkownika

    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    await grupy.przyjmij(baza, await grupy.zapros(baza, grupa, szef, "pracownik@example.com"), pracownik)

    assert zakres(await limity_uzytkownika(baza, str(pracownik))) == (4, 100, False)


@pytest.mark.asyncio
async def test_plan_grupy_czlonka_idzie_za_limitami(baza: Database) -> None:
    """Widok planu członka i odmowa kasy rozstrzygają to samo co limity: opłacona grupa i członek w niej."""
    grupa, szef, pracownik = await grupa_z_czlonkiem(baza)

    plan = await grupy.plan_grupy_czlonka(baza, pracownik)
    assert plan is not None
    assert (plan.grupa, plan.zalozyciel, plan.zalozyciel_email) == ("Kancelaria", "szef", "szef@example.com")
    assert plan.subskrypcja.uzytkownik == str(szef) and plan.subskrypcja.plan_kod == grupy.PLAN_GRUPY
    # Klucz subskrypcji to napis — ten sam wynik dla identyfikatora podanego tekstem.
    tekstem = await grupy.plan_grupy_czlonka(baza, str(pracownik))
    assert tekstem is not None and tekstem.grupa == "Kancelaria"
    # Założyciel ma własną subskrypcję, a klucz niebędący identyfikatorem konta jest poza grupami.
    assert await grupy.plan_grupy_czlonka(baza, szef) is None
    assert await grupy.plan_grupy_czlonka(baza, "szef@example.com") is None

    await zmien_status(baza, szef, "anulowana")
    assert await grupy.plan_grupy_czlonka(baza, pracownik) is None

    await zmien_status(baza, szef, "aktywna")
    await grupy.usun_czlonka(baza, grupa, pracownik, pracownik)
    assert await grupy.plan_grupy_czlonka(baza, pracownik) is None


def test_kasa_grupy_to_oplata_za_plan_i_za_miejsca() -> None:
    """Cennik z 28.09.2026: Grupa = opłata jak za Pro + 49 zł za każdego użytkownika (min. 2)."""
    from nexus_home.platnosci.plany import pozycja_katalogu
    from nexus_home.platnosci.uslugi import MIEJSC_MAX, MIEJSC_MIN, _pozycje_zakupu

    grupowy = pozycja_katalogu("zespol")
    assert grupowy is not None and grupowy.oplata_za_miejsce
    plan, miejsca = _pozycje_zakupu(grupowy, "price_plan", "price_miejsce")
    assert plan == {"price": "price_plan", "quantity": 1}
    assert miejsca["price"] == "price_miejsce" and miejsca["quantity"] == MIEJSC_MIN == 2
    assert miejsca["adjustable_quantity"] == {
        "enabled": True,
        "minimum": MIEJSC_MIN,
        "maximum": MIEJSC_MAX,
    }

    osobisty = pozycja_katalogu("osobisty")
    assert osobisty is not None
    assert _pozycje_zakupu(osobisty, "price_y") == [{"price": "price_y", "quantity": 1}]


def test_miejsca_i_plan_z_subskrypcji_z_dwiema_pozycjami() -> None:
    """Webhook liczy miejsca z pozycji ceny miejsca, a plan rozpoznaje po cenie planu.

    Kolejność pozycji w subskrypcji nie ma znaczenia.
    """
    from nexus_home.platnosci.konfiguracja import UstawieniaPlatnosci
    from nexus_home.platnosci.uslugi import _ceny_subskrypcji, _miejsca_subskrypcji

    ustawienia = UstawieniaPlatnosci(
        stripe_klucz="sk_test_x", ceny="zespol:miesiac=price_plan;miejsca:miesiac=price_miejsce"
    )
    dane = {
        "items": {
            "data": [
                {"price": {"id": "price_miejsce"}, "quantity": 3},
                {"price": {"id": "price_plan"}, "quantity": 1},
            ]
        }
    }
    assert _miejsca_subskrypcji(dane, ustawienia.ceny_miejsc()) == 3
    assert ustawienia.plan_dla_ceny("price_miejsce") is None
    rozpoznane = [ustawienia.plan_dla_ceny(cena) for cena in _ceny_subskrypcji(dane)]
    assert ("zespol", "miesiac") in rozpoznane
    # Subskrypcja sprzed 28.09.2026: jedna pozycja z ceną za osobę.
    stara = {"items": {"data": [{"price": {"id": "price_stara"}, "quantity": 4}]}}
    assert _miejsca_subskrypcji(stara, ustawienia.ceny_miejsc()) == 4


def test_grupa_bez_ceny_miejsca_nie_jest_do_kupienia() -> None:
    from nexus_home.platnosci.konfiguracja import UstawieniaPlatnosci
    from nexus_home.platnosci.plany import do_kupienia, pozycja_katalogu

    grupowy = pozycja_katalogu("zespol")
    assert grupowy is not None
    bez_miejsc = UstawieniaPlatnosci(stripe_klucz="sk_test_x", ceny="zespol:miesiac=price_plan")
    z_miejscami = UstawieniaPlatnosci(
        stripe_klucz="sk_test_x", ceny="zespol:miesiac=price_plan;miejsca:miesiac=price_miejsce"
    )
    assert not do_kupienia(grupowy, "miesiac", bez_miejsc, 24_900)
    assert do_kupienia(grupowy, "miesiac", z_miejscami, 24_900)


@pytest.mark.asyncio
async def test_ekran_platnosci_czlonka_pokazuje_limity_grupy(baza: Database) -> None:
    """Ekran planów ma pokazywać limity, które obowiązują konto, a nie zakres próbny członka."""
    from nexus_home.api.platnosci import _subskrypcja_json
    from nexus_home.platnosci.konfiguracja import ustawienia_platnosci
    from nexus_home.platnosci.uslugi import subskrypcja_uzytkownika

    _, _, pracownik = await grupa_z_czlonkiem(baza)
    rekord = await subskrypcja_uzytkownika(baza, str(pracownik))

    dane = await _subskrypcja_json(baza, rekord, ustawienia_platnosci())

    assert dane["limity"]["zadania_rownolegle"] == 8
    assert dane["limity"]["synchronizacja"]


# --- grupa przez API: przekazanie roli ----------------------------------------------------------

import asyncio  # noqa: E402


def w_bazie(ustawienia: Settings, praca):  # type: ignore[no-untyped-def]
    """Wykonuje ``praca(baza)`` na bazie aplikacji testowej."""

    async def run():  # type: ignore[no-untyped-def]
        database = Database(ustawienia.database_url)
        try:
            await database.create_schema()
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def grupa_w_aplikacji(ustawienia: Settings) -> tuple[uuid.UUID, uuid.UUID]:
    """Opłacona grupa z założycielem i członkiem — konta logujące się sesją Nexus Home."""

    async def praca(baza: Database) -> tuple[uuid.UUID, uuid.UUID]:
        _, szef, pracownik = await grupa_z_czlonkiem(baza)
        return szef, pracownik

    return w_bazie(ustawienia, praca)


def zaloguj_konto(klient: TestClient, email: str) -> None:
    klient.cookies.clear()
    odpowiedz = klient.post("/api/konto/logowanie", json={"email": email, "password": HASLO}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text


def test_przekazanie_roli_wymaga_planu_grupa(client: TestClient, settings: Settings) -> None:
    szef, pracownik = grupa_w_aplikacji(settings)
    zaloguj_konto(client, "szef@example.com")

    odmowa = client.post(
        "/api/konto/grupa/zalozyciel", json={"uzytkownik_id": str(pracownik)}, headers=HEADERS
    )
    assert odmowa.status_code == 400, odmowa.text
    assert "plan Grupa" in odmowa.json()["detail"]
    assert client.get("/api/konto/grupa", headers=HEADERS).json()["grupa"]["jestem_zalozycielem"] is True

    w_bazie(settings, lambda baza: subskrypcja(baza, pracownik, grupy.PLAN_GRUPY, "aktywna"))
    przekazanie = client.post(
        "/api/konto/grupa/zalozyciel", json={"uzytkownik_id": str(pracownik)}, headers=HEADERS
    )
    assert przekazanie.status_code == 200, przekazanie.text
    assert przekazanie.json()["grupa"]["jestem_zalozycielem"] is False
    zaloguj_konto(client, "pracownik@example.com")
    assert client.get("/api/konto/grupa", headers=HEADERS).json()["grupa"]["jestem_zalozycielem"] is True


# --- odsyłacz zaproszenia, podgląd i przyjęcie ------------------------------------------------
#
# Odsyłacz prowadzi do ekranu planów konta, a karta zaproszenia pokazuje grupę i założyciela
# tylko temu, na czyje konto zaproszenie wystawiono.

from datetime import timedelta  # noqa: E402
from urllib.parse import parse_qs, urlsplit  # noqa: E402

from sqlalchemy import update  # noqa: E402

from nexus_home.db import utcnow  # noqa: E402
from nexus_home.models.grupy import ZaproszenieGrupy  # noqa: E402


def test_odsylacz_zaproszenia_prowadzi_do_ekranu_planow() -> None:
    """Jedna funkcja, jedna postać odsyłacza.

    Token we fragmencie adresu: przeglądarka nie wysyła go serwerowi (dziennik dostępu, Referer).
    """
    assert grupy.odsylacz_zaproszenia("abc_-1") == "/konto/plany#zaproszenie=abc_-1"
    assert (
        grupy.odsylacz_zaproszenia("abc", "https://danaco-nexus.pl/")
        == "https://danaco-nexus.pl/konto/plany#zaproszenie=abc"
    )
    assert grupy.odsylacz_zaproszenia("a&b=c") == "/konto/plany#zaproszenie=a%26b%3Dc"
    assert "?" not in grupy.odsylacz_zaproszenia("abc", "https://danaco-nexus.pl")


@pytest.mark.asyncio
async def test_podglad_zaproszenia_tylko_dla_adresu_z_zaproszenia(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    obcy = await konto(baza, "obcy@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef, "Kancelaria")
    token = await grupy.zapros(baza, grupa, szef, "Pracownik@Example.com")

    with pytest.raises(grupy.BladGrupy, match="inny adres"):
        await grupy.podglad_zaproszenia(baza, token, obcy)

    podglad = await grupy.podglad_zaproszenia(baza, token, pracownik)
    assert (podglad.grupa, podglad.zalozyciel, podglad.zalozyciel_email) == (
        "Kancelaria",
        "szef",
        "szef@example.com",
    )
    assert podglad.email == "pracownik@example.com"

    # Podgląd niczego nie zużywa: zaproszenie dalej czeka na przyjęcie.
    await grupy.przyjmij(baza, token, pracownik)
    with pytest.raises(grupy.BladGrupy, match="wykorzystane"):
        await grupy.podglad_zaproszenia(baza, token, pracownik)


@pytest.mark.asyncio
async def test_czlonek_innej_grupy_z_cudzym_odsylaczem_slyszy_inny_adres(baza: Database) -> None:
    """Odmowa podaje prawdziwy powód — zaproszenie nie jest dla niego — a nie „wyjdź z grupy”."""
    pierwszy = await konto(baza, "pierwszy@example.com")
    drugi = await konto(baza, "drugi@example.com")
    grupa = await grupy.zaloz(baza, pierwszy)
    await grupy.zaloz(baza, drugi)
    token = await grupy.zapros(baza, grupa, pierwszy, "ktos@example.com")
    with pytest.raises(grupy.BladGrupy, match="inny adres"):
        await grupy.podglad_zaproszenia(baza, token, drugi)


@pytest.mark.asyncio
async def test_wygasle_zaproszenie_odmawia_juz_w_podgladzie(baza: Database) -> None:
    szef = await konto(baza, "szef@example.com")
    pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token = await grupy.zapros(baza, grupa, szef, "pracownik@example.com")
    async with baza.session() as session:
        await session.execute(update(ZaproszenieGrupy).values(wygasa_at=utcnow() - timedelta(minutes=1)))

    for dzialanie in (grupy.podglad_zaproszenia, grupy.przyjmij):
        with pytest.raises(grupy.BladGrupy, match="straciło ważność"):
            await dzialanie(baza, token, pracownik)


@pytest.mark.asyncio
async def test_przyjecie_odmawia_gdy_miejsc_ubylo_po_zaproszeniu(baza: Database) -> None:
    """Zapraszanie liczy miejsca, ale założyciel może je potem zmniejszyć w portalu Stripe."""
    from nexus_home.platnosci.model import Subskrypcja

    szef = await konto(baza, "szef@example.com")
    jeden = await konto(baza, "jeden@example.com", plan="osobisty")
    dwa = await konto(baza, "dwa@example.com", plan="osobisty")
    grupa = await grupy.zaloz(baza, szef)
    token_jeden = await grupy.zapros(baza, grupa, szef, "jeden@example.com")
    token_dwa = await grupy.zapros(baza, grupa, szef, "dwa@example.com")
    async with baza.session() as session:
        session.add(Subskrypcja(uzytkownik=str(szef), plan_kod=grupy.PLAN_GRUPY, okres="miesiac", miejsca=2))

    await grupy.przyjmij(baza, token_jeden, jeden)
    for dzialanie in (grupy.podglad_zaproszenia, grupy.przyjmij):
        with pytest.raises(grupy.BladGrupy, match="miejsca w grupie są już zajęte"):
            await dzialanie(baza, token_dwa, dwa)
    assert len(await grupy.czlonkowie(baza, grupa.id)) == 2


def test_odsylacz_z_api_prowadzi_przez_podglad_do_przyjecia(client: TestClient, settings: Settings) -> None:
    """Założyciel dostaje odsyłacz do ekranu planów, a z niego zaproszony przyjmuje zaproszenie."""

    async def przygotuj(baza: Database) -> None:
        szef = await konto(baza, "szef@example.com")
        await konto(baza, "pracownik@example.com", plan="osobisty")
        await konto(baza, "obcy@example.com", plan="osobisty")
        await grupy.zaloz(baza, szef, "Kancelaria")

    w_bazie(settings, przygotuj)

    zaloguj_konto(client, "szef@example.com")
    wydane = client.post(
        "/api/konto/grupa/zaproszenia", json={"email": "pracownik@example.com"}, headers=HEADERS
    )
    assert wydane.status_code == 201, wydane.text
    odsylacz = urlsplit(wydane.json()["odsylacz"])
    assert (odsylacz.scheme, odsylacz.netloc, odsylacz.path) == ("https", "danaco-nexus.test", "/konto/plany")
    # Token we fragmencie adresu — przeglądarka nie wysyła go serwerowi.
    assert odsylacz.query == ""
    token = parse_qs(odsylacz.fragment)["zaproszenie"][0]

    zaloguj_konto(client, "obcy@example.com")
    odmowa = client.post("/api/konto/grupa/podglad", json={"token": token}, headers=HEADERS)
    assert odmowa.status_code == 400, odmowa.text
    assert "inny adres" in odmowa.json()["detail"]
    assert "Kancelaria" not in odmowa.text and "szef@example.com" not in odmowa.text

    zaloguj_konto(client, "pracownik@example.com")
    podglad = client.post("/api/konto/grupa/podglad", json={"token": token}, headers=HEADERS)
    assert podglad.status_code == 200, podglad.text
    karta = podglad.json()["zaproszenie"]
    assert (karta["grupa"], karta["zalozyciel_email"], karta["email"]) == (
        "Kancelaria",
        "szef@example.com",
        "pracownik@example.com",
    )

    przyjecie = client.post("/api/konto/grupa/przyjmij", json={"token": token}, headers=HEADERS)
    assert przyjecie.status_code == 200, przyjecie.text
    assert przyjecie.json()["grupa"]["nazwa"] == "Kancelaria"
    powtorka = client.post("/api/konto/grupa/przyjmij", json={"token": token}, headers=HEADERS)
    assert powtorka.status_code == 400
    assert "wykorzystane" in powtorka.json()["detail"]


def test_grupa_przez_api_od_zalozenia_do_rozwiazania(client: TestClient, settings: Settings) -> None:
    """Założenie, zaproszenie, usunięcie członka, własne wyjście i rozwiązanie grupy przez API."""

    async def przygotuj(baza: Database) -> tuple[uuid.UUID, uuid.UUID]:
        szef = await konto(baza, "szef@example.com", plan="osobisty")
        pracownik = await konto(baza, "pracownik@example.com", plan="osobisty")
        await subskrypcja(baza, szef, grupy.PLAN_GRUPY, "aktywna")
        return szef, pracownik

    szef, pracownik = w_bazie(settings, przygotuj)

    def zaproszenie_przyjete() -> None:
        zaloguj_konto(client, "szef@example.com")
        wydane = client.post(
            "/api/konto/grupa/zaproszenia", json={"email": "pracownik@example.com"}, headers=HEADERS
        )
        assert wydane.status_code == 201, wydane.text
        token = parse_qs(urlsplit(wydane.json()["odsylacz"]).fragment)["zaproszenie"][0]
        zaloguj_konto(client, "pracownik@example.com")
        assert (
            client.post("/api/konto/grupa/przyjmij", json={"token": token}, headers=HEADERS).status_code
            == 200
        )

    zaloguj_konto(client, "szef@example.com")
    zalozona = client.post("/api/konto/grupa", json={"nazwa": "Kancelaria"}, headers=HEADERS)
    assert zalozona.status_code == 201, zalozona.text
    assert (zalozona.json()["grupa"]["nazwa"], zalozona.json()["grupa"]["jestem_zalozycielem"]) == (
        "Kancelaria",
        True,
    )

    zaproszenie_przyjete()
    zaloguj_konto(client, "szef@example.com")
    usuniecie = client.delete(f"/api/konto/grupa/czlonkowie/{pracownik}", headers=HEADERS)
    assert usuniecie.status_code == 200, usuniecie.text
    assert [c["uzytkownik_id"] for c in usuniecie.json()["grupa"]["czlonkowie"]] == [str(szef)]

    zaproszenie_przyjete()
    wyjscie = client.delete(f"/api/konto/grupa/czlonkowie/{pracownik}", headers=HEADERS)
    assert wyjscie.status_code == 200 and wyjscie.json() == {"grupa": None}
    assert client.get("/api/konto/grupa", headers=HEADERS).json()["grupa"] is None

    zaloguj_konto(client, "szef@example.com")
    odmowa = client.delete(f"/api/konto/grupa/czlonkowie/{szef}", headers=HEADERS)
    assert odmowa.status_code == 400 and "przekaże roli" in odmowa.json()["detail"]
    rozwiazanie = client.delete("/api/konto/grupa", headers=HEADERS)
    assert rozwiazanie.status_code == 200 and rozwiazanie.json() == {"grupa": None}
    assert client.get("/api/konto/grupa", headers=HEADERS).json()["grupa"] is None


@pytest.mark.asyncio
async def test_grupy_nie_zaklada_nieistniejace_konto(baza: Database) -> None:
    with pytest.raises(grupy.BladGrupy, match="Nie znaleziono konta"):
        await grupy.zaloz(baza, uuid.uuid4())
