# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/app.py
# Responsibility:   Implements app.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Aplikacja FastAPI: API czatu i serwowanie interfejsu WWW."""

from __future__ import annotations

import asyncio
import hashlib
import logging
import signal
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from email.utils import parsedate
from pathlib import Path
from types import FrameType
from urllib.parse import quote

from fastapi import Depends, FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response
from starlette.routing import Match, Route
from starlette.types import Receive, Scope, Send

from nexus import __version__, slady
from nexus import metrics as metryki
from nexus.agent import sandbox as piaskownica
from nexus.api import auth, conversations, files, modules, runs, voice
from nexus.api import markers as znaczniki
from nexus.api.observability import Obserwowalnosc, kontekst_ze_sciezki
from nexus.config import Settings, get_settings
from nexus.db import Database
from nexus.events import EventBus
from nexus.families_organizations.errors import BladNadzoru
from nexus.home import client as klient_home
from nexus.home.assistant import WymaganyPlanZAsystentem
from nexus.home.service import OdmowaUslugi
from nexus.knowledge import baza_wiedzy
from nexus.limit_streams import LimitStrumieni
from nexus.limit_tasks import LimitZadan
from nexus.logging_setup import configure_logging, maskuj_tokeny_w_dzienniku_dostepu
from nexus.pool_connections import ROLA_API, parametry_puli
from nexus.portal.kanaly import PRZENIESIONE_DO_HOME, host_aplikacji
from nexus.portal.settings import portal_settings
from nexus.storage import create_storage
from nexus.voice import utworz_mowe

logger = logging.getLogger(__name__)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(self), geolocation=()",
    "Content-Security-Policy": (
        "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; "
        "style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; "
        "frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; "
        "worker-src 'self'; manifest-src 'self'"
    ),
}
# Pliki PWA, które przeglądarka musi zawsze sprawdzać (aktualizacje aplikacji).
NO_CACHE_FILES = frozenset(
    {"sw.js", "registerSW.js", "share-target.js", "manifest.webmanifest", "index.html", "tools.js"}
)
IMMUTABLE = "public, max-age=31536000, immutable"
# Typy podawane wprost: `mimetypes` zależy od pliku mime.types systemu, a bez poprawnego
# typu przeglądarka nie narysuje tła AVIF ani nie wczyta kroju i napisów.
MEDIA_TYPES = {
    ".webmanifest": "application/manifest+json",
    ".js": "text/javascript",
    ".avif": "image/avif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".vtt": "text/vtt",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
}
# Materiały marki: kroje, znak, ikony, tła, plakaty, nagrania i napisy. Nazwy są stałe i nie
# niosą skrótu treści, a `frontend/scripts/assets.py` przelicza je przy każdym `prebuild` —
# wieczysta ważność podawałaby starą treść pod tą samą nazwą. Doba bez zapytania, potem
# miesiąc podawania z pamięci z jednoczesnym odświeżeniem w tle. Odświeżenie jest tanie,
# bo trasa `spa` odpowiada na nie kodem 304, gdy plik się nie zmienił.
MEDIA_SUFFIXES = frozenset(
    {".woff2", ".mp4", ".webm", ".vtt", ".avif", ".webp", ".png", ".jpg", ".svg", ".ico"}
)
MEDIA_CACHE = "public, max-age=86400, stale-while-revalidate=2592000"
# Znaczniki wersji przenoszone do odpowiedzi 304: reszta nagłówków jest tam zbędna.
ZNACZNIKI_WERSJI = ("cache-control", "etag", "last-modified")


def niezmieniony(request: Request, odpowiedz: Response) -> bool:
    """Czy przeglądarka trzyma już tę wersję pliku (If-None-Match, If-Modified-Since)."""
    podane = request.headers.get("if-none-match")
    if podane:
        etag = odpowiedz.headers.get("etag", "")
        # „*” znaczy „dowolna wersja zasobu” (RFC 9110 §13.1.2): jeżeli plik w ogóle
        # istnieje, warunek jest spełniony i należy odpowiedzieć 304. Wcześniej wpadało
        # to w porównanie znaczników i wracało pełną treścią.
        if podane.strip() == "*":
            return True
        return bool(etag) and etag in [z.strip().removeprefix("W/") for z in podane.split(",")]
    od = parsedate(request.headers.get("if-modified-since", ""))
    zmiana = parsedate(odpowiedz.headers.get("last-modified", ""))
    return od is not None and zmiana is not None and od >= zmiana


def plik_z_warunkiem(sciezka: Path, cache: str, request: Request) -> Response:
    """Plik ze znacznikami wersji. Gdy kopia odwiedzającego jest aktualna — 304 bez treści.

    `FileResponse` samo nie obsługuje żądań warunkowych (robi to wyłącznie `StaticFiles`),
    więc bez tego kroku każde odświeżenie materiału pobierało go w całości od nowa.
    """
    odpowiedz = FileResponse(
        sciezka,
        media_type=MEDIA_TYPES.get(sciezka.suffix),
        headers={"Cache-Control": cache},
        stat_result=sciezka.stat(),
    )
    if not niezmieniony(request, odpowiedz):
        return odpowiedz
    znaczniki = {k: odpowiedz.headers[k] for k in ZNACZNIKI_WERSJI if k in odpowiedz.headers}
    return Response(status_code=304, headers=znaczniki)


def bez_tresci(odpowiedz: Response, request: Request) -> Response:
    """Odpowiedź na HEAD: te same nagłówki co przy GET, bez treści.

    Trasa zbiorcza była wcześniej wyłącznie ``GET``, więc każde ``HEAD`` — a tym pytają
    sprawdzarki odsyłaczy, monitoring dostępności i serwery proxy — dostawało 405 na plik,
    który normalnie się pobiera. RFC 9110 wymaga, żeby HEAD odpowiadał tym samym, co GET,
    tylko bez ciała; ``content-length`` zostaje, bo mówi o rozmiarze zasobu.
    """
    if request.method != "HEAD":
        return odpowiedz
    pusta = Response(status_code=odpowiedz.status_code)
    pusta.raw_headers = list(odpowiedz.raw_headers)
    return pusta


class ImmutableStatic(StaticFiles):
    """Zasoby z nazwą zawierającą skrót treści – buforowane bezterminowo."""

    def file_response(self, *args, **kwargs) -> Response:  # type: ignore[no-untyped-def]
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = IMMUTABLE
        return response


class SecurityHeaders(BaseHTTPMiddleware):
    """Nagłówki bezpieczeństwa dla wszystkich odpowiedzi."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        for name, value in SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        if request.url.path.startswith("/api/") or host_aplikacji(request.headers.get("host", "")):
            # Część API jest otwarta dla renderera wyszukiwarki (``kanaly.OTWARTE_API``), ale
            # do indeksu mają trafić strony zbudowane z tych danych, nie surowy JSON. Host samej
            # aplikacji (po rozdziale witryny) nie trafia do indeksu wcale.
            response.headers.setdefault("X-Robots-Tag", "noindex")
        return response


#: Adresy sond dostępności: nie podlegają ograniczeniu częstości.
BEZ_LIMITU_ZADAN = frozenset({"/api/health", "/api/ready"})


class OgraniczenieCzestosci(BaseHTTPMiddleware):
    """Ogranicza częstość żądań do ``/api/`` (``nexus.limit_tasks``); ponad limit — 429 z ``Retry-After``."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        limit: LimitZadan | None = getattr(request.app.state, "limit_zadan", None)
        sciezka = request.url.path
        if limit is None or not sciezka.startswith("/api/") or sciezka in BEZ_LIMITU_ZADAN:
            return await call_next(request)
        poswiadczenie = request.headers.get("authorization", "") or request.cookies.get(
            request.app.state.settings.cookie_name, ""
        )
        skrot = hashlib.sha256(poswiadczenie.encode("utf-8")).hexdigest()[:24] if poswiadczenie else ""
        czekaj = await limit.sprawdz(skrot, auth.client_ip(request))
        if czekaj:
            return JSONResponse(
                {"detail": "Zbyt wiele żądań. Spróbuj ponownie za chwilę."},
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(czekaj), "Cache-Control": "no-store"},
            )
        return await call_next(request)


class TrasaStronAplikacji(APIRoute):
    """Zapas stron aplikacji (``/{path:path}``) z pominięciem adresów pod ``/api/``.

    Tam rozstrzyga router API. Zapas przyjmujący ``GET`` pod ``/api/`` zasłaniał 405 punktów
    przyjmujących inną metodę, a jego częściowe dopasowanie dawało 405 zamiast 404 każdemu
    ``POST``, ``PUT``, ``PATCH`` i ``DELETE`` na nieistniejący adres.
    """

    def matches(self, scope: Scope) -> tuple[Match, Scope]:
        dopasowanie, zakres = super().matches(scope)
        if dopasowanie is not Match.NONE and str(zakres["path_params"]["path"]).startswith("api/"):
            return Match.NONE, {}
        return dopasowanie, zakres


class NieznanyAdresApi(Route):
    """Nieznany adres pod ``/api/``: 404 JSON dla każdej metody.

    Dopasowanie jest zawsze częściowe, a trasa stoi na końcu wykazu, więc router sięga po nią
    tylko wtedy, gdy żadna trasa nie pasuje w pełni i żadna wcześniejsza częściowo. Istniejący
    adres z inną metodą dostaje dalej 405 od własnej trasy, a adres pod ``/api/`` nie
    przekierowuje na wariant z ukośnikiem na końcu lub bez niego.
    """

    def matches(self, scope: Scope) -> tuple[Match, Scope]:
        dopasowanie, zakres = super().matches(scope)
        return (Match.NONE if dopasowanie is Match.NONE else Match.PARTIAL), zakres

    async def handle(self, scope: Scope, receive: Receive, send: Send) -> None:
        # Bez sprawdzenia metody z `Route.handle`: trasa z funkcją przyjmuje tylko GET i HEAD,
        # więc każda inna metoda dostałaby tu 405 zamiast 404.
        await self.app(scope, receive, send)


async def nie_znaleziono_w_api(request: Request) -> Response:
    """Odpowiedź trasy ``NieznanyAdresApi``; na ``HEAD`` te same nagłówki bez treści."""
    return bez_tresci(JSONResponse({"detail": "Nie znaleziono."}, status_code=404), request)


#: Najczęstsze powody odrzucenia danych — po polsku i tak, żeby dało się poprawić.
#:
#: Reszta trafia na zdanie ogólne. Wykaz jest krótki celowo: ma pokrywać to, co klient
#: naprawdę zobaczy (za długi tekst, brak pola, zła liczba), a nie wszystkie kody pydantica.
POWODY_ODRZUCENIA: dict[str, str] = {
    "missing": "Brakuje pola „{pole}”.",
    "string_too_long": "Pole „{pole}” jest za długie.",
    "string_too_short": "Pole „{pole}” jest za krótkie.",
    "int_parsing": "Pole „{pole}” musi być liczbą.",
    "float_parsing": "Pole „{pole}” musi być liczbą.",
    "bool_parsing": "Pole „{pole}” musi być wartością tak/nie.",
    "uuid_parsing": "Pole „{pole}” musi być poprawnym identyfikatorem.",
    "value_error": "Nieprawidłowa wartość pola „{pole}”.",
    "greater_than_equal": "Wartość pola „{pole}” jest za mała.",
    "less_than_equal": "Wartość pola „{pole}” jest za duża.",
}


def _po_polsku(pole: str, rodzaj: str) -> str:
    """Zdanie o jednym odrzuconym polu — z powodem, jeżeli go znamy."""
    return POWODY_ODRZUCENIA.get(rodzaj, "Nieprawidłowa wartość pola „{pole}”.").format(pole=pole)


def _zglos_zamykanie_przy_sigterm(app: FastAPI) -> None:
    """Po SIGTERM ustawia ``app.state.zamykanie``, a potem wywołuje dotychczasową procedurę (uvicorn).

    Strumienie SSE sprawdzają znacznik i kończą się same, więc zamknięcie repliki nie czeka na klientów.
    """
    petla = asyncio.get_running_loop()
    poprzednia = signal.getsignal(signal.SIGTERM)

    def obsluz(numer: int, ramka: FrameType | None) -> None:
        petla.call_soon_threadsafe(app.state.zamykanie.set)
        if callable(poprzednia):
            poprzednia(numer, ramka)

    try:
        signal.signal(signal.SIGTERM, obsluz)
    except ValueError:  # poza głównym wątkiem (testy, osadzenie) znacznika nie podłączamy
        logger.debug("Znacznik zamykania repliki niepodłączony: lifespan poza głównym wątkiem.")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Tworzy aplikację z podanymi (lub środowiskowymi) ustawieniami."""
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        configure_logging(settings.logi_dir, "api", json_format=settings.dziennik_json)
        maskuj_tokeny_w_dzienniku_dostepu()
        slady.skonfiguruj(settings, "api")
        metryki.uruchom_serwer(settings, "api")
        database = Database(settings.database_url, **parametry_puli(settings, ROLA_API))
        await database.wymagaj_aktualnego_schematu()
        app.state.settings = settings
        app.state.database = database
        app.state.storage = create_storage(settings)
        app.state.events = EventBus(settings.redis_url)
        app.state.limit_strumieni = LimitStrumieni(settings)
        app.state.zamykanie = asyncio.Event()
        _zglos_zamykanie_przy_sigterm(app)
        app.state.limit_zadan = LimitZadan(settings)
        app.state.voice = utworz_mowe(settings)
        if settings.voice_warm_up and not settings.mowa_gniazdo:
            asyncio.get_running_loop().run_in_executor(None, app.state.voice.warm_up)
        # Sprawdzenie bwrap i lista sekretów łańcucha w tle: pierwsze polecenie terminala modułu Kod
        # nie wykonuje ich już w pętli zdarzeń.
        asyncio.get_running_loop().run_in_executor(None, piaskownica.przygotuj)
        app.state.knowledge = baza_wiedzy(settings)
        yield
        await app.state.events.close()
        await app.state.limit_strumieni.close()
        await app.state.limit_zadan.close()
        await database.close()

    app = FastAPI(
        title="Danaco Nexus",
        version=__version__,
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        dependencies=[Depends(kontekst_ze_sciezki)],
    )
    app.add_middleware(OgraniczenieCzestosci)
    app.add_middleware(SecurityHeaders)
    app.add_middleware(Obserwowalnosc)

    @app.exception_handler(RequestValidationError)
    async def bledne_dane(_: Request, blad: RequestValidationError) -> JSONResponse:
        """Odpowiedź 422 zrozumiała dla człowieka i po polsku.

        Domyślna odpowiedź FastAPI to **lista** obiektów z angielskim opisem
        („Input should be a valid integer…”) i nazwą pola z wnętrza schematu. Interfejs
        bierze `detail` tylko wtedy, gdy jest napisem, więc użytkownik widział z tego
        „Błąd serwera (422)” — komunikat i nieprawdziwy (to nie serwer się pomylił,
        tylko dane), i nic nie mówiący. Zostawiamy kod 422 i wykaz pól pod `pola`
        (przydaje się przy diagnozie), a `detail` mówi po polsku, czego dotyczy sprawa.
        """
        wpisy = blad.errors()
        pola = [
            ".".join(str(czesc) for czesc in wpis.get("loc", ()) if czesc not in {"body", "query", "path"})
            for wpis in wpisy
        ]
        nazwane = [nazwa for nazwa in pola if nazwa]
        rodzaje = {str(wpis.get("type", "")) for wpis in wpisy}
        if len(nazwane) == 1:
            tresc = _po_polsku(nazwane[0], str(wpisy[0].get("type", "")))
        elif nazwane and rodzaje == {"missing"}:
            # Pola, których nie przysłano, nie są „nieprawidłowe” — po prostu ich nie ma.
            # Przy jednym polu mówiliśmy to poprawnie, przy dwóch nagle nie.
            tresc = "Brakuje pól: " + ", ".join(f"„{nazwa}”" for nazwa in nazwane) + "."
        elif nazwane:
            tresc = "Nieprawidłowe wartości pól: " + ", ".join(f"„{nazwa}”" for nazwa in nazwane) + "."
        else:
            tresc = "Nieprawidłowe dane w żądaniu."
        return JSONResponse({"detail": tresc, "pola": nazwane}, status_code=422)

    @app.exception_handler(OdmowaUslugi)
    async def odmowa_uslugi(_: Request, blad: OdmowaUslugi) -> JSONResponse:
        return blad.odpowiedz()

    @app.exception_handler(WymaganyPlanZAsystentem)
    async def wymagany_plan(_: Request, blad: WymaganyPlanZAsystentem) -> JSONResponse:
        return blad.odpowiedz()

    @app.exception_handler(BladNadzoru)
    async def blad_nadzoru(_: Request, blad: BladNadzoru) -> JSONResponse:
        naglowki = {"Cache-Control": "no-store"}
        return JSONResponse(blad.jako_slownik(), status_code=blad.status, headers=naglowki)

    @app.exception_handler(klient_home.KontoNiedostepne)
    async def konto_niedostepne(_: Request, __: klient_home.KontoNiedostepne) -> JSONResponse:
        return JSONResponse({"detail": "Konto jest nieaktywne – zaloguj się ponownie."}, status_code=401)

    @app.exception_handler(klient_home.BladHome)
    async def home_niedostepny(_: Request, blad: klient_home.BladHome) -> JSONResponse:
        logger.warning("Nexus Home: %s", blad)
        return JSONResponse(
            {"detail": "Konta Nexus Home są chwilowo niedostępne. Spróbuj za chwilę."}, status_code=503
        )

    for module in (auth, conversations, files, runs, voice):
        app.include_router(module.router)
    # Moduły aplikacji (nexus/api/modules/*.py) – podłączane automatycznie.
    for router in modules.routers():
        app.include_router(router)

    # `HEAD` obok `GET`, bo trasy FastAPI (`APIRoute`) nie dokładają `HEAD` samoczynnie —
    # inaczej niż zwykłe trasy Starlette. Bez tego `HEAD /api/health` nie pasowało do tej
    # trasy i kończyło się błędem (wtedy 404 z zapasu SPA, dziś byłoby 405), choć `GET`
    # zwracał 200. Sondy dostępności pytają zwykle metodą `HEAD`, bo nie potrzebują ciała
    # odpowiedzi, więc monitor zgłaszałby działającą usługę jako niedostępną.
    @app.api_route("/api/health", methods=["GET", "HEAD"])
    async def health() -> dict[str, str]:
        return {"status": "ok", "version": __version__}

    # Gotowość repliki na ruch: baza i Valkey odpowiadają. Odróżnia „proces żyje” (/api/health, bez
    # zależności) od „proces może przyjąć żądanie” — wdrożenie kroczące i serwer Caddy pytają o to drugie.
    @app.api_route("/api/ready", methods=["GET", "HEAD"])
    async def ready(request: Request) -> JSONResponse:
        sprawdzenia: dict[str, bool | None] = {
            "postgres": await metryki.sprawdz_baze(request.app.state.database),
            "valkey": await request.app.state.events.ping(),
        }
        gotowa = all(wynik is not False for wynik in sprawdzenia.values())
        return JSONResponse(
            {"status": "ok" if gotowa else "niegotowy", "version": __version__, "sprawdzenia": sprawdzenia},
            status_code=status.HTTP_200_OK if gotowa else status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    static = settings.static_dir
    if (static / "index.html").is_file():
        if (static / "assets").is_dir():
            app.mount("/assets", ImmutableStatic(directory=static / "assets"), name="assets")

        @app.post("/share-target", include_in_schema=False)
        async def share_target(request: Request) -> Response:
            # Udostępnianie obsługuje service worker. Bez niego — czyli **przy pierwszym
            # uruchomieniu po instalacji**, a to właśnie wtedy ktoś najczęściej próbuje
            # udostępnić pierwszą rzecz — żądanie trafiało tutaj i wracało na „/”, gubiąc
            # po cichu wszystko, co użytkownik wysłał. Tekst da się przenieść adresem,
            # więc go przenosimy; pliki nie przeżyją przekierowania i po nie trzeba wrócić,
            # gdy service worker już stoi.
            formularz = await request.form()
            czesci = [str(formularz.get(pole) or "").strip() for pole in ("title", "text", "url")]
            tekst = "\n".join(czesc for czesc in czesci if czesc)
            cel = f"/?tekst={quote(tekst, safe='')}" if tekst else "/"
            return RedirectResponse(cel, status_code=303)

        async def _znaczniki_tresci(rodzaj: str, adres: str) -> znaczniki.Znaczniki | None | str:
            """Znaczniki pozycji portalu z bazy.

            ``None`` znaczy „pozycji nie ma albo jest szkicem” (wtedy adres zasługuje na 404),
            a ``"nieznane"`` — „baza nie odpowiedziała”. Bez tego rozróżnienia chwilowa awaria
            bazy kazałaby wyszukiwarkom uznać opublikowany wpis za usunięty.
            """
            from nexus.portal import content as tresc
            from nexus.portal import repository as repozytorium
            from nexus.portal.repository import BrakTresci

            baza: Database = app.state.database
            try:
                async with baza.session() as session:
                    record = await repozytorium.pobierz(session, rodzaj, tresc.slug(adres))
            except BrakTresci:
                return None
            except Exception:
                return "nieznane"
            seo = record.seo if isinstance(record.seo, dict) else {}
            return znaczniki.Znaczniki(
                tytul=znaczniki.z_marka(str(seo.get("meta_title") or record.title)),
                opis=znaczniki.skroc_opis(str(seo.get("meta_description") or record.excerpt or "")),
                sciezka=f"/portal/{ 'blog' if rodzaj == 'blog' else rodzaj }/{record.slug}"
                if rodzaj != "strona"
                else f"/portal/s/{record.slug}",
                obraz=str(seo.get("og_image") or "/og.png"),
                indeksuj=not seo.get("noindex"),
            )

        def _powloka_404(plik: Path) -> Response:
            """Powłoka aplikacji z kodem 404 i ``noindex`` — klient dorysuje „nie znaleziono”."""
            try:
                dokument = znaczniki.bez_indeksu(plik.read_text(encoding="utf-8"))
            except OSError:
                return Response(status_code=404)
            return HTMLResponse(
                dokument,
                status_code=404,
                headers={"Cache-Control": "no-cache", "X-Robots-Tag": "noindex"},
            )

        _PRZENIESIONE = {"/portal/s/autor": "/portal/s/o-danaco-nexus"}

        def _przekierowanie_adresu(sciezka: str, request: Request) -> Response | None:
            """301 na postać kanoniczną adresu: małe litery i bez ukośnika końcowego.

            Adres z wielką literą albo ukośnikiem na końcu dawał tę samą stronę pod drugim
            adresem (duplikat w indeksie); teraz wskazuje jedyny właściwy. Zapytanie zostaje.
            Dotyczy wyłącznie stron (pliki i ``/api/`` nie docierają do tej funkcji).
            """
            kanoniczny = "/" + "/".join(czlon for czlon in sciezka.lower().split("/") if czlon)
            # Strona autora zniknęła z witryny (plan spójności, R1); adres był w mapie witryny,
            # więc wyszukiwarka dostaje stały odsyłacz do strony o produkcie.
            kanoniczny = _PRZENIESIONE.get(kanoniczny, kanoniczny)
            zapytanie = request.url.query
            if (cel := PRZENIESIONE_DO_HOME.get(kanoniczny)) is not None:
                # Znaczniki kampanii z dawnych odnośników „/wyprobuj” idą dalej do zakładania konta.
                zachowaj = zapytanie and cel.startswith("/")
                return RedirectResponse(f"{cel}?{zapytanie}" if zachowaj else cel, status_code=301)
            if "/" + sciezka == kanoniczny:
                return None
            return RedirectResponse(f"{kanoniczny}?{zapytanie}" if zapytanie else kanoniczny, status_code=301)

        def _prerender_adresu(adres: str, request: Request, ustawienia: Settings) -> Path | None:
            """Plik prerenderu dla gościa i robota (``None`` – podaj zwykłą powłokę).

            Prerender dostają adresy bez parametrów ``znaczniki.PARAMETRY_POWLOKI`` i spoza hosta
            aplikacji. Pierwszeństwo ma katalog danych (prerender po publikacji materiału,
            ``nexus.portal.prerender``), potem ``<static>/prerender`` z budowy wydania.
            """
            from nexus.portal import prerender as prerender_portalu

            if any(nazwa in request.query_params for nazwa in znaczniki.PARAMETRY_POWLOKI):
                return None
            if host_aplikacji(request.headers.get("host", "")):
                return None
            for katalog in prerender_portalu.katalogi_prerenderu(ustawienia, static):
                if (plik := znaczniki.sciezka_prerenderu(katalog, adres)) is not None:
                    return plik
            return None

        async def _strona_spa(
            plik: Path, sciezka: str, request: Request, ustawienia: Settings
        ) -> Response:
            """``index.html`` albo prerender adresu ze znacznikami – także dla robotów bez JavaScriptu.

            Prerender (``<static>/prerender/<ścieżka>/index.html``) niesie treść strony w ``#root``;
            znaczniki z bazy zastępują w nim te z budowy, więc dokument ma po jednym tytule,
            adresie kanonicznym i opisie. Bez pliku, z parametrami powłoki albo na hoście
            aplikacji serwer podaje ``index.html``. Pozostałe adresy idą bez zmian, więc
            zachowują żądania warunkowe (304) i nie kosztują ani jednego zapytania do bazy.
            Adres spoza białej listy (``znaczniki.TRASY_APLIKACJI``, portal, pliki) dostaje 404.
            """
            if (przekierowanie := _przekierowanie_adresu(sciezka, request)) is not None:
                return przekierowanie
            adres = "/" + sciezka.strip("/")
            # Adres, którego nie ma ani w aplikacji, ani w portalu, jest po prostu nieistniejący —
            # kod 200 z powłoką trzymałby taki adres w indeksie wyszukiwarki („miękkie 404”).
            if not znaczniki.adres_znany(adres):
                return _powloka_404(plik)
            znaleziony: znaczniki.Znaczniki | None | str = znaczniki.STALE.get(adres)
            brak_pozycji = False
            if znaleziony is None and (pozycja := znaczniki.sciezka_tresci(adres)) is not None:
                znaleziony = await _znaczniki_tresci(*pozycja)
                brak_pozycji = znaleziony is None
            if brak_pozycji:
                # Adres wpisu, którego nie ma: powłoka aplikacji, ale ze statusem 404.
                # Kod 200 na nieistniejącym wpisie to „miękkie 404” — wyszukiwarka trzyma
                # taki adres w indeksie i pokazuje go zamiast działającej strony.
                return _powloka_404(plik)
            # Host samej aplikacji (``app.``) i adresy za logowaniem nie trafiają do indeksu.
            na_hoscie_aplikacji = host_aplikacji(request.headers.get("host", ""))
            bez_indeksu = na_hoscie_aplikacji or (
                znaleziony.indeksuj is False
                if isinstance(znaleziony, znaczniki.Znaczniki)
                else not znaczniki.indeksowalna_trasa(adres)
            )
            if not bez_indeksu and (prerender := _prerender_adresu(adres, request, ustawienia)):
                plik = prerender
            if not isinstance(znaleziony, znaczniki.Znaczniki) and not na_hoscie_aplikacji:
                odpowiedz = plik_z_warunkiem(plik, "no-cache", request)
                if bez_indeksu:
                    odpowiedz.headers["X-Robots-Tag"] = "noindex"
                return odpowiedz
            try:
                dokument = plik.read_text(encoding="utf-8")
            except OSError:
                return plik_z_warunkiem(plik, "no-cache", request)
            if isinstance(znaleziony, znaczniki.Znaczniki):
                dokument = znaczniki.zastosuj(dokument, znaleziony, portal_settings(ustawienia).base_url)
            if na_hoscie_aplikacji:
                dokument = znaczniki.bez_indeksu(dokument)
            naglowki = {"Cache-Control": "no-cache"}
            if bez_indeksu:
                naglowki["X-Robots-Tag"] = "noindex"
            return HTMLResponse(dokument, headers=naglowki)

        async def strona_glowna(request: Request) -> Response:
            """Strona produktu pod „/”: trasę ``/`` obsługuje ``modules/embedding.py``, które tu oddaje."""
            return bez_tresci(await _strona_spa(static / "index.html", "", request, settings), request)

        app.state.strona_glowna = strona_glowna

        async def spa(path: str, request: Request) -> Response:
            # „/index.html” to ta sama strona co „/” — jeden adres w indeksie (301, nie 200).
            if path == "index.html":
                # Service worker pobiera powłokę do wstępnego bufora zwykłym fetch, nie nawigacją:
                # dostaje surowy index.html, bo przekierowanie dałoby mu prerender strony produktu.
                tryb = request.headers.get("sec-fetch-mode")
                if "__WB_REVISION__" in request.query_params or (tryb and tryb != "navigate"):
                    powloka = plik_z_warunkiem(static / "index.html", "no-cache", request)
                    powloka.headers["X-Robots-Tag"] = "noindex"
                    return bez_tresci(powloka, request)
                zapytanie = request.url.query
                cel = f"/?{zapytanie}" if zapytanie else "/"
                return bez_tresci(RedirectResponse(cel, status_code=301), request)
            candidate = (static / path).resolve()
            # Brakujący **plik** to 404, nie strona aplikacji.
            #
            # Zapas jednostronicowy odpowiadał dotąd stroną i kodem **200** na każdy adres,
            # także na `/ruch/stany/ilustracja.webm`, którego nie ma. Przeglądarka dostawała
            # wtedy HTML w miejsce nagrania (i po cichu brała następne źródło), pamięci
            # podręczne zapisywały „sukces”, a literówka w ścieżce zasobu nie odzywała się
            # niczym. Adresy aplikacji nie mają kropki w ostatnim członie (`/c/<uuid>`,
            # `/m/<id>`, `/portal/…`), a adresy plików mają — i po tym je rozróżniamy.
            # Strony użytkownika spod `/s/<adres>/` obsługuje wcześniejszy router, więc
            # ta gałąź ich nie dotyczy.
            jest_plik = candidate.is_relative_to(static.resolve()) and candidate.is_file()
            if path and "." in path.rsplit("/", 1)[-1] and not jest_plik:
                return JSONResponse({"detail": "Nie znaleziono pliku."}, status_code=404)
            if path and jest_plik:
                cache = "no-cache" if candidate.name in NO_CACHE_FILES else "public, max-age=86400"
                if candidate.name.startswith("workbox-"):
                    cache = IMMUTABLE
                elif candidate.name not in NO_CACHE_FILES and candidate.suffix in MEDIA_SUFFIXES:
                    cache = MEDIA_CACHE
                return bez_tresci(plik_z_warunkiem(candidate, cache, request), request)
            return bez_tresci(await _strona_spa(static / "index.html", path, request, settings), request)

        app.router.add_api_route(
            "/{path:path}",
            spa,
            methods=["GET", "HEAD"],
            include_in_schema=False,
            route_class_override=TrasaStronAplikacji,
        )

    # Na końcu wykazu także bez zbudowanego interfejsu: te same 404 w każdej instalacji. Goły
    # „/api” nie przekierowuje wtedy na „/api/”; przy interfejsie obsługuje go, jak dotąd,
    # wcześniejszy zapas stron.
    for wzorzec in ("/api", "/api/{reszta:path}"):
        app.router.routes.append(NieznanyAdresApi(wzorzec, nie_znaleziono_w_api, include_in_schema=False))
    return app


app = create_app()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
