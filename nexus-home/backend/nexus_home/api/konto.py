"""Punkty konta: rejestracja, logowanie, wylogowanie, profil, hasło i jego odzyskiwanie, potwierdzenie adresu,
usunięcie konta, stan sesji i urządzenia.

Sesja konta (``nexus_home.konta``) jest tą samą sesją, którą ``/oauth/authorize`` uznaje
za zalogowanie przy logowaniu aplikacji.
"""

from __future__ import annotations

import logging
import uuid
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from nexus_home import (
    aplikacje_konta,
    captcha,
    dziennik_bezpieczenstwa,
    eksport_danych,
    konta,
    skrzynki_kont,
    zgody,
)
from nexus_home.api import platnosci as platnosci_api
from nexus_home.api.auth import ZA_DUZO_PROB, client_ip, grupa_adresu, klucz_konta, token_hash
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.dwuetapowe import uslugi as dwuetapowe
from nexus_home.limity_prob import TrwalyLimit, z_zadania
from nexus_home.models.konta import PortalSession, PortalUser
from nexus_home.oidc import serwis
from nexus_home.platnosci import synchronizacja_nabywcy
from nexus_home.platnosci.konfiguracja import OKRESY
from nexus_home.platnosci.plany import pozycja_katalogu
from nexus_home.platnosci.uprawnienia import limity_uzytkownika
from nexus_home.poczta import kolejka, zdarzenia_kont

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/konto", tags=["konto"])


class Rejestracja(BaseModel):
    # Przy ustawionej domenie kont (``poczta_domena_kont``) konto dostaje adres ``<nazwa>@<domena>``: umowa
    # ``konta`` podaje pełny ``adres``; formularz wysyła samą ``nazwa``. ``email`` obowiązuje bez domeny kont
    # (etap bez Nexus Mail) i bywa też pełnym adresem w domenie kont.
    adres: str = Field("", max_length=320)
    nazwa: str = Field("", max_length=80)
    email: str = Field("", max_length=320)
    # Adres kontaktowy poza skrzynką konta (odzyskiwanie hasła, wiadomości systemowe); opcjonalny.
    email_kontaktowy: str = Field("", max_length=320)
    # Plan wybrany przy rejestracji: kod z cennika i okres (``miesiac``/``rok``); pusty — plan bezpłatny.
    plan: str = Field("", max_length=30)
    okres: str = Field("", max_length=10)
    password: str = Field(max_length=konta.MAX_HASLO)
    name: str = Field("", max_length=120)
    company: str = Field("", max_length=200)
    # Akceptacja regulaminu i polityki prywatności; bez niej konto nie powstaje.
    zgoda: bool = False
    # Odpowiedź captcha Cloudflare Turnstile; wymagana, gdy etap ma ustawiony klucz witryny.
    captcha: str = Field("", max_length=captcha.MAKS_ODPOWIEDZ)
    # To samo pole pod nazwą z umowy ``konta`` (``captchaToken``).
    captchaToken: str = Field("", max_length=captcha.MAKS_ODPOWIEDZ)  # noqa: N815
    # Adres powrotu po rejestracji: ścieżka witryny albo adres aplikacji z ``powrot_dozwolone``.
    next: str = Field("", max_length=500)


class Logowanie(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=konta.MAX_HASLO)
    # Adres powrotu po logowaniu (np. wznowienie ``/oauth/authorize``): ścieżka witryny albo adres aplikacji.
    next: str = Field("", max_length=500)


class ZmianaProfilu(BaseModel):
    name: str = Field("", max_length=120)
    company: str = Field("", max_length=200)
    # Dane nabywcy; brak pola zostawia dotychczasową wartość, pusty tekst ją usuwa.
    nip: str | None = Field(None, max_length=30)
    # Adres kontaktowy konta (wiadomości systemowe); brak pola zostawia obecny, pusty tekst go usuwa.
    adres_kontaktowy: str | None = Field(None, max_length=320)
    adres_linia: str | None = Field(None, max_length=200)
    adres_kod_pocztowy: str | None = Field(None, max_length=10)
    adres_miasto: str | None = Field(None, max_length=100)


class ZmianaAdresu(BaseModel):
    nowy_email: str = Field(max_length=320)
    password: str = Field(max_length=konta.MAX_HASLO)


class PotwierdzenieZmianyAdresu(BaseModel):
    token: str = Field(max_length=200)


class Kontakt(BaseModel):
    imie: str = Field("", max_length=120)
    email: str = Field(max_length=320)
    temat: str = Field(min_length=1, max_length=150)
    tresc: str = Field(min_length=1, max_length=5000)


class ZmianaHasla(BaseModel):
    current_password: str = Field(max_length=konta.MAX_HASLO)
    new_password: str = Field(max_length=konta.MAX_HASLO)
    wyloguj_wszedzie: bool = False


class ProsbaOdzyskania(BaseModel):
    email: str = Field(max_length=320)


class NoweHaslo(BaseModel):
    token: str = Field(max_length=200)
    password: str = Field(max_length=konta.MAX_HASLO)


class PotwierdzenieAdresu(BaseModel):
    token: str = Field(max_length=200)


class UsuniecieKonta(BaseModel):
    password: str = Field(max_length=konta.MAX_HASLO)
    # Wpisane słowo ``konta.POTWIERDZENIE_USUNIECIA`` — świadoma decyzja, nie przypadkowe kliknięcie.
    potwierdzenie: str = Field(max_length=40)


#: Ile odsyłaczy odzyskiwania hasła może wyjść na jeden adres w 15 minut (ochrona cudzej skrzynki).
ODSYLACZE_NA_ADRES = 3
ZA_DUZO_ODSYLACZY = (
    "Odsyłacz na ten adres wysłaliśmy już kilka razy. Sprawdź skrzynkę, także folder spam, "
    "albo spróbuj za 15 minut."
)
#: Ile wiadomości z formularza kontaktowego może wyjść z jednego adresu IP w 15 minut.
KONTAKT_NA_ADRES = 5
KONTAKT_PRZYJETY = "Dziękujemy, wiadomość dotarła. Odpowiemy w dni robocze na podany adres e-mail."
#: Odpowiedź na prośbę o odsyłacz jest ta sama dla każdego adresu: nie zdradza, czy konto istnieje.
ODSYLACZ_WYSLANY = (
    "Jeśli konto o tym adresie istnieje, wysłaliśmy na nie odsyłacz do ustawienia nowego hasła."
)


def _ustawienia(request: Request) -> Settings:
    return request.app.state.settings


def _baza(request: Request) -> Database:
    return request.app.state.database


def _limit(request: Request, nazwa: str, prob: int | None = None) -> TrwalyLimit:
    """Licznik nieudanych prób operacji ``nazwa``, trwały w bazie i wspólny dla wszystkich procesów API."""
    return z_zadania(request, nazwa, prob)


async def _sprawdz_limit(licznik: TrwalyLimit, adres: str) -> None:
    if await licznik.zablokowany(adres):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Zbyt wiele prób z tego adresu. Spróbuj za 15 minut."
        )


def _blad(error: Exception) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error))


async def _synchronizuj_stripe(request: Request, konto: uuid.UUID) -> None:
    await synchronizacja_nabywcy.po_zmianie_danych(
        _baza(request), konto, getattr(request.app.state, "platnosci_klient", None)
    )


def _obudz_poczte(request: Request) -> None:
    kolejka.obudz(getattr(request.app.state, "poczta_budzik", None))


async def _profil(request: Request, user: PortalUser) -> dict[str, Any]:
    """Profil konta z planem obowiązującym według subskrypcji (nie z dawnej kolumny ``plan``)."""
    dane = konta.profil(user)
    limity = await limity_uzytkownika(_baza(request), str(user.id))
    dane["plan"] = limity.plan
    dane["nazwa_planu"] = limity.nazwa_planu
    return dane


def _transport_poczty(request: Request) -> Any:
    """Transport HTTP do Nexus Mail podstawiany w testach (``app.state.mail_transport``)."""
    return getattr(request.app.state, "mail_transport", None)


async def _adres_rejestracji(
    request: Request, settings: Settings, payload: Rejestracja
) -> tuple[str, str, str]:
    """Adres konta, nazwa skrzynki (pusta bez domeny kont) i adres kontaktowy z formularza rejestracji.

    Z domeną kont (``poczta_domena_kont``) adres to ``<nazwa>@<domena>`` po sprawdzeniu zasad i dostępności
    (konta Home, a przy skonfigurowanym Nexus Mail także jego rejestr); bez domeny — adres z formularza.
    """
    surowy_kontaktowy = payload.email_kontaktowy.strip()
    kontaktowy = konta.sprawdz_adres_poczty(surowy_kontaktowy) if surowy_kontaktowy else ""
    pelny = payload.adres.strip() or payload.email.strip()
    domena = settings.poczta_domena_kont
    if not domena:
        if not pelny:
            raise konta.BladKonta("Podaj poprawny adres e-mail.")
        return pelny, "", kontaktowy
    nazwa = payload.nazwa.strip()
    if not nazwa and pelny:
        lokalna, _, adres_domeny = konta.sprawdz_adres_poczty(pelny).partition("@")
        if adres_domeny != domena:
            raise konta.BladKonta(f"Adres konta musi kończyć się na @{domena}. Wybierz nazwę adresu.")
        nazwa = lokalna
    if not nazwa:
        raise konta.BladKonta("Wybierz nazwę adresu.")
    if kontaktowy.endswith(f"@{domena}"):
        raise konta.BladKonta(f"Adres kontaktowy musi być adresem spoza @{domena}.")
    powod = await skrzynki_kont.dostepnosc(settings, _baza(request), nazwa, _transport_poczty(request))
    if powod is not None:
        raise skrzynki_kont.BladNazwy(powod)
    nazwa = skrzynki_kont.normalizuj(nazwa)
    return f"{nazwa}@{domena}", nazwa, kontaktowy


def _plan_rejestracji(payload: Rejestracja) -> dict[str, str] | None:
    """Plan płatny wybrany przy rejestracji (kod i okres) albo ``None`` dla planu bezpłatnego."""
    kod = payload.plan.strip().lower()
    if not kod:
        return None
    pozycja = pozycja_katalogu(kod)
    if pozycja is None or pozycja.wewnetrzny:
        raise konta.BladKonta("Wybrany plan nie istnieje.")
    if pozycja.bezplatny:
        return None
    okres = payload.okres.strip().lower() or "miesiac"
    if okres not in OKRESY:
        raise konta.BladKonta("Wybierz okres rozliczeniowy: miesiąc albo rok.")
    return {"plan": pozycja.kod, "okres": okres}


@router.get("/adres/dostepnosc")
async def dostepnosc_adresu(
    request: Request, nazwa: str = Query(min_length=1, max_length=64)
) -> dict[str, str | bool | None]:
    """Czy adres ``<nazwa>@<domena kont>`` jest wolny (formularz rejestracji); umowa ``konta``.

    Odpowiedź ``{"dostepny", "powod"}`` (``zajety``, ``zastrzezony``, ``zla_nazwa``) nie mówi, kto zajął
    adres. Publiczna, więc ograniczona tempem: zapytanie liczy się do limitu 60 na 15 minut z adresu IP.
    """
    settings = _ustawienia(request)
    if not settings.poczta_domena_kont:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Adresy kont nie są włączone na tym etapie.")
    licznik = _limit(request, "dostepnosc-adresu", 60)
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    await licznik.porazka(adres_ip)
    powod = await skrzynki_kont.dostepnosc(settings, _baza(request), nazwa, _transport_poczty(request))
    if powod is None:
        return {"dostepny": True, "powod": None}
    return {"dostepny": False, "powod": skrzynki_kont.POWOD_UMOWY[powod]}


@router.get("/stan")
async def stan(request: Request) -> dict[str, Any]:
    settings = _ustawienia(request)
    try:
        dwuetapowe.strona_webauthn(settings)
        klucze_dostepu = True
    except dwuetapowe.BladDwuetapowe:
        klucze_dostepu = False
    return {
        "registration_open": settings.registration_open,
        "domena_kont": settings.poczta_domena_kont,
        "captcha_klucz": settings.turnstile_klucz_witryny.strip(),
        "klucze_dostepu": klucze_dostepu,
    }


@router.get("/aplikacje")
async def aplikacje(request: Request) -> list[dict[str, str | bool]]:
    """Aplikacje platformy i ich stan z konfiguracji etapu; bez danych konta, więc publiczne."""
    return aplikacje_konta.wykaz(_ustawienia(request))


@router.post("/rejestracja", status_code=status.HTTP_201_CREATED)
async def rejestracja(payload: Rejestracja, request: Request, response: Response) -> Any:
    """Zakłada konto klienta i loguje je od razu.

    Z domeną kont (``poczta_domena_kont``) konto dostaje adres ``<nazwa>@<domena>`` i skrzynkę w Nexus Mail
    (umowa ``konta``): 409 — adres zajęty albo zastrzeżony, 503 ``poczta_niedostepna`` — konto nie powstało.
    """
    konta.sprawdz_naglowek(request)
    settings = _ustawienia(request)
    if not settings.registration_open:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Rejestracja jest wyłączona. Napisz do nas przez formularz kontaktowy, aby dostać dostęp.",
        )
    zgody.wymagaj_zgody_przy_rejestracji(payload.zgoda)
    licznik = _limit(request, "rejestracja")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    try:
        await captcha.sprawdz(
            settings,
            payload.captchaToken or payload.captcha,
            adres_ip,
            getattr(request.app.state, "captcha_klient", None),
        )
    except captcha.BladCaptcha as error:
        await licznik.porazka(adres_ip)
        raise _blad(error) from error
    domena_kont = bool(settings.poczta_domena_kont)
    sub = uuid.uuid4()
    nazwa_skrzynki = ""
    zarezerwowana = skrzynka_zalozona = konto_zapisane = False
    try:
        adres_konta, nazwa_skrzynki, kontaktowy = await _adres_rejestracji(request, settings, payload)
        plan_do_zakupu = _plan_rejestracji(payload)
        if domena_kont:
            # Bez otwartej transakcji podczas wywołania HTTP: nazwa jest zarezerwowana krótką transakcją,
            # skrzynkę zakłada Nexus Mail (umowa ``konta``: najpierw skrzynka, potem konto), a konto zapisuje
            # druga krótka transakcja. Błąd w dowolnym kroku zwalnia rezerwację i usuwa założoną skrzynkę.
            await skrzynki_kont.zarezerwuj(_baza(request), nazwa_skrzynki, sub)
            zarezerwowana = True
            # Flaga przed wywołaniem: po przekroczeniu czasu albo błędzie 5xx Mail mógł już założyć skrzynkę,
            # więc kompensacja (DELETE po świeżym ``sub``, idempotentne) obejmuje także nieudane wywołanie.
            skrzynka_zalozona = True
            await skrzynki_kont.zaloz_skrzynke(
                settings, sub, nazwa_skrzynki, payload.name, _transport_poczty(request)
            )
        async with _baza(request).session() as session:
            user = await konta.utworz_konto(
                session, adres_konta, payload.password, payload.name, payload.company, sub
            )
            user.adres_kontaktowy = kontaktowy
            if domena_kont:
                # Adres jest skrzynką, więc nie ma czego potwierdzać odsyłaczem na ten sam adres.
                user.email_confirmed_at = utcnow()
            await zgody.zapisz(session, user.id, "rejestracja", zgody.TRESC_REGULAMIN)
            dziennik_bezpieczenstwa.zapisz(
                session, user.id, dziennik_bezpieczenstwa.KONTO_ZALOZONE, request=request
            )
            token, czas = await konta.zaloz_sesje(session, user, request, settings.session_days)
            if not domena_kont:
                await zdarzenia_kont.potwierdzenie_adresu(session, settings, user)
        konto_zapisane = True
    except skrzynki_kont.PocztaNiedostepna as error:
        logger.warning("Rejestracja bez konta: Nexus Mail niedostępny: %s", error)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "kod": "poczta_niedostepna",
                "detail": "Poczta jest chwilowo niedostępna, więc nie założyliśmy konta. Spróbuj za chwilę.",
            },
        )
    except konta.BladKonta as error:
        # Licznik zapisuje własna transakcja, więc dopiero po wycofaniu tej (inaczej blokują się obie).
        await licznik.porazka(adres_ip)
        konflikt = domena_kont and (
            isinstance(error, konta.AdresZajety)
            or (isinstance(error, skrzynki_kont.BladNazwy) and error.kod in skrzynki_kont.KODY_KONFLIKTU)
        )
        if konflikt:
            raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
        raise _blad(error) from error
    finally:
        # Po niepowodzeniu: osierocona skrzynka znika od razu (drugą linią jest uzgodnienie Mail),
        # a rezerwacja zawsze się zwalnia — po sukcesie nazwę trzyma już konto.
        if skrzynka_zalozona and not konto_zapisane:
            await skrzynki_kont.usun_skrzynke(settings, sub, _transport_poczty(request))
        if zarezerwowana:
            await skrzynki_kont.zwolnij(_baza(request), nazwa_skrzynki, sub)
    dane = await _profil(request, user)
    _obudz_poczte(request)
    konta.ustaw_ciasteczko(response, token, czas, settings)
    dane["dalej"] = konta.bezpieczny_adres(payload.next, settings.powrot_dozwolone)
    dane["adres"] = user.email
    dane["platnosc_url"] = None
    if plan_do_zakupu is not None:
        # Plan płatny kupuje się na stronie planów (zgody i płatność Stripe); konto działa na planie
        # bezpłatnym, dopóki opłata nie wejdzie. Gdy rejestracja przyszła z aplikacji (``next`` wskazuje
        # ``/oauth/authorize`` albo aplikację), ``dalej`` zostaje tym adresem — logowanie aplikacji nie może
        # zgubić się po drodze — a płatność czeka w ``platnosc_url`` (ADR-0010, pkt 4).
        adres_planow = f"/konto/plany?plan={plan_do_zakupu['plan']}&okres={plan_do_zakupu['okres']}"
        dane["plan_do_zakupu"] = plan_do_zakupu
        dane["platnosc_url"] = f"{settings.public_url.rstrip('/')}{adres_planow}"
        if not dane["dalej"]:
            dane["dalej"] = adres_planow
    return dane


@router.post("/logowanie")
async def logowanie(payload: Logowanie, request: Request, response: Response) -> dict[str, Any]:
    """Logowanie (ograniczone tempo nieudanych prób z adresu i na login)."""
    konta.sprawdz_naglowek(request)
    settings = _ustawienia(request)
    licznik = _limit(request, "logowanie")
    licznik_konta = _limit(request, "logowanie-konto", settings.login_attempts_per_account_15_min)
    adres_ip = grupa_adresu(client_ip(request))
    konto_proby = klucz_konta(payload.email)
    await _sprawdz_limit(licznik, adres_ip)
    if await licznik_konta.zablokowany(konto_proby):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB)
    wyzwanie = ""
    metody: list[str] = []
    token = ""
    czas = timedelta()
    async with _baza(request).session() as session:
        user = await konta.znajdz_konto(session, payload.email)
        haslo_poprawne = konta.haslo_zgodne(user, payload.password)
        haslo_ok = haslo_poprawne and user is not None and user.active
        if haslo_ok and await dwuetapowe.totp_wlaczone(session, user.id):
            # Hasło poprawne, ale konto wymaga drugiego składnika: sesja powstanie dopiero po nim.
            wyzwanie = await dwuetapowe.utworz_wyzwanie(
                session, settings, dwuetapowe.DRUGI_SKLADNIK, user.id, next=payload.next
            )
            metody = ["kod"] + (
                ["klucz_dostepu"] if await dwuetapowe.klucze_dostepu(session, user.id) else []
            )
        elif haslo_ok:
            await konta.usun_wygasle(session)
            token, czas = await konta.zaloz_sesje(session, user, request, settings.session_days)
            dziennik_bezpieczenstwa.zapisz(
                session, user.id, dziennik_bezpieczenstwa.LOGOWANIE, request=request
            )
    if not haslo_ok:
        await licznik.porazka(adres_ip)
        await licznik_konta.porazka(konto_proby)
        if user is not None:
            # Wpis w osobnej transakcji; klient dostaje wspólny komunikat, powód zostaje w dzienniku konta.
            await dziennik_bezpieczenstwa.zapisz_osobno(
                _baza(request),
                user.id,
                dziennik_bezpieczenstwa.LOGOWANIE_NIEUDANE,
                request=request,
                szczegoly={"powod": "konto_zablokowane" if haslo_poprawne else "haslo"},
            )
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Nieprawidłowy adres e-mail lub hasło. Sprawdź pisownię adresu albo ustaw nowe hasło.",
        )
    if wyzwanie:
        return {"mfa": True, "wyzwanie": wyzwanie, "metody": metody}
    dane = await _profil(request, user)
    # Licznik adresu zostaje: udane logowanie na własne konto nie może zerować prób na cudze konta.
    await licznik_konta.sukces(konto_proby)
    konta.ustaw_ciasteczko(response, token, czas, settings)
    dane["dalej"] = konta.bezpieczny_adres(payload.next, settings.powrot_dozwolone)
    return dane


@router.post("/wylogowanie")
async def wylogowanie(request: Request, response: Response) -> dict[str, bool]:
    konta.sprawdz_naglowek(request)
    settings = _ustawienia(request)
    token = request.cookies.get(settings.cookie_name, "")
    if token:
        async with _baza(request).session() as session:
            sesja = await session.get(PortalSession, token_hash(token))
            wlasciciel = sesja.user_id if sesja is not None else None
            await konta.zakoncz_sesje(session, token)
            if wlasciciel is not None:
                dziennik_bezpieczenstwa.zapisz(
                    session, wlasciciel, dziennik_bezpieczenstwa.WYLOGOWANIE, request=request
                )
    konta.usun_ciasteczko(response, settings)
    return {"ok": True}


@router.get("/ja")
async def moje_konto(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> dict[str, Any]:
    return await _profil(request, user)


@router.get("/sesja")
async def stan_sesji(request: Request, next: str | None = None) -> dict[str, Any]:
    """Czy ktoś jest zalogowany: brak sesji to zwykła odpowiedź ``{"konto": null}``, nie 401.

    Z parametrem ``next`` odpowiedź niesie też ``dalej`` — adres powrotu, o ile zaplecze go dopuszcza.
    """
    user = await konta.konto_sesji(request)
    odpowiedz: dict[str, Any] = {"konto": await _profil(request, user) if user is not None else None}
    if next is not None:
        odpowiedz["dalej"] = konta.bezpieczny_adres(next, _ustawienia(request).powrot_dozwolone)
    return odpowiedz


@router.patch("/profil")
async def zmien_profil(
    payload: ZmianaProfilu, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Konto nie istnieje.")
        try:
            if payload.nip is not None:
                record.nip = konta.sprawdz_nip(payload.nip)
            if payload.adres_kontaktowy is not None:
                kontaktowy = payload.adres_kontaktowy.strip()
                kontaktowy = konta.sprawdz_adres_poczty(kontaktowy) if kontaktowy else ""
                if kontaktowy and skrzynki_kont.w_domenie_kont(kontaktowy, _ustawienia(request)):
                    raise konta.BladKonta("Adres kontaktowy musi być adresem spoza skrzynki konta.")
                record.adres_kontaktowy = kontaktowy
            if any(
                pole is not None
                for pole in (payload.adres_linia, payload.adres_kod_pocztowy, payload.adres_miasto)
            ):
                record.adres_linia, record.adres_kod_pocztowy, record.adres_miasto = (
                    konta.sprawdz_adres_rozliczeniowy(
                        record.adres_linia if payload.adres_linia is None else payload.adres_linia,
                        record.adres_kod_pocztowy
                        if payload.adres_kod_pocztowy is None
                        else payload.adres_kod_pocztowy,
                        record.adres_miasto if payload.adres_miasto is None else payload.adres_miasto,
                    )
                )
        except konta.BladKonta as error:
            raise _blad(error) from error
        record.name = payload.name.strip()[:120]
        record.company = payload.company.strip()[:200]
        record.updated_at = utcnow()
    await _synchronizuj_stripe(request, record.id)
    return await _profil(request, record)


@router.post("/haslo")
async def zmien_haslo(
    payload: ZmianaHasla,
    request: Request,
    response: Response,
    user: PortalUser = Depends(konta.wymagaj_konta),
) -> dict[str, bool]:
    """Zmienia hasło (wymaga obecnego); ``wyloguj_wszedzie`` kończy sesje i logowania aplikacji."""
    licznik = _limit(request, "haslo")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None or not konta.haslo_zgodne(record, payload.current_password):
            await licznik.porazka(adres_ip)
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED,
                "Obecne hasło jest nieprawidłowe. Wpisz je ponownie albo odzyskaj hasło.",
            )
        try:
            konta.sprawdz_nowe_haslo(record, payload.new_password)
            await konta.ustaw_haslo(
                session, record, payload.new_password, wyloguj_wszedzie=payload.wyloguj_wszedzie
            )
        except konta.BladKonta as error:
            raise _blad(error) from error
        zdarzenia_kont.haslo_zmienione(session, record, request, wylogowano=payload.wyloguj_wszedzie)
        dziennik_bezpieczenstwa.zapisz(
            session,
            record.id,
            dziennik_bezpieczenstwa.HASLO_ZMIENIONE,
            request=request,
            szczegoly={"wylogowano_wszedzie": payload.wyloguj_wszedzie},
        )
    _obudz_poczte(request)
    await licznik.sukces(adres_ip)
    if payload.wyloguj_wszedzie:
        konta.usun_ciasteczko(response, _ustawienia(request))
    return {"ok": True}


@router.get("/urzadzenia")
async def urzadzenia(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> list[dict[str, Any]]:
    """Aplikacje zalogowane kontem (OIDC)."""
    return [
        {
            "id": str(wpis.id),
            "name": wpis.nazwa,
            "client_id": wpis.klient,
            "created_at": wpis.utworzone_at.isoformat(),
            "last_used_at": wpis.ostatnio_at.isoformat(),
        }
        for wpis in await serwis.urzadzenia_konta(_baza(request), user.id)
    ]


@router.delete("/urzadzenia/{urzadzenie_id}")
async def cofnij_urzadzenie(
    urzadzenie_id: uuid.UUID, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    """Wylogowuje aplikację: refresh tokeny przestają działać od razu."""
    if not await serwis.cofnij_urzadzenie(_baza(request), user.id, urzadzenie_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono urządzenia.")
    await dziennik_bezpieczenstwa.zapisz_osobno(
        _baza(request),
        user.id,
        dziennik_bezpieczenstwa.APLIKACJA_WYLOGOWANA,
        request=request,
        szczegoly={"urzadzenie_id": str(urzadzenie_id)},
    )
    return {"ok": True}


@router.post("/odzyskiwanie", status_code=status.HTTP_202_ACCEPTED)
async def odzyskiwanie(payload: ProsbaOdzyskania, request: Request) -> dict[str, Any]:
    """Wysyła odsyłacz do ustawienia nowego hasła; odpowiedź nie zdradza, czy konto istnieje.

    Każda prośba liczy się do limitu adresu IP i adresu konta — inaczej formularz służyłby do zasypywania
    cudzej skrzynki wiadomościami.
    """
    konta.sprawdz_naglowek(request)
    licznik = _limit(request, "odzyskiwanie")
    licznik_konta = _limit(request, "odzyskiwanie-konto", ODSYLACZE_NA_ADRES)
    adres_ip = grupa_adresu(client_ip(request))
    konto_proby = klucz_konta(payload.email)
    await _sprawdz_limit(licznik, adres_ip)
    if await licznik_konta.zablokowany(konto_proby):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_ODSYLACZY)
    await licznik.porazka(adres_ip)
    await licznik_konta.porazka(konto_proby)
    async with _baza(request).session() as session:
        user = await konta.znajdz_konto(session, payload.email)
        if user is not None and user.active:
            await zdarzenia_kont.odzyskiwanie_hasla(session, _ustawienia(request), user, request)
    _obudz_poczte(request)
    return {"ok": True, "komunikat": ODSYLACZ_WYSLANY}


@router.post("/odzyskiwanie/haslo")
async def ustaw_nowe_haslo(payload: NoweHaslo, request: Request) -> dict[str, bool]:
    """Nowe hasło z odsyłacza: kończy wszystkie sesje i logowania aplikacji (ktoś mógł znać stare hasło)."""
    konta.sprawdz_naglowek(request)
    licznik = _limit(request, "odzyskiwanie-token")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    async with _baza(request).session() as session:
        try:
            user = await konta.konto_z_tokenu(session, payload.token.strip())
        except konta.BladKonta as error:
            await licznik.porazka(adres_ip)
            raise _blad(error) from error
        try:
            # Hasło niezgodne z polityką wycofuje transakcję, więc odsyłacz działa dalej.
            await konta.ustaw_haslo(session, user, payload.password, wyloguj_wszedzie=True)
        except konta.BladKonta as error:
            raise _blad(error) from error
        zdarzenia_kont.haslo_zmienione(session, user, request, wylogowano=True)
        dziennik_bezpieczenstwa.zapisz(
            session, user.id, dziennik_bezpieczenstwa.HASLO_ODZYSKANE, request=request
        )
    _obudz_poczte(request)
    return {"ok": True}


@router.post("/potwierdzenie", status_code=status.HTTP_202_ACCEPTED)
async def wyslij_potwierdzenie(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    """Nowy odsyłacz potwierdzający adres zalogowanego konta (wcześniejszy przestaje działać)."""
    if user.email_confirmed_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Adres e-mail jest już potwierdzony.")
    licznik = _limit(request, "potwierdzenie")
    klucz = str(user.id)
    await _sprawdz_limit(licznik, klucz)
    await licznik.porazka(klucz)
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Konto nie istnieje.")
        await zdarzenia_kont.potwierdzenie_adresu(session, _ustawienia(request), record)
    _obudz_poczte(request)
    return {"ok": True}


@router.post("/potwierdzenie/adres")
async def potwierdz_adres(payload: PotwierdzenieAdresu, request: Request) -> dict[str, Any]:
    """Potwierdza adres tokenem z odsyłacza; nie wymaga logowania (odsyłacz bywa otwierany na telefonie)."""
    konta.sprawdz_naglowek(request)
    licznik = _limit(request, "potwierdzenie-token")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    async with _baza(request).session() as session:
        try:
            user = await konta.potwierdz_adres(session, payload.token.strip())
        except konta.BladKonta as error:
            await licznik.porazka(adres_ip)
            raise _blad(error) from error
        return {"ok": True, "email": user.email}


@router.delete("")
async def usun_konto(
    payload: UsuniecieKonta,
    request: Request,
    response: Response,
    user: PortalUser = Depends(konta.wymagaj_konta),
) -> dict[str, bool]:
    """Usuwa konto po podaniu hasła i słowa potwierdzenia; operacja nieodwracalna."""
    if payload.potwierdzenie.strip().upper() != konta.POTWIERDZENIE_USUNIECIA:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Wpisz słowo {konta.POTWIERDZENIE_USUNIECIA}, aby potwierdzić usunięcie konta.",
        )
    licznik = _limit(request, "usuniecie")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    # Krótka transakcja odczytu: hasło i identyfikator odnawianej subskrypcji. Wywołanie Stripe idzie już
    # poza transakcją (nie trzymamy bazy na czas wywołania sieciowego).
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None or not konta.haslo_zgodne(record, payload.password):
            await licznik.porazka(adres_ip)
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Hasło jest nieprawidłowe. Wpisz je ponownie.")
        subskrypcja = await konta.subskrypcja_do_zakonczenia(session, record)
    if subskrypcja:
        # Odnawiana subskrypcja kończy się teraz: Stripe nie pobierze opłaty za konto, którego nie będzie.
        # Gdy Stripe nie odpowie, konto zostaje (nie ma opłaty bez konta ani konta bez rozliczenia).
        try:
            await platnosci_api.zakoncz_subskrypcje(request, subskrypcja)
        except HTTPException as error:
            raise HTTPException(
                status.HTTP_502_BAD_GATEWAY,
                "Nie udało się zakończyć planu w systemie płatności, więc konto zostało. "
                "Spróbuj za chwilę albo napisz do pomocy.",
            ) from error
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Konto nie istnieje.")
        await konta.usun_konto_klienta(session, record)
        zdarzenia_kont.konto_usuniete(session, record, _ustawienia(request))
    _obudz_poczte(request)
    konta.usun_ciasteczko(response, _ustawienia(request))
    return {"ok": True}


@router.post("/zmiana-adresu", status_code=status.HTTP_202_ACCEPTED)
async def popros_o_zmiane_adresu(
    payload: ZmianaAdresu, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    """Prośba o zmianę adresu e-mail: potwierdzenie idzie na nowy adres, powiadomienie na dotychczasowy.

    Wymaga hasła konta. Adres zmienia się dopiero po potwierdzeniu odsyłaczem z nowej skrzynki.
    """
    licznik = _limit(request, "zmiana-adresu")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    async with _baza(request).session() as session:
        record = await session.get(PortalUser, user.id)
        if record is None or not konta.haslo_zgodne(record, payload.password):
            await licznik.porazka(adres_ip)
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Hasło jest nieprawidłowe. Wpisz je ponownie.")
        if skrzynki_kont.w_domenie_kont(record.email, _ustawienia(request)):
            # Adres konta jest skrzynką i loginem (decyzja 33): zmienia się tylko adres kontaktowy.
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Adres tego konta jest jego skrzynką i nie można go zmienić. "
                "Możesz zmienić adres kontaktowy w profilu.",
            )
        try:
            token, nowy = await konta.token_zmiany_adresu(session, record, payload.nowy_email)
        except konta.BladKonta as error:
            raise _blad(error) from error
        zdarzenia_kont.prosba_o_zmiane_adresu(session, _ustawienia(request), record, nowy, token, request)
        dziennik_bezpieczenstwa.zapisz(
            session,
            record.id,
            dziennik_bezpieczenstwa.ADRES_PROSBA,
            request=request,
            szczegoly={"nowy_email": nowy},
        )
    await licznik.porazka(adres_ip)
    _obudz_poczte(request)
    return {"ok": True, "nowy_email": nowy}


@router.post("/zmiana-adresu/potwierdzenie")
async def potwierdz_zmiane_adresu(payload: PotwierdzenieZmianyAdresu, request: Request) -> dict[str, Any]:
    """Zmienia adres konta tokenem z odsyłacza; bez logowania, bo odsyłacz bywa otwierany na telefonie."""
    konta.sprawdz_naglowek(request)
    licznik = _limit(request, "zmiana-adresu-token")
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    try:
        async with _baza(request).session() as session:
            user, dawny = await konta.potwierdz_zmiane_adresu(session, payload.token.strip())
            zdarzenia_kont.adres_zmieniony(session, user, dawny)
            dziennik_bezpieczenstwa.zapisz(
                session,
                user.id,
                dziennik_bezpieczenstwa.ADRES_ZMIENIONY,
                request=request,
                szczegoly={"dawny_email": dawny, "nowy_email": user.email},
            )
    except konta.BladKonta as error:
        await licznik.porazka(adres_ip)
        raise _blad(error) from error
    await _synchronizuj_stripe(request, user.id)
    _obudz_poczte(request)
    return {"ok": True, "email": user.email}


@router.get("/eksport")
async def eksport(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> JSONResponse:
    """Dane konta przechowywane w Nexus Home jako plik JSON do pobrania (RODO art. 20)."""
    dane = await eksport_danych.zbierz(_baza(request), user)
    nazwa = f"dane-konta-{utcnow():%Y-%m-%d}.json"
    return JSONResponse(
        dane,
        headers={"Content-Disposition": f'attachment; filename="{nazwa}"', "Cache-Control": "no-store"},
    )


@router.post("/kontakt", status_code=status.HTTP_202_ACCEPTED)
async def kontakt(payload: Kontakt, request: Request) -> dict[str, Any]:
    """Wiadomość z formularza kontaktowego do pomocy; odpowiedź przyjdzie na podany adres.

    Formularz jest publiczny, więc każda wiadomość liczy się do limitu adresu IP.
    """
    konta.sprawdz_naglowek(request)
    licznik = _limit(request, "kontakt", KONTAKT_NA_ADRES)
    adres_ip = grupa_adresu(client_ip(request))
    await _sprawdz_limit(licznik, adres_ip)
    try:
        adres = konta.sprawdz_adres_poczty(payload.email)
    except konta.BladKonta as error:
        raise _blad(error) from error
    await licznik.porazka(adres_ip)
    async with _baza(request).session() as session:
        zdarzenia_kont.wiadomosc_z_formularza(
            session,
            _ustawienia(request),
            payload.imie.strip(),
            adres,
            " ".join(payload.temat.split()),
            payload.tresc.strip(),
        )
    _obudz_poczte(request)
    return {"ok": True, "komunikat": KONTAKT_PRZYJETY}
