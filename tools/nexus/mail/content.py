# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/mail/content.py
# Responsibility:   Implements content.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Treści korespondencji stałej Danaco Nexus: każda wiadomość z metadanymi, blokami i danymi przykładowymi.

Zasady języka (branding/BRAND_GUIDE.md, rozdz. 3): najpierw wynik, konkret zamiast ogólnika, bez
wykrzykników i emoji, „Ty/Twój” wielką literą, marka o sobie w 3. osobie, formy bez rodzaju
gramatycznego tam, gdzie podmiotem jest osoba. W tekstach dla użytkownika nie pada słowo
„kredyty” (backend/nexus/payments/states.py) — mówimy o zakresie pracy i o dostępie.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from urllib.parse import urlencode

from system import (
    NBSP,
    Blok,
    akapit,
    ilustracja,
    jesli,
    kod_jednorazowy,
    linia,
    lista,
    lista_petla,
    nadtytul,
    notka,
    odsylacz_dalej,
    odsylacz_zapasowy,
    pasek,
    pole_tekstu,
    powitanie,
    prawne,
    przycisk,
    rachunek,
    ramka,
    szczegoly,
    tytul,
)

POMOC = "[{{ email_pomocy }}](mailto:{{ email_pomocy }})"

# Stałe wspólne: przekazuje je kod (konfiguracja), nie zdarzenie.
WSPOLNE: dict[str, tuple[str, str]] = {
    "zasoby": ("adres katalogu obrazów i krojów wiadomości", "https://danaco-nexus.pl/brand/e-mail/v1"),
    "adres_portalu": ("adres strony produktu", "https://nexus.danaco-nexus.pl"),
    "link_aplikacji": ("adres aplikacji (okno Nexusa)", "https://app.danaco-nexus.pl/"),
    "link_konta": ("strona konta w portalu (logowanie, „Odzyskaj hasło”)", "https://app.danaco-nexus.pl/portal/konto"),
    "link_planu": ("moduł „Twój plan” w aplikacji", "https://app.danaco-nexus.pl/m/platnosci"),
    "link_ustawien": ("moduł „Ustawienia” w aplikacji (hasło, sesje)", "https://app.danaco-nexus.pl/m/ustawienia"),
    "link_regulaminu": ("regulamin", "https://danaco-nexus.pl/terms"),
    "link_prywatnosci": ("polityka prywatności", "https://danaco-nexus.pl/privacy"),
    "email_pomocy": ("adres pomocy — adres z DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO", "support@danaco-nexus.pl"),
    "firma_nazwa": ("firma usługodawcy (DANACO_NEXUS_1_PORTAL_COMPANY_NAME)", "Danaco Holding Group Sp. z o.o."),
    "firma_adres": (
        "siedziba i adres (art. 206 KSH, DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS); pusty = bez adresu",
        "ul. Gen. J. Hallera 81, 43-400 Cieszyn",
    ),
    "firma_rejestr": (
        "sąd rejestrowy, KRS, NIP, kapitał zakładowy (art. 206 KSH, DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY); pusty = bez wiersza",
        "KRS 0000882447, NIP 5482734802, REGON 388115432",
    ),
    "regulamin_wersja": ("wersja regulaminu platformy w Nexus Home", "1.3"),
    "regulamin_data": ("data obowiązywania regulaminu", "28 września 2026"),
}

# Przykład krótszy niż prawdziwy token (43 znaki): skaner sekretów bierze dłuższy za klucz.
TOKEN = "Pr2yk4ad"
EMAIL = "anna.kowalska@example.com"
# Wiadomości aktywacyjne (backend/nexus/portal/cykl_zycia.py): aplikacja z wpisanym przykładowym poleceniem.
# Ten sam tekst co ``cykl_zycia.PRZYKLADOWE_POLECENIE`` — test porównuje przykład z odsyłaczem z backendu.
POLECENIE_PRZYKLADU = (
    "Napisz pismo do wspólnoty mieszkaniowej z prośbą o naprawę domofonu. "
    "Przygotuj je w Wordzie, z miejscem na moje dane i podpis."
)
LINK_PRZYKLADU = "https://app.danaco-nexus.pl/c?" + urlencode({"tekst": POLECENIE_PRZYKLADU})
OPIS_LINKU_PRZYKLADU = (
    "aplikacja z wpisanym przykładowym poleceniem (cykl_zycia.odsylacz_przykladu); pusty = bez bloku — "
    "DANACO_NEXUS_1_PORTAL_MAIL_ACTIVATION wyłączony"
)
RACHUNEK_PRO = {
    "pozycje": [{"opis": "Danaco Nexus — plan Pro", "szczegol": "rozliczenie miesięczne, 28 września – 28 października 2026", "kwota": "249,00 zł"}],
    "rabat": "",
    "rabat_opis": "",
    "kwota": "249,00 zł",
    "podatek": "",
    "podatek_stawka": "",
    "metoda_platnosci": "Visa •••• 4242",
    "data_platnosci": "28 września 2026, 14:05",
    "numer_faktury": "7F3A9C21-0003",
    "link_faktury": "https://invoice.stripe.com/i/acct_1Nexus/live_YWNjdF8xTmV4dXM",
    "link_pdf": "https://pay.stripe.com/invoice/acct_1Nexus/live_YWNjdF8xTmV4dXM/pdf",
}

ZMIENNE_RACHUNKU = {
    "pozycje": ("lista pozycji: opis, szczegol (opcjonalnie), kwota — z linii faktury Stripe", "[…]"),
    "rabat": ("kwota rabatu (pusta = brak wiersza)", ""),
    "rabat_opis": ("nazwa kodu rabatowego", ""),
    "kwota": ("suma brutto faktury", "249,00 zł"),
    "podatek": ("kwota VAT z faktury Stripe (pusta = wiersz „Kwota brutto”)", ""),
    "podatek_stawka": ("stawka VAT", "23 %"),
    "metoda_platnosci": ("karta: marka i 4 ostatnie cyfry (pusta = bez karty)", "Visa •••• 4242"),
    "data_platnosci": ("data i godzina płatności", "28 września 2026, 14:05"),
    "numer_faktury": ("numer faktury Stripe", "7F3A9C21-0003"),
    "link_faktury": ("hosted_invoice_url faktury Stripe", "https://invoice.stripe.com/i/…"),
    "link_pdf": ("invoice_pdf faktury Stripe", "https://pay.stripe.com/invoice/…/pdf"),
}


@dataclass
class Wiadomosc:
    kod: str
    kategoria: str
    nazwa: str
    zdarzenie: str
    odbiorca: str
    cel: str
    bezpieczenstwo: str
    prawne_uwagi: str
    temat: str
    preheader: str
    powod: str
    bloki: list[Blok]
    zmienne: dict[str, tuple[str, object]]
    warianty: dict[str, dict[str, object]] = field(default_factory=dict)
    dopisek: str = ""
    # Szablon nie trafia do pakietu: wiadomości kont, płatności i grup (wysyła je teraz Nexus Home)
    # oraz czekające na funkcję, której jeszcze nie ma. Treść zostaje jako materiał źródłowy.
    wdrozona: bool = True


def _p(**kw: object) -> dict[str, tuple[str, object]]:
    return kw  # type: ignore[return-value]


W: list[Wiadomosc] = []

# ============================================================================================
# Konto i bezpieczeństwo
# ============================================================================================

W.append(Wiadomosc(
    kod="potwierdzenie-adresu",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Potwierdzenie adresu po założeniu konta",
    zdarzenie="Rejestracja konta w portalu; także „Wyślij odsyłacz ponownie” na stronie konta.",
    odbiorca="Adres podany przy rejestracji.",
    cel="Potwierdzić, że adres należy do właściciela konta; przywitać w produkcie.",
    bezpieczenstwo="Odsyłacz jednorazowy, ważny 24 h (konta.POTWIERDZENIE_WAZNE), w bazie tylko skrót tokenu. Konto działa bez potwierdzenia, więc wiadomość mówi, co zrobić, gdy konto założył ktoś inny.",
    prawne_uwagi="Nie jest potwierdzeniem umowy płatnej; umowa o prowadzenie konta zawierana przy rejestracji (regulamin, rozdz. 4).",
    temat="Potwierdź adres e-mail w Danaco Nexus",
    preheader="Konto już działa. Odsyłacz potwierdzający jest ważny {{ waznosc }}.",
    powod="ten adres podano przy zakładaniu konta w Danaco Nexus",
    bloki=[
        ilustracja("witaj", szer=486, wys=215),
        nadtytul("Konto"),
        tytul("Witaj w swojej przestrzeni"),
        powitanie(),
        akapit("Konto w Danaco Nexus jest gotowe i działa od razu. Zostaje jeden krok: potwierdź, że adres **{{ email }}** należy do Ciebie. Na ten adres przychodzą wiadomości o haśle, planie i płatnościach."),
        przycisk("Potwierdź adres", "{{ link }}"),
        notka("Odsyłacz jest ważny {{ waznosc }} i działa jeden raz. Nowy wyślesz sobie na stronie konta."),
        # Pierwszy krok — tylko przy włączonych wiadomościach aktywacyjnych; bez nich wiadomość
        # jest znak w znak taka jak dotąd (``scisle``).
        jesli("link_przykladu",
              akapit("**Pierwsze zadanie na próbę.** Nie potrzebujesz własnego pliku. Nexus napisze pismo do wspólnoty mieszkaniowej i przygotuje je w Wordzie. Polecenie czeka już w aplikacji — wystarczy je wysłać.", odstep=24),
              odsylacz_dalej("Otwórz aplikację", "{{ link_przykladu }}", odstep=10),
              scisle=True),
        ramka("neutralna", "Nie zakładasz konta?", f"Zignoruj tę wiadomość. Jeśli konto na ten adres ma zniknąć, napisz na {POMOC}."),
        odsylacz_zapasowy("{{ link }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu (mianownik, ≤ 40 znaków; puste = bez imienia)", "Anna"),
        email=("adres konta", EMAIL),
        link=("adres potwierdzenia: {adres_portalu}/portal/konto?potwierdzenie={token}", f"https://danaco-nexus.pl/portal/konto?potwierdzenie={TOKEN}"),
        waznosc=("czas ważności słownie", "24 godziny"),
        link_przykladu=(OPIS_LINKU_PRZYKLADU + "; tylko przy rejestracji", ""),
    ),
))

W.append(Wiadomosc(
    kod="reset-hasla",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Ustawienie nowego hasła (odzyskiwanie)",
    zdarzenie="Prośba o odsyłacz „Odzyskaj hasło” dla istniejącego, aktywnego konta.",
    odbiorca="Adres konta — tylko gdy konto istnieje i jest aktywne (odpowiedź API tego nie zdradza).",
    cel="Dać bezpieczną drogę do nowego hasła.",
    bezpieczenstwo="Nigdy nie wysyłamy hasła. Odsyłacz jednorazowy, ważny DANACO_NEXUS_1_PORTAL_RESET_TTL_MINUTES (domyślnie 30 min, 5–240), każda prośba unieważnia poprzedni. Szczegóły prośby (czas, urządzenie, IP) pomagają rozpoznać cudzą próbę. Odsyłacz bez skracaczy i bez śledzenia kliknięć.",
    prawne_uwagi="Brak.",
    temat="Ustaw nowe hasło do Danaco Nexus",
    preheader="Odsyłacz jest ważny {{ waznosc }} i działa jeden raz. Nie prosisz o zmianę? Zignoruj tę wiadomość.",
    powod="ktoś poprosił o nowe hasło do konta w Danaco Nexus przypisanego do tego adresu",
    bloki=[
        nadtytul("Bezpieczeństwo konta"),
        tytul("Ustaw nowe hasło"),
        powitanie(),
        akapit("Wpłynęła prośba o nowe hasło do konta **{{ email }}**. Kliknij przycisk i wpisz nowe hasło — co najmniej 12 znaków."),
        przycisk("Ustaw nowe hasło", "{{ link }}"),
        notka("Odsyłacz jest ważny {{ waznosc }} i działa jeden raz. Każda kolejna prośba unieważnia wcześniejszy odsyłacz."),
        szczegoly("Skąd przyszła prośba", [("Kiedy", "{{ czas }}"), ("Urządzenie", "{{ urzadzenie }}"), ("Adres IP", "{{ adres_ip }}")]),
        ramka("neutralna", "Nie prosisz o nowe hasło?", "Zignoruj tę wiadomość — obecne hasło działa dalej, a odsyłacz wygaśnie sam. Nexus nigdy nie prosi o podanie hasła w wiadomości e-mail."),
        odsylacz_zapasowy("{{ link }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        link=("{adres_portalu}/portal/konto?token={token}", f"https://danaco-nexus.pl/portal/konto?token={TOKEN}"),
        waznosc=("ważność odsyłacza słownie (z DANACO_NEXUS_1_PORTAL_RESET_TTL_MINUTES)", "30 minut"),
        czas=("data i godzina prośby (czas polski)", "28 września 2026, 14:05"),
        urzadzenie=("przeglądarka i system z nagłówka User-Agent", "Chrome na Windows"),
        adres_ip=("adres IP prośby (konta.adres_klienta)", "203.0.113.42"),
    ),
))

W.append(Wiadomosc(
    kod="haslo-zmienione",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Powiadomienie o zmianie hasła",
    zdarzenie="Zmiana hasła w portalu, ustawienie hasła odsyłaczem, zmiana hasła w aplikacji (Ustawienia → Konto).",
    odbiorca="Adres konta.",
    cel="Pozwolić zauważyć zmianę, której właściciel nie zlecił, i szybko odzyskać konto.",
    bezpieczenstwo="Bez hasła i bez odsyłacza z tokenem. Wariant sesji: bez wylogowania urządzenia działają dalej (zmienna wylogowano); z wylogowaniem w portalu kończą się wszystkie sesje, w aplikacji — wszystkie poza bieżącą (zmienna zachowana_sesja). Droga ratunkowa prowadzi przez „Odzyskaj hasło”, bo przejęte konto może mieć już inne hasło.",
    prawne_uwagi="Brak.",
    temat="Hasło do Twojego konta zostało zmienione",
    preheader="Zmiana: {{ czas }}. Jeśli to nie Ty, zabezpiecz konto od razu.",
    powod="zmieniono hasło do konta w Danaco Nexus przypisanego do tego adresu",
    bloki=[
        nadtytul("Bezpieczeństwo konta"),
        tytul("Hasło zostało zmienione"),
        powitanie(),
        akapit("Hasło do konta **{{ email }}** zmieniono {{ czas }}. {% if wylogowano %}{% if zachowana_sesja %}Okno aplikacji, w którym to zrobiono, zostaje zalogowane, a pozostałe urządzenia zostały wylogowane.{% else %}Wszystkie urządzenia zostały wylogowane — zaloguj się na nich nowym hasłem.{% endif %}{% else %}Zalogowane urządzenia działają dalej. Jeśli chcesz je wylogować, zmień hasło jeszcze raz i zaznacz „Wyloguj mnie ze wszystkich urządzeń”.{% endif %}"),
        szczegoly("Szczegóły zmiany", [("Kiedy", "{{ czas }}"), ("Urządzenie", "{{ urzadzenie }}"), ("Adres IP", "{{ adres_ip }}")]),
        akapit("Jeśli to Ty — nic więcej nie musisz robić."),
        ramka("uwaga", "Ktoś może znać Twoje dane logowania",
              f"Ustaw nowe hasło od razu: na stronie konta wybierz „Odzyskaj hasło” i wpisz ten adres. Potem napisz na {POMOC} — pomoc Danaco Nexus sprawdzi zdarzenia na koncie.",
              etykieta="To nie Ty?", dzialanie=("Odzyskaj hasło", "{{ link_konta }}")),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        czas=("data i godzina zmiany", "28 września 2026, 14:05"),
        urzadzenie=("przeglądarka i system", "Safari na iPhonie"),
        adres_ip=("adres IP", "203.0.113.42"),
        zachowana_sesja=("prawda przy zmianie w aplikacji (api/modules/account.py: przy wylogowaniu zostaje sesja okna, w którym zmieniono hasło); fałsz w portalu i po odzyskaniu hasła", False),
        wylogowano=("prawda, gdy klient zaznaczył „Wyloguj mnie ze wszystkich urządzeń” albo odzyskał hasło (kończą się sesje konta); fałsz — zalogowane urządzenia działają dalej", True),
    ),
))

W.append(Wiadomosc(
    kod="nowe-logowanie",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Logowanie z nowego urządzenia",
    zdarzenie="Udane logowanie konta klienta z przeglądarki i sieci, których konto nie używało w ostatnich 90 dniach (nie przy pierwszym logowaniu po rejestracji).",
    odbiorca="Adres konta.",
    cel="Wcześnie ostrzec o przejęciu konta.",
    bezpieczenstwo="Wiadomość nie zawiera odsyłaczy logowania ani „to nie ja” zmieniających stan jednym kliknięciem. Lokalizacji nie podajemy (serwer nie ma bazy GeoIP) — tylko IP. Próg „nowe urządzenie” trzeba dobrać tak, by nie zasypywać użytkownika (rodzina przeglądarki + system + sieć /24).",
    prawne_uwagi="Przetwarzanie IP i User-Agent w prawnie uzasadnionym interesie ochrony usługi — polityka prywatności już to obejmuje (rozdz. 4).",
    temat="Nowe logowanie do Twojego konta",
    preheader="{{ urzadzenie }}, {{ czas }}. Jeśli to Ty, nic nie musisz robić.",
    powod="na koncie w Danaco Nexus przypisanym do tego adresu pojawiło się logowanie z nowego urządzenia",
    bloki=[
        nadtytul("Bezpieczeństwo konta"),
        tytul("Nowe logowanie do konta"),
        powitanie(),
        akapit("Na koncie **{{ email }}** pojawiło się logowanie z urządzenia, którego Nexus wcześniej nie widział."),
        szczegoly("", [("Urządzenie", "{{ urzadzenie }}"), ("Kiedy", "{{ czas }}"), ("Adres IP", "{{ adres_ip }}")]),
        akapit("Jeśli to Ty — nic nie musisz robić."),
        ramka("uwaga", "Zmień hasło i wyloguj pozostałe urządzenia",
              "W aplikacji otwórz Ustawienia → Konto, zaznacz „Wyloguj mnie ze wszystkich urządzeń” i zmień hasło: to kończy sesje na pozostałych urządzeniach i unieważnia ich klucze. Listę zalogowanych przeglądarek pokazuje Ustawienia → Bezpieczeństwo i dane. Nie możesz się zalogować? Użyj „Odzyskaj hasło” na [stronie konta]({{ link_konta }}).",
              etykieta="To nie Ty?", dzialanie=("Zabezpiecz konto", "{{ link_ustawien }}")),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        urzadzenie=("przeglądarka i system z User-Agent", "Firefox na Linuksie"),
        czas=("data i godzina logowania", "28 września 2026, 22:47"),
        adres_ip=("adres IP", "198.51.100.23"),
    ),
))

W.append(Wiadomosc(
    kod="kod-jednorazowy",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Kod weryfikacyjny (jednorazowy)",
    zdarzenie="Weryfikacja kodem: dokończenie logowania z nowego urządzenia, potwierdzenie usunięcia konta albo zmiany adresu — jeśli właściciel zdecyduje o drugim kroku uwierzytelnienia.",
    odbiorca="Adres konta.",
    cel="Potwierdzić, że operację wykonuje właściciel skrzynki.",
    bezpieczenstwo="Kodu nie ma w temacie ani w preheaderze (ekran blokady, powiadomienia). Kod jednorazowy, ważny 10 min, limit 5 prób, nowy kod unieważnia poprzedni. Ostrzeżenie przed przekazaniem kodu.",
    prawne_uwagi="Brak.",
    temat="Kod weryfikacyjny do Danaco Nexus",
    preheader="Kod jest ważny {{ waznosc }}. Nie przekazuj go nikomu.",
    powod="poproszono o kod weryfikacyjny do konta w Danaco Nexus przypisanego do tego adresu",
    bloki=[
        nadtytul("Bezpieczeństwo konta"),
        tytul("Kod weryfikacyjny"),
        akapit("Wpisz ten kod w oknie Nexusa, aby {{ cel }}."),
        kod_jednorazowy(),
        notka("Kod jest ważny {{ waznosc }} i działa jeden raz."),
        szczegoly("", [("Urządzenie", "{{ urzadzenie }}"), ("Kiedy", "{{ czas }}"), ("Adres IP", "{{ adres_ip }}")]),
        ramka("uwaga", "Nie przekazuj kodu nikomu",
              "Pracownicy Danaco nigdy nie proszą o ten kod — ani telefonicznie, ani w wiadomości. Nie próbujesz się zalogować? Ktoś może znać Twoje hasło: zmień je.",
              etykieta="Bezpieczeństwo", dzialanie=("Zmień hasło", "{{ link_konta }}")),
    ],
    zmienne=_p(
        email=("adres konta", EMAIL),
        kod=("kod 6 cyfr", "482913"),
        cel=("po co kod (bezokolicznik)", "dokończyć logowanie na nowym urządzeniu"),
        waznosc=("ważność słownie", "10 minut"),
        urzadzenie=("przeglądarka i system", "Chrome na Androidzie"),
        czas=("data i godzina prośby", "28 września 2026, 14:05"),
        adres_ip=("adres IP", "203.0.113.42"),
    ),
))

W.append(Wiadomosc(
    kod="zmiana-adresu-potwierdz",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Potwierdzenie nowego adresu e-mail",
    zdarzenie="Prośba o zmianę adresu konta (funkcji dziś nie ma: profil zmienia tylko nazwę i firmę).",
    odbiorca="NOWY adres.",
    cel="Zmienić adres dopiero po potwierdzeniu, że nowy adres należy do właściciela.",
    bezpieczenstwo="Adres zmienia się dopiero po kliknięciu; do tego czasu działa stary. Stary adres dostaje osobne powiadomienie (zmiana-adresu-powiadomienie). Zmiana adresu powinna wymagać hasła.",
    prawne_uwagi="Brak.",
    temat="Potwierdź nowy adres e-mail",
    preheader="Po potwierdzeniu wiadomości o koncie będą przychodzić tutaj. Odsyłacz jest ważny {{ waznosc }}.",
    powod="ten adres podano jako nowy adres konta w Danaco Nexus",
    bloki=[
        nadtytul("Konto"),
        tytul("Potwierdź nowy adres e-mail"),
        powitanie(),
        akapit("Konto w Danaco Nexus ma używać adresu **{{ email }}**. Zmiana zadziała, gdy potwierdzisz, że ten adres należy do Ciebie."),
        przycisk("Potwierdź adres", "{{ link }}"),
        notka("Odsyłacz jest ważny {{ waznosc }} i działa jeden raz. Do potwierdzenia logowanie i wiadomości o koncie działają na dotychczasowym adresie."),
        ramka("neutralna", "Nie zmieniasz adresu?", "Zignoruj tę wiadomość — adres konta zostanie bez zmian."),
        odsylacz_zapasowy("{{ link }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("NOWY adres (odbiorca)", "anna@nowa-poczta.example"),
        link=("adres potwierdzenia z tokenem", f"https://danaco-nexus.pl/portal/konto?nowy-adres={TOKEN}"),
        waznosc=("ważność słownie", "24 godziny"),
    ),
))

W.append(Wiadomosc(
    kod="zmiana-adresu-powiadomienie",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Powiadomienie o zmianie adresu (na stary adres)",
    zdarzenie="Potwierdzenie nowego adresu konta.",
    odbiorca="DOTYCHCZASOWY adres.",
    cel="Dać właścicielowi szansę zareagowania, gdy adres zmienił ktoś inny.",
    bezpieczenstwo="Nowy adres pokazany w postaci częściowo ukrytej. Odpowiedź trafia do pomocy (Reply-To), więc „odpisz” działa. Zalecane: przez 30 dni pomoc może przywrócić stary adres.",
    prawne_uwagi="Brak.",
    temat="Adres e-mail konta został zmieniony",
    preheader="Nowy adres: {{ nowy_email_maska }}. Jeśli to nie Ty, napisz do pomocy od razu.",
    powod="ten adres był dotąd adresem konta w Danaco Nexus",
    bloki=[
        nadtytul("Bezpieczeństwo konta"),
        tytul("Adres e-mail konta został zmieniony"),
        powitanie(),
        akapit("Od {{ czas }} konto w Danaco Nexus używa adresu **{{ nowy_email_maska }}**. Na ten adres nie będą już przychodzić wiadomości o koncie, a logowanie działa z nowym adresem."),
        szczegoly("Szczegóły zmiany", [("Nowy adres", "{{ nowy_email_maska }}"), ("Kiedy", "{{ czas }}"), ("Urządzenie", "{{ urzadzenie }}"), ("Adres IP", "{{ adres_ip }}")]),
        ramka("uwaga", "Napisz do pomocy od razu",
              f"Odpisz na tę wiadomość albo napisz na {POMOC} z tego adresu. Pomoc Danaco Nexus sprawdzi zmianę i pomoże odzyskać konto.",
              etykieta="To nie Ty?"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("DOTYCHCZASOWY adres (odbiorca)", EMAIL),
        nowy_email_maska=("nowy adres częściowo ukryty", "a•••@nowa-poczta.example"),
        czas=("data i godzina zmiany", "28 września 2026, 14:05"),
        urzadzenie=("przeglądarka i system", "Chrome na Windows"),
        adres_ip=("adres IP", "203.0.113.42"),
    ),
))

W.append(Wiadomosc(
    kod="konto-usuniete",
    wdrozona=False,
    kategoria="Konto i bezpieczeństwo",
    nazwa="Potwierdzenie usunięcia konta",
    zdarzenie="Usunięcie konta w panelu klienta (hasło + słowo USUWAM).",
    odbiorca="Adres usuniętego konta (zapamiętany przed usunięciem).",
    cel="Potwierdzić nieodwracalną operację i powiedzieć, co zostaje.",
    bezpieczenstwo="Bez odsyłaczy do konta (konta już nie ma). Ścieżka „to nie Ty” prowadzi do pomocy.",
    prawne_uwagi="Informacja o tym, co zostaje: dokumenty rozliczeniowe (docs/architecture/nexus/portal/README.md) i kopie zapasowe do 14 dni (polityka prywatności, okresy przechowywania). Ostatnia wiadomość do tego adresu.",
    temat="Konto w Danaco Nexus zostało usunięte",
    preheader="Rozmowy, pliki i dane konta zostały usunięte. Tej operacji nie da się cofnąć.",
    powod="konto w Danaco Nexus przypisane do tego adresu zostało usunięte",
    dopisek="To wiadomość o usuniętym koncie, nie reklama.",
    bloki=[
        nadtytul("Konto"),
        tytul("Konto zostało usunięte"),
        powitanie(),
        akapit("Konto **{{ email }}** usunięto {{ czas }}. Razem z nim zniknęły rozmowy, pliki, baza wiedzy, strony, projekty i chmura. Wszystkie sesje i klucze urządzeń przestały działać."),
        akapit("**Co zostaje po usunięciu**", odstep=20),
        lista([
            "Dokumenty rozliczeniowe, czyli faktury — tak długo, jak wymagają tego przepisy.",
            "Kopie zapasowe serwera — usunięte dane znikają z nich najpóźniej po 14 dniach.",
        ], odstep_px=8),
        akapit("Adres jest wolny, więc nowe konto założysz w każdej chwili. To ostatnia wiadomość o tym koncie."),
        ramka("uwaga", "Napisz do pomocy od razu",
              f"Jeśli nie usuwasz konta, napisz na {POMOC}. Konto usunięto po podaniu hasła, więc ktoś mógł je znać.",
              etykieta="To nie Ty?"),
    ],
    zmienne=_p(
        imie=("imię z profilu (zapamiętane przed usunięciem)", "Anna"),
        email=("adres usuniętego konta", EMAIL),
        czas=("data i godzina usunięcia", "28 września 2026, 14:05"),
    ),
))

# ============================================================================================
# Pierwsze kroki (wiadomości aktywacyjne — DANACO_NEXUS_1_PORTAL_MAIL_ACTIVATION, domyślnie wyłączone)
# ============================================================================================

W.append(Wiadomosc(
    kod="pierwsze-zadanie",
    wdrozona=False,
    kategoria="Pierwsze kroki",
    nazwa="Przypomnienie o pierwszym zadaniu (24 h i 72 h po rejestracji)",
    zdarzenie="Proces roboczy co godzinę (nexus.portal.cykl_zycia, pętla tylko dla produkcji): konto zarejestrowane 24–48 h albo 72–96 h temu, z potwierdzonym adresem, bez żadnego zadania. Tylko przy DANACO_NEXUS_1_PORTAL_MAIL_ACTIVATION=1.",
    odbiorca="Adres konta klienta z potwierdzonym adresem (bez kont próbnych i nieaktywnych).",
    cel="Doprowadzić do pierwszego zadania: aplikacja z wpisanym przykładowym poleceniem zamiast pustego okna.",
    bezpieczenstwo="Bez tokenów i odsyłaczy logowania — odsyłacz otwiera aplikację z poleceniem w polu wiadomości (/czat?tekst=…), niezalogowany widzi logowanie i wraca pod ten adres. Najwyżej dwie wiadomości na konto (klucz kolejki pierwsze-zadanie:<konto>:24h|72h); po pierwszym zadaniu żadnej.",
    prawne_uwagi="Wiadomość o koncie, najwyżej dwie. Charakter wobec art. 398 PKE (komunikacja marketingowa) do oceny radcy przed włączeniem przełącznika.",
    temat="Twoje pierwsze zadanie w Danaco Nexus",
    preheader="Polecenie czeka już w aplikacji. Wystarczy je wysłać.",
    powod="na koncie w Danaco Nexus przypisanym do tego adresu nie ma jeszcze żadnego zadania",
    dopisek="Danaco Nexus wysyła takie przypomnienie najwyżej dwa razy i tylko do konta, które nie ma jeszcze zadania.",
    bloki=[
        nadtytul("Pierwsze kroki"),
        tytul("Zleć Nexusowi pierwsze zadanie"),
        powitanie(),
        akapit("Konto **{{ email }}** jest gotowe, ale Nexus nie dostał jeszcze żadnego zadania. Napisz jednym zdaniem, co ma powstać: pismo, notatka ze spotkania albo tekst ze skanu. Gotowy plik odbierzesz w tej samej rozmowie."),
        akapit("Nie masz pod ręką własnego pliku? Zacznij od przykładu. Nexus napisze pismo do wspólnoty mieszkaniowej i przygotuje je w Wordzie. Polecenie czeka już w aplikacji — wystarczy je wysłać."),
        przycisk("Otwórz aplikację", "{{ link_przykladu }}"),
        notka("Polecenie zmienisz przed wysłaniem, a zadanie zatrzymasz w każdej chwili."),
        jesli("ostatnie", notka("To ostatnie przypomnienie o pierwszym zadaniu.", odstep=8), scisle=True),
        odsylacz_zapasowy("{{ link_przykladu }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        link_przykladu=("aplikacja z wpisanym przykładowym poleceniem (cykl_zycia.odsylacz_przykladu)", LINK_PRZYKLADU),
        ostatnie=("prawda w przypomnieniu po 72 h — ostatnim", False),
    ),
))

# ============================================================================================
# Plan i płatności
# ============================================================================================

PRAWNE_UMOWA = (
    "Ta wiadomość potwierdza zawarcie z {{ firma_nazwa }} umowy o świadczenie usługi Danaco Nexus w planie {{ plan }} "
    "na warunkach [regulaminu]({{ link_regulaminu }}) w wersji {{ regulamin_wersja }} z {{ regulamin_data }}. "
    "W ciągu 14 dni od zawarcia umowy możesz od niej odstąpić bez podania przyczyny — oświadczenie wyślij na " + POMOC + " "
    "(regulamin, rozdz. 6)."
)

W.append(Wiadomosc(
    kod="okres-probny-start",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Start planu z okresem próbnym (Osobisty)",
    zdarzenie="Faktura 0 zł otwierająca okres próbny (invoice.paid, billing_reason = subscription_create) — ta sama chwila, w której serwer daje zakres próbny.",
    odbiorca="Adres konta, które kupiło plan (PortalUser.email dla klucza subskrypcji).",
    cel="Potwierdzić start, datę i kwotę pierwszej opłaty oraz sposób rezygnacji; potwierdzić umowę na trwałym nośniku.",
    bezpieczenstwo="Karta pokazana tylko jako marka i 4 cyfry.",
    prawne_uwagi="Potwierdzenie zawarcia umowy na trwałym nośniku (art. 21 ustawy o prawach konsumenta): cena brutto, okres i automatyczne odnawianie, rezygnacja, prawo odstąpienia 14 dni, regulamin z wersją. Brak wzoru formularza odstąpienia w portalu — do decyzji.",
    temat="Plan {{ plan }}: okres próbny do {{ data_konca_krotka }}",
    preheader="Pierwsza opłata {{ data_konca }}: {{ kwota }}. Rezygnacja przed tym dniem nic nie kosztuje.",
    powod="uruchomiono plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Plan {{ plan }} działa — {{ dni_probne }}" + NBSP + "dni" + NBSP + "bez" + NBSP + "opłaty"),
        powitanie(),
        akapit("Okres próbny trwa do **{{ data_konca }}**. Do tego dnia karta{% if metoda_platnosci %} {{ metoda_platnosci }}{% endif %} nie zostanie obciążona."),
        szczegoly("Twój plan", [
            ("Plan", "{{ plan }}, okres próbny"),
            ("Okres próbny", "do {{ data_konca }}"),
            ("Pierwsza opłata", "{{ kwota }} brutto, {{ data_konca }}"),
            ("Dalej", "{{ kwota }} {{ okres_opis }}, odnawiane automatycznie"),
            ("Karta", "{{ metoda_platnosci }}"),
        ], warunki={4: "metoda_platnosci"}),
        akapit("W okresie próbnym obowiązuje zakres okresu próbnego: {{ zakres_probny }}. Pełny zakres planu włącza się z pierwszą opłatą."),
        przycisk("Otwórz Nexusa", "{{ link_aplikacji }}"),
        ramka("info", "Zrezygnujesz w każdej chwili",
              "Zrobisz to w module Twój plan → Zarządzaj planem. Rezygnacja przed {{ data_konca }} nic nie kosztuje.",
              etykieta="Rezygnacja", dzialanie=("Zarządzaj planem", "{{ link_planu }}")),
        linia(),
        prawne("Informacje o umowie", PRAWNE_UMOWA),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu z katalogu (plans.py)", "Osobisty"),
        dni_probne=("okres_probny_dni", 7),
        data_konca=("koniec okresu próbnego = data pierwszej opłaty (trial_end)", "5 października 2026"),
        data_konca_krotka=("to samo bez roku", "5 października"),
        kwota=("kwota planu brutto (DANACO_NEXUS_1_PAYMENTS_AMOUNTS)", "89,00 zł"),
        okres_opis=("„co miesiąc” albo „co rok”", "co miesiąc"),
        metoda_platnosci=("karta (pusta = bez karty)", "Visa •••• 4242"),
        zakres_probny=("opis zakresu próbnego z limity_planu(status=probna)", "100 MB przestrzeni zamiast 1 GB i mniejszy zakres pracy"),
    ),
))

W.append(Wiadomosc(
    kod="okres-probny-konczy-sie",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Przypomnienie o końcu okresu próbnego",
    zdarzenie="Stripe customer.subscription.trial_will_end (3 dni przed końcem okresu próbnego).",
    odbiorca="Adres konta z subskrypcją w okresie próbnym.",
    cel="Uprzedzić o pierwszym obciążeniu karty i dać czas na rezygnację.",
    bezpieczenstwo="Brak odsyłaczy do płatności — tylko do modułu Twój plan (po zalogowaniu).",
    prawne_uwagi="Dobra praktyka konsumencka przy subskrypcji z okresem próbnym i automatycznym przejściem w płatną (przejrzystość ceny i terminu).",
    temat="Okres próbny kończy się {{ data_konca_krotka }}",
    preheader="Tego dnia karta{% if metoda_platnosci %} {{ metoda_platnosci }}{% endif %} zostanie obciążona kwotą {{ kwota }}. Możesz zrezygnować wcześniej.",
    powod="na koncie w Danaco Nexus przypisanym do tego adresu kończy się okres próbny planu {{ plan }}",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Okres próbny kończy się {{ data_konca_krotka }}"),
        powitanie(),
        akapit("Od {{ data_konca }} plan {{ plan }} przejdzie w płatny: **{{ kwota }}** {{ okres_opis }}, pobierane z karty{% if metoda_platnosci %} {{ metoda_platnosci }}{% endif %}. Nic nie musisz robić — pełny zakres planu włączy się sam."),
        # Bilans okresu próbnego — tylko przy włączonych wiadomościach aktywacyjnych; bez nich
        # obie zmienne są puste i wiadomość jest znak w znak taka jak dotąd (``scisle``).
        jesli("zadania_opis", akapit("W okresie próbnym Nexus wykonał dla Ciebie {{ zadania_opis }}."), scisle=True),
        jesli("link_przykladu",
              akapit("Nexus nie dostał jeszcze od Ciebie żadnego zadania. Sprawdź go przed pierwszą opłatą — przykładowe polecenie czeka już w aplikacji."),
              odsylacz_dalej("Otwórz aplikację", "{{ link_przykladu }}", odstep=10),
              scisle=True),
        szczegoly("", [
            ("Plan", "{{ plan }}"),
            ("Pierwsza opłata", "{{ kwota }} brutto, {{ data_konca }}"),
            ("Dalej", "{{ kwota }} {{ okres_opis }}"),
            ("Karta", "{{ metoda_platnosci }}"),
        ], warunki={3: "metoda_platnosci"}),
        przycisk("Zarządzaj planem", "{{ link_planu }}"),
        ramka("info", "Nie chcesz kontynuować?",
              "Zrezygnuj przed {{ data_konca }} w module Twój plan — nie zapłacisz nic. Konto zostanie razem z rozmowami i plikami, a po {{ data_konca }} Nexus przejdzie na zakres konta bez planu. Kartę zmienisz w tym samym miejscu."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Osobisty"),
        data_konca=("trial_end", "5 października 2026"),
        data_konca_krotka=("trial_end bez roku", "5 października"),
        kwota=("kwota planu brutto", "89,00 zł"),
        okres_opis=("„co miesiąc” / „co rok”", "co miesiąc"),
        metoda_platnosci=("karta (pusta = bez karty)", "Visa •••• 4242"),
        zadania_opis=("zakończone zadania w okresie próbnym z odmianą (cykl_zycia.bilans_proby); pusty = bez "
                      "zdania — przełącznik wyłączony albo 0 zadań", "3 zadania"),
        link_przykladu=(OPIS_LINKU_PRZYKLADU + " albo w próbie były zadania", ""),
    ),
))

W.append(Wiadomosc(
    kod="plan-aktywny",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Zakup planu — plan aktywny (z rachunkiem)",
    zdarzenie="Pierwsza opłacona faktura subskrypcji (invoice.paid, billing_reason = subscription_create, kwota > 0): zakup Pro, Grupa albo planu bez okresu próbnego.",
    odbiorca="Adres konta, które kupiło plan.",
    cel="Potwierdzić zakup, pokazać rachunek i warunki odnawiania; potwierdzenie umowy na trwałym nośniku.",
    bezpieczenstwo="Faktura i PDF przez adresy Stripe (hosted_invoice_url, invoice_pdf) — bez danych karty poza marką i 4 cyframi.",
    prawne_uwagi="Art. 21 ustawy o prawach konsumenta (potwierdzenie umowy): cena brutto, okres, odnawianie, rezygnacja, odstąpienie (regulamin, rozdz. 6). Zdanie o zapłacie za część wykonaną wraca dopiero z brzmieniem prawnika i żądaniem rozpoczęcia świadczenia zbieranym przed kasą (zadanie lejka) — dziś kasa go nie zbiera.",
    temat="Plan {{ plan }} jest aktywny",
    preheader="Płatność {{ kwota }} przyjęta. Kolejne odnowienie: {{ data_odnowienia }}.",
    powod="kupiono plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Plan {{ plan }} jest aktywny"),
        powitanie(),
        akapit("Płatność przyjęta — pełny zakres planu działa od teraz. Najważniejsze w planie {{ plan }}:"),
        lista_petla("zakres_planu"),
        przycisk("Otwórz Nexusa", "{{ link_aplikacji }}"),
        rachunek(),
        szczegoly("Subskrypcja", [
            ("Okres rozliczeniowy", "{{ okres_nazwa }}"),
            ("Miejsca w grupie", "{{ miejsca_opis }}"),
            ("Odnowienie", "automatycznie, {{ data_odnowienia }}"),
            ("Kolejna opłata", "{{ kwota_odnowienia }} brutto"),
            ("Rezygnacja", "w każdej chwili w module Twój plan; plan działa do końca opłaconego okresu"),
        ], warunki={1: "miejsca_opis"}),
        odsylacz_dalej("Zarządzaj planem", "{{ link_planu }}", odstep=18),
        linia(),
        prawne("Informacje o umowie", PRAWNE_UMOWA),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        zakres_planu=("3 punkty z PlanKatalogu.zawartosc bez pozycji „Wszystko z planu …” i „— w przygotowaniu”", [
            "Wersje plików — powrót do wczorajszej wersji dokumentu",
            "Synchronizacja z komputerem i telefonem",
            "Osiem zadań naraz zamiast czterech",
        ]),
        okres_nazwa=("„miesięczny” / „roczny”", "miesięczny"),
        miejsca_opis=("tylko plan Grupa: liczba miejsc z quantity (np. „5 miejsc”)", ""),
        data_odnowienia=("current_period_end", "28 października 2026"),
        kwota_odnowienia=("kwota kolejnej opłaty brutto", "249,00 zł"),
        **ZMIENNE_RACHUNKU,
    ),
    warianty={"przyklad": RACHUNEK_PRO},
))

W.append(Wiadomosc(
    kod="platnosc-przyjeta",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Płatność przyjęta — odnowienie planu",
    zdarzenie="Opłacona faktura cykliczna (invoice.paid, billing_reason = subscription_cycle, kwota > 0). Wariant po_okresie_probnym, gdy poprzedni stan subskrypcji to okres próbny.",
    odbiorca="Adres konta opłacającego plan (w grupie: założyciel).",
    cel="Rachunek za okres i potwierdzenie ciągłości planu.",
    bezpieczenstwo="Jak w plan-aktywny.",
    prawne_uwagi="Rachunek z odsyłaczem do faktury Stripe. Uwaga KSeF dla nabywców z NIP — do sprawdzenia z księgowością.",
    temat="{% if po_okresie_probnym %}Plan {{ plan }} opłacony — okres próbny zakończony{% else %}Płatność przyjęta — plan {{ plan }} odnowiony{% endif %}",
    preheader="Plan {{ plan }} działa bez przerwy do {{ data_odnowienia }}. Faktura {{ numer_faktury }} — w środku wiadomości.",
    powod="opłacono plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Płatność przyjęta"),
        powitanie(),
        jesli("po_okresie_probnym",
              akapit("Okres próbny zakończył się {{ data_platnosci }}. Plan {{ plan }} działa teraz w pełnym zakresie, a pierwsza opłata jest rozliczona."),
              inaczej=[akapit("Plan {{ plan }} odnowiony na kolejny okres i działa bez przerwy. Zakres pracy na nowy okres jest już dostępny.")]),
        rachunek(),
        szczegoly("", [
            ("Opłacony okres", "{{ okres_od }} – {{ okres_do }}"),
            ("Kolejne odnowienie", "{{ data_odnowienia }}, {{ kwota_odnowienia }} brutto"),
        ]),
        odsylacz_dalej("Zarządzaj planem", "{{ link_planu }}", odstep=18),
        notka("Rezygnacja działa od końca opłaconego okresu — do tego dnia plan pracuje bez zmian."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        po_okresie_probnym=("prawda dla pierwszej opłaty po okresie próbnym", False),
        okres_od=("początek opłaconego okresu", "28 września 2026"),
        okres_do=("koniec opłaconego okresu", "28 października 2026"),
        data_odnowienia=("kolejne odnowienie", "28 października 2026"),
        kwota_odnowienia=("kwota kolejnej opłaty", "249,00 zł"),
        **ZMIENNE_RACHUNKU,
    ),
    warianty={"przyklad": RACHUNEK_PRO},
))

W.append(Wiadomosc(
    kod="odnowienie-wkrotce",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Zapowiedź odnowienia planu rocznego",
    zdarzenie="Stripe invoice.upcoming dla subskrypcji rocznych (liczba dni ustawiana w panelu Stripe: Billing → Subscriptions → Upcoming renewal events; zalecane 7).",
    odbiorca="Adres konta opłacającego plan roczny.",
    cel="Uprzedzić o dużym obciążeniu karty raz w roku.",
    bezpieczenstwo="Brak odsyłaczy płatności — tylko moduł Twój plan.",
    prawne_uwagi="Dobra praktyka przy automatycznym odnawianiu umów rocznych.",
    temat="Plan {{ plan }} odnowi się {{ data_krotka }}",
    preheader="Roczne odnowienie: {{ kwota }}{% if metoda_platnosci %} z karty {{ metoda_platnosci }}{% endif %}. Zmiany wprowadzisz do tego dnia.",
    powod="zbliża się odnowienie rocznego planu {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Roczny plan {{ plan }} odnowi się {{ data_krotka }}"),
        powitanie(),
        akapit("Kolejny rok planu {{ plan }} zaczyna się {{ data_odnowienia }}. Tego dnia karta{% if metoda_platnosci %} {{ metoda_platnosci }}{% endif %} zostanie obciążona kwotą **{{ kwota }}** brutto. Nic nie musisz robić."),
        szczegoly("", [
            ("Plan", "{{ plan }}, rozliczenie roczne"),
            ("Kwota", "{{ kwota }} brutto"),
            ("Data odnowienia", "{{ data_odnowienia }}"),
            ("Karta", "{{ metoda_platnosci }}"),
        ], warunki={3: "metoda_platnosci"}),
        przycisk("Zarządzaj planem", "{{ link_planu }}"),
        ramka("info", "Chcesz coś zmienić?",
              "Plan, kartę albo rezygnację zmienisz w module Twój plan do {{ data_odnowienia }}. Po rezygnacji plan działa do końca opłaconego okresu."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        data_krotka=("data odnowienia bez roku", "5 października"),
        data_odnowienia=("data odnowienia", "5 października 2026"),
        kwota=("kwota roczna brutto", "2" + NBSP + "490,00 zł"),
        metoda_platnosci=("karta (pusta = bez karty)", "Visa •••• 4242"),
    ),
))

W.append(Wiadomosc(
    kod="plan-zmieniony",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Zmiana planu albo liczby miejsc",
    zdarzenie="customer.subscription.updated ze zmianą ceny albo ilości (previous_attributes.items); rozliczenie zmiany z invoice.paid (billing_reason = subscription_update).",
    odbiorca="Adres konta opłacającego plan.",
    cel="Potwierdzić nowy plan, jego cenę i rozliczenie zmiany.",
    bezpieczenstwo="Zmianę robi się tylko w portalu Stripe po zalogowaniu — wiadomość mówi, co zrobić, jeśli to nie Ty.",
    prawne_uwagi="Zmiana warunków umowy na żądanie klienta; nowa cena i data odnowienia na trwałym nośniku.",
    temat="Plan zmieniony na {{ plan }}",
    preheader="Nowy zakres działa od razu. Kolejne odnowienie: {{ data_odnowienia }}, {{ kwota_odnowienia }}.",
    powod="zmieniono plan na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Plan zmieniony na {{ plan }}"),
        powitanie(),
        akapit("Od {{ czas }} konto pracuje w planie **{{ plan }}**{% if poprzedni_plan %} (wcześniej: {{ poprzedni_plan }}){% endif %}. Nowy zakres działa od razu."),
        szczegoly("Zmiana", [
            ("Poprzednio", "{{ poprzedni_opis }}"),
            ("Teraz", "{{ obecny_opis }}"),
            ("Rozliczenie zmiany", "{{ rozliczenie_zmiany }}"),
            ("Kolejne odnowienie", "{{ data_odnowienia }}, {{ kwota_odnowienia }} brutto"),
        ], warunki={2: "rozliczenie_zmiany"}),
        jesli("link_faktury", odsylacz_dalej("Faktura za zmianę", "{{ link_faktury }}", odstep=18)),
        odsylacz_dalej("Zarządzaj planem", "{{ link_planu }}", odstep=10),
        notka(f"Zmianę wprowadzono w portalu rozliczeniowym po zalogowaniu na konto. Jeśli to nie Ty, napisz na {POMOC}.", odstep=24),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa nowego planu", "Pro"),
        poprzedni_plan=("nazwa poprzedniego planu (pusta przy zmianie liczby miejsc)", "Osobisty"),
        czas=("chwila zmiany", "28 września 2026, 14:05"),
        poprzedni_opis=("plan, cena, okres", "Osobisty, 89,00 zł miesięcznie"),
        obecny_opis=("plan, cena, okres", "Pro, 249,00 zł miesięcznie"),
        rozliczenie_zmiany=("dopłata albo zwrot z faktury zmiany (pusta = brak wiersza)", "dopłata 160,00 zł za okres do 28 października"),
        data_odnowienia=("kolejne odnowienie", "28 października 2026"),
        kwota_odnowienia=("kwota kolejnej opłaty", "249,00 zł"),
        link_faktury=("hosted_invoice_url faktury zmiany (pusty = bez odsyłacza)", "https://invoice.stripe.com/i/acct_1Nexus/live_c3ViX3VwZGF0ZQ"),
    ),
))

W.append(Wiadomosc(
    kod="rezygnacja-przyjeta",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Rezygnacja z planu przyjęta",
    zdarzenie="customer.subscription.updated: cancel_at_period_end z false na true albo ustawione cancel_at.",
    odbiorca="Adres konta opłacającego plan.",
    cel="Potwierdzić rezygnację, datę końca i skutki; dać drogę powrotu.",
    bezpieczenstwo="Brak.",
    prawne_uwagi="Potwierdzenie wypowiedzenia na trwałym nośniku; skutki zgodne z regulaminem, rozdz. 5 pkt 8.",
    temat="Rezygnacja z planu {{ plan }} przyjęta",
    preheader="Plan działa do {{ data_konca }} i nie odnowi się. Do tego dnia możesz go wznowić.",
    powod="złożono rezygnację z planu {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Rezygnacja przyjęta"),
        powitanie(),
        akapit("Plan {{ plan }} działa do **{{ data_konca }}** i nie odnowi się. Karta nie zostanie już obciążona."),
        lista([
            "Do {{ data_konca }} wszystko działa bez zmian.",
            "Potem konto zostaje, a rozmowy i pliki — na miejscu. Nexus przejdzie na zakres konta bez planu: {{ zakres_bez_planu }}.",
        ]),
        jesli("grupa", akapit("Członkowie grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} stracą tego dnia wspólny zakres pracy.")),
        przycisk("Wznów plan", "{{ link_planu }}"),
        notka("Plan wznowisz do {{ data_konca }} jednym kliknięciem, bez nowej płatności teraz."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        data_konca=("okres_do / cancel_at", "28 października 2026"),
        zakres_bez_planu=("opis z limity_planu bez uprawnień", "100 MB przestrzeni, cztery zadania naraz, bez synchronizacji i wersji plików"),
        grupa=("prawda, gdy plan opłaca grupę (konto jest założycielem)", False),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", ""),
    ),
))

W.append(Wiadomosc(
    kod="plan-wznowiony",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Plan wznowiony po rezygnacji",
    zdarzenie="customer.subscription.updated: cancel_at_period_end z true na false.",
    odbiorca="Adres konta opłacającego plan.",
    cel="Potwierdzić, że plan znów będzie się odnawiał, i kiedy nastąpi opłata.",
    bezpieczenstwo="Brak.",
    prawne_uwagi="Potwierdzenie przywrócenia automatycznego odnawiania.",
    temat="Plan {{ plan }} wznowiony",
    preheader="Rezygnacja cofnięta. Plan odnowi się {{ data_odnowienia }}: {{ kwota_odnowienia }}.",
    powod="wznowiono plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Plan {{ plan }} wznowiony"),
        powitanie(),
        akapit("Rezygnacja została cofnięta. Plan {{ plan }} działa dalej i odnowi się **{{ data_odnowienia }}** — {{ kwota_odnowienia }}{% if metoda_platnosci %} z karty {{ metoda_platnosci }}{% endif %}."),
        szczegoly("", [
            ("Plan", "{{ plan }}"),
            ("Kolejne odnowienie", "{{ data_odnowienia }}"),
            ("Kwota", "{{ kwota_odnowienia }} brutto"),
            ("Karta", "{{ metoda_platnosci }}"),
        ], warunki={3: "metoda_platnosci"}),
        odsylacz_dalej("Zarządzaj planem", "{{ link_planu }}", odstep=20),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        data_odnowienia=("kolejne odnowienie", "28 października 2026"),
        kwota_odnowienia=("kwota kolejnej opłaty", "249,00 zł"),
        metoda_platnosci=("karta (pusta = bez karty)", "Visa •••• 4242"),
    ),
))

W.append(Wiadomosc(
    kod="plan-zakonczony",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Koniec planu",
    zdarzenie="customer.subscription.deleted (po rezygnacji albo po nieudanych ponowieniach płatności).",
    odbiorca="Adres konta, którego plan się skończył.",
    cel="Wyjaśnić skutek końca planu i drogę powrotu.",
    bezpieczenstwo="Brak.",
    prawne_uwagi="Skutki zgodne z uprawnienia.limity_planu (konto bez opłaconego planu = zakres okresu próbnego) i regulaminem, rozdz. 5 pkt 10.",
    temat="Plan {{ plan }} się zakończył",
    preheader="Konto, rozmowy i pliki zostają. Nexus pracuje teraz w zakresie konta bez planu.",
    powod="zakończył się plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Plan {{ plan }} się zakończył"),
        powitanie(),
        jesli("powod_konca == 'platnosc'",
              akapit("Plan zakończył się {{ data_konca }}, bo płatność za kolejny okres nie przeszła mimo ponownych prób."),
              inaczej=[akapit("Plan zakończył się {{ data_konca }}, zgodnie ze złożoną rezygnacją.")]),
        akapit("Konto zostaje, a rozmowy i pliki — na miejscu. Nexus pracuje teraz w zakresie konta bez planu: {{ zakres_bez_planu }}. Pliki ponad ten limit zostają; nowe dodasz po zwolnieniu miejsca albo po wyborze planu."),
        jesli("grupa", akapit("Członkowie grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} pracują od teraz według własnych planów.")),
        przycisk("Wybierz plan", "{{ link_planu }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        data_konca=("ended_at", "28 października 2026"),
        powod_konca=("„rezygnacja” albo „platnosc”", "rezygnacja"),
        zakres_bez_planu=("opis z limity_planu bez uprawnień", "100 MB przestrzeni, cztery zadania naraz, bez synchronizacji i wersji plików"),
        grupa=("prawda, gdy plan opłaca grupę (konto jest założycielem)", False),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", ""),
    ),
))

W.append(Wiadomosc(
    kod="platnosc-nieudana",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Nieudana płatność",
    zdarzenie="invoice.payment_failed dla faktury subskrypcji.",
    odbiorca="Adres konta opłacającego plan.",
    cel="Uratować płatność, zanim plan się skończy.",
    bezpieczenstwo="Najczęstszy wzór phishingu — dlatego: przycisk prowadzi na stronę faktury Stripe (hosted_invoice_url), druga droga przez moduł Twój plan po zalogowaniu, a notka mówi, że Nexus nie prosi o dane karty w poczcie.",
    prawne_uwagi="Regulamin, rozdz. 5 pkt 10 (stan zaległy, utrata uprawnień). Liczbę i terminy ponowień ustala panel Stripe (Smart Retries).",
    temat="Płatność za plan {{ plan }} nie przeszła",
    preheader="Plan działa dalej. Zapłać fakturę albo zmień kartę, żeby go nie stracić.",
    powod="płatność za plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu nie przeszła",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Płatność nie przeszła"),
        powitanie(),
        akapit("Bank odrzucił płatność **{{ kwota }}** za plan {{ plan }}{% if metoda_platnosci %} (karta {{ metoda_platnosci }}){% endif %}. Plan działa dalej, ale płatność trzeba uregulować."),
        szczegoly("", [
            ("Kwota", "{{ kwota }} brutto"),
            ("Faktura", "{{ numer_faktury }}"),
            ("Próba płatności", "{{ czas }}"),
            ("Powód", "{{ powod_odmowy }}"),
            ("Kolejna próba", "{{ nastepna_proba }}"),
        ], warunki={3: "powod_odmowy", 4: "nastepna_proba"}),
        przycisk("Zapłać fakturę", "{{ link_faktury }}"),
        odsylacz_dalej("Zmień kartę w module Twój plan", "{{ link_planu }}", odstep=16),
        ramka("uwaga", "Co się stanie dalej",
              "Stripe ponowi płatność automatycznie{% if nastepna_proba %} {{ nastepna_proba }}{% endif %}. Jeśli kolejne próby się nie udadzą, plan się zakończy, a Nexus przejdzie na zakres konta bez planu — rozmowy i pliki zostaną na koncie."),
        notka("Dane karty podajesz wyłącznie na stronie płatności Stripe. Nexus nigdy nie prosi o nie w wiadomości e-mail."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        kwota=("kwota faktury brutto", "249,00 zł"),
        metoda_platnosci=("karta (pusta = bez karty)", "Visa •••• 4242"),
        numer_faktury=("numer faktury", "7F3A9C21-0004"),
        czas=("chwila nieudanej próby", "28 października 2026, 06:12"),
        powod_odmowy=("opis decline_code po polsku (pusty = bez wiersza)", "brak środków na karcie"),
        nastepna_proba=("next_payment_attempt (pusty = bez wiersza)", "31 października 2026"),
        link_faktury=("hosted_invoice_url", "https://invoice.stripe.com/i/acct_1Nexus/live_ZmFpbGVk"),
    ),
))

W.append(Wiadomosc(
    kod="platnosc-wymaga-potwierdzenia",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Płatność czeka na potwierdzenie w banku (3-D Secure)",
    zdarzenie="invoice.payment_action_required (uwierzytelnienie SCA przy odnowieniu albo zmianie planu).",
    odbiorca="Adres konta opłacającego plan.",
    cel="Doprowadzić do potwierdzenia płatności w banku.",
    bezpieczenstwo="Wiadomość podaje domenę strony płatności (invoice.stripe.com), żeby dało się odróżnić ją od podróbki.",
    prawne_uwagi="Silne uwierzytelnienie klienta (PSD2) — wymóg banku, nie Nexusa.",
    temat="Potwierdź płatność za plan {{ plan }}",
    preheader="Bank prosi o dodatkowe potwierdzenie płatności {{ kwota }}. To zajmie chwilę.",
    powod="płatność za plan {{ plan }} na koncie w Danaco Nexus przypisanym do tego adresu czeka na potwierdzenie",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Bank prosi o potwierdzenie płatności"),
        powitanie(),
        akapit("Płatność **{{ kwota }}** za plan {{ plan }} czeka na potwierdzenie — w aplikacji banku albo kodem SMS. Tak działa bezpieczne uwierzytelnianie płatności kartą (3-D Secure)."),
        przycisk("Potwierdź płatność", "{{ link_faktury }}"),
        notka("Przycisk prowadzi na stronę płatności Stripe pod adresem invoice.stripe.com. Dane karty podajesz tylko tam."),
        szczegoly("", [("Kwota", "{{ kwota }} brutto"), ("Faktura", "{{ numer_faktury }}"), ("Karta", "{{ metoda_platnosci }}")],
                  warunki={1: "numer_faktury", 2: "metoda_platnosci"}),
        ramka("info", "Bez potwierdzenia płatność nie zostanie pobrana",
              "Plan działa dalej, ale bez potwierdzenia Stripe nie pobierze opłaty, a po kolejnych nieudanych próbach plan się zakończy."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Pro"),
        kwota=("kwota faktury", "249,00 zł"),
        link_faktury=("hosted_invoice_url (strona z 3-D Secure)", "https://invoice.stripe.com/i/acct_1Nexus/live_M2RzX3JlcQ"),
        numer_faktury=("numer faktury", "7F3A9C21-0004"),
        metoda_platnosci=("karta (pusta = bez karty)", "Mastercard •••• 5454"),
    ),
))

W.append(Wiadomosc(
    kod="dostep-przedluzony",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Przedłużenie dostępu (zakup jednorazowy)",
    zdarzenie="checkout.session.completed w trybie payment z metadata.doladowanie = 1 (albo pakiet), payment_status = paid — ta sama chwila, w której serwer dopisuje zakres.",
    odbiorca="Adres konta, które zapłaciło (w grupie: założyciel).",
    cel="Potwierdzić płatność i to, że zadania mogą ruszać.",
    bezpieczenstwo="Wysyłka z webhooka po potwierdzeniu wpłaty, nigdy z powrotu przeglądarki (adres powrotu można podrobić).",
    prawne_uwagi="Świadome odstępstwo od polecenia „potwierdzenie nabycia kredytów”: produkt nie pokazuje użytkownikowi kredytów (payments/states.py, credits.tsx, regulamin rozdz. 1 „Zakres pracy”), więc wiadomość mówi o przedłużeniu dostępu i kwocie. Regulamin, rozdz. 5 pkt 12.",
    temat="Dostęp przedłużony — {{ kwota }}",
    preheader="Płatność przyjęta. Zadania mogą ruszać od razu.",
    powod="przedłużono dostęp na koncie w Danaco Nexus przypisanym do tego adresu",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Dostęp przedłużony"),
        powitanie(),
        akapit("Płatność **{{ kwota }}** przyjęta. Dodatkowy zakres pracy jest już na koncie{% if grupa %} i obejmuje całą grupę{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %}{% endif %} — zadania ruszają od razu."),
        przycisk("Otwórz Nexusa", "{{ link_aplikacji }}"),
        rachunek(),
        notka("Przedłużenie jest jednorazowe: nie odnawia się i nie zmienia planu. Wykorzystanie dostępu pokazuje moduł [Twój plan]({{ link_planu }})."),
        linia(),
        prawne("Informacje o płatności",
               "Płatność jednorazowa na rzecz {{ firma_nazwa }} na zasadach rozdz. 5 pkt 12 [regulaminu]({{ link_regulaminu }}) w wersji {{ regulamin_wersja }} z {{ regulamin_data }}. Zasady odstąpienia od umowy opisuje rozdz. 6 regulaminu."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        grupa=("prawda, gdy płaci założyciel grupy", False),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", ""),
        **ZMIENNE_RACHUNKU,
    ),
    warianty={"przyklad": {
        "pozycje": [{"opis": "Danaco Nexus — przedłużenie dostępu", "szczegol": "płatność jednorazowa", "kwota": "50,00 zł"}],
        "rabat": "", "rabat_opis": "", "kwota": "50,00 zł", "podatek": "", "podatek_stawka": "",
        "metoda_platnosci": "Visa •••• 4242", "data_platnosci": "28 września 2026, 14:05",
        "numer_faktury": "7F3A9C21-0005",
        "link_faktury": "https://invoice.stripe.com/i/acct_1Nexus/live_ZG9sYWRvd2FuaWU",
        "link_pdf": "https://pay.stripe.com/invoice/acct_1Nexus/live_ZG9sYWRvd2FuaWU/pdf",
    }},
))

W.append(Wiadomosc(
    kod="dostep-konczy-sie",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Dostęp w okresie dobiega końca (85 %)",
    zdarzenie="Po obciążeniu przebiegu udział zużycia przekracza 85 % (PROG_OSTRZEZENIA) — raz na okres rozliczeniowy.",
    odbiorca="Konto rozliczeniowe (osoba prywatna albo założyciel grupy — platnosci/grupy.konto_rozliczeniowe).",
    cel="Uprzedzić, zanim zadania staną.",
    bezpieczenstwo="Bez liczb jednostek (tylko udział), bez nacisku sprzedażowego; jedna wiadomość na okres.",
    prawne_uwagi="Wiadomość usługowa (stan usługi), nie handlowa — bez zgody marketingowej; nie może zawierać ofert spoza zakresu. Do decyzji: czy włączać domyślnie.",
    temat="Dostęp w tym okresie dobiega końca",
    preheader="Wykorzystano {{ procent }}" + NBSP + "% zakresu pracy. Odnowienie planu: {{ data_odnowienia }}.",
    powod="na koncie w Danaco Nexus przypisanym do tego adresu kończy się zakres pracy w bieżącym okresie",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Dostęp dobiega końca"),
        powitanie(),
        akapit("W tym okresie rozliczeniowym wykorzystano większość zakresu pracy planu {{ plan }}{% if grupa %} — wspólnego dla grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %}{% endif %}."),
        pasek("procent", "Wykorzystano {{ procent }}" + NBSP + "% · nowy zakres od {{ data_odnowienia }}"),
        akapit("Nowy zakres przyjdzie z odnowieniem planu {{ data_odnowienia }}. Jeśli zadania nie mogą czekać, przedłuż dostęp jedną z kwot w module Twój plan, od {{ minimum }}."),
        przycisk("Przedłuż dostęp", "{{ link_planu }}"),
        notka("To jedyne takie przypomnienie w tym okresie."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Osobisty"),
        procent=("udział zużycia × 100, zaokrąglony", 87),
        data_odnowienia=("okres_do subskrypcji", "5 października 2026"),
        minimum=("MINIMUM_DOLADOWANIA_GR sformatowane", "20,00 zł"),
        grupa=("prawda, gdy konto jest założycielem grupy", False),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", ""),
    ),
))

W.append(Wiadomosc(
    kod="dostep-wyczerpany",
    wdrozona=False,
    kategoria="Plan i płatności",
    nazwa="Dostęp w okresie wyczerpany",
    zdarzenie="Saldo spada poniżej PROG_ZLECENIA po przebiegu albo zlecenie odrzucone BrakKredytow — raz na okres, tylko gdy użytkownik nie ma otwartego okna aplikacji.",
    odbiorca="Konto rozliczeniowe (osoba prywatna albo założyciel grupy).",
    cel="Powiedzieć, że praca stoi i jak ją wznowić.",
    bezpieczenstwo="Jak w dostep-konczy-sie.",
    prawne_uwagi="Wiadomość usługowa; do decyzji, czy włączać.",
    temat="Dostęp w tym okresie się wyczerpał",
    preheader="Nowe zadania ruszą po przedłużeniu dostępu albo z odnowieniem planu {{ data_odnowienia }}.",
    powod="na koncie w Danaco Nexus przypisanym do tego adresu wyczerpał się zakres pracy w bieżącym okresie",
    bloki=[
        nadtytul("Plan i płatności"),
        tytul("Dostęp się wyczerpał"),
        powitanie(),
        akapit("Zakres pracy planu {{ plan }} na ten okres został wykorzystany, więc Nexus nie przyjmuje teraz nowych zadań. Rozmowy i pliki są na miejscu."),
        pasek("100", "Wykorzystano 100" + NBSP + "% · nowy zakres od {{ data_odnowienia }}", rodzaj="blad"),
        szczegoly("Masz dwa wyjścia", [
            ("Przedłuż dostęp", "jedna z kwot w module Twój plan, od {{ minimum }} — zadania ruszą zaraz po płatności"),
            ("Poczekaj", "nowy zakres przyjdzie z odnowieniem planu {{ data_odnowienia }}"),
        ]),
        przycisk("Przedłuż dostęp", "{{ link_planu }}"),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        plan=("nazwa planu", "Osobisty"),
        data_odnowienia=("okres_do subskrypcji", "5 października 2026"),
        minimum=("minimalna kwota przedłużenia", "20,00 zł"),
    ),
))

# ============================================================================================
# Grupa
# ============================================================================================

W.append(Wiadomosc(
    kod="zaproszenie-do-grupy",
    wdrozona=False,
    kategoria="Grupa",
    nazwa="Zaproszenie do grupy",
    zdarzenie="Założyciel zaprasza adres e-mail do grupy (plan Grupa).",
    odbiorca="Zaproszony adres (może nie mieć konta).",
    cel="Wyjaśnić, czym jest grupa, i doprowadzić do przyjęcia zaproszenia.",
    bezpieczenstwo="Pokazany adres zapraszającego (ochrona przed podszyciem). Zaproszenie jednorazowe, ważne 14 dni (WAZNOSC_ZAPROSZENIA_DNI), w bazie skrót tokenu. Limit zaproszeń na założyciela i dobę — żeby nie dało się rozsyłać poczty do dowolnych adresów.",
    prawne_uwagi="Wiadomość do osoby bez konta: jedna, na żądanie znanej jej osoby; bez treści handlowych.",
    temat="Zaproszenie do grupy w Danaco Nexus",
    preheader="{{ zapraszajacy }} zaprasza Cię do {% if nazwa_grupy %}grupy „{{ nazwa_grupy }}”{% else %}swojej grupy{% endif %}. Zaproszenie jest ważne {{ waznosc }}.",
    powod="ten adres wpisano w zaproszeniu do grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} w Danaco Nexus",
    dopisek="To jednorazowe zaproszenie, nie reklama — bez jego przyjęcia nie dostaniesz od Danaco Nexus kolejnych wiadomości.",
    bloki=[
        nadtytul("Grupa"),
        tytul("Zaproszenie do grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %}"),
        akapit("**{{ zapraszajacy }}** ({{ zapraszajacy_email }}) zaprasza Cię do swojej grupy w Danaco Nexus — osobistym agencie AI do pracy i codziennych spraw.", odstep=20),
        lista([
            "Masz własne konto i własne {{ przestrzen }} przestrzeni na pliki — Twoje rozmowy i pliki widzisz tylko Ty.",
            "Wspólny jest zakres pracy, który opłaca założyciel grupy. Członkostwo nic Cię nie kosztuje.",
            "Z grupy wyjdziesz w każdej chwili, a konto i pliki zostaną u Ciebie.",
        ]),
        przycisk("Przyjmij zaproszenie", "{{ link }}"),
        # Aplikacja nie prowadzi z odsyłacza do rejestracji (dokumentacja/payments/README.md, „Poza zakresem”).
        notka("Zaproszenie jest ważne do {{ data_waznosci }} i działa jeden raz. Nie masz jeszcze konta? Załóż je na [stronie konta]({{ link_konta }}) na adres {{ email }}, a potem otwórz zaproszenie ponownie."),
        ramka("neutralna", "Nie znasz tej osoby?", "Zignoruj tę wiadomość — zaproszenie wygaśnie samo, a bez Twojego kliknięcia nic się nie zmieni."),
        odsylacz_zapasowy("{{ link }}"),
    ],
    zmienne=_p(
        email=("zaproszony adres (odbiorca)", "ola.nowak@example.com"),
        zapraszajacy=("nazwa z profilu założyciela (albo adres, gdy brak nazwy)", "Marek Kowalski"),
        zapraszajacy_email=("adres założyciela", "marek.kowalski@example.com"),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", "Rodzina Kowalskich"),
        przestrzen=("przestrzeń na pliki każdej osoby w planie Grupa (katalog planów)", "2" + NBSP + "GB"),
        link=("odsyłacz zaproszenia z usługi zaproszeń: adres bazowy + ścieżka", f"https://danaco-nexus.pl/m/platnosci#zaproszenie={TOKEN}"),
        waznosc=("ważność słownie", "14 dni"),
        data_waznosci=("data wygaśnięcia", "12 października 2026"),
    ),
))

W.append(Wiadomosc(
    kod="grupa-opuszczona",
    wdrozona=False,
    kategoria="Grupa",
    nazwa="Odłączenie od grupy albo rozwiązanie grupy",
    zdarzenie="Założyciel usuwa członka albo rozwiązuje grupę (nie przy własnym wyjściu członka).",
    odbiorca="Adres odłączonego członka.",
    cel="Wyjaśnić zmianę zakresu pracy, zanim użytkownik trafi na limit.",
    bezpieczenstwo="Brak.",
    prawne_uwagi="Brak.",
    temat="Nie należysz już do grupy w Danaco Nexus",
    preheader="Konto, rozmowy i pliki zostają u Ciebie. Zmienia się zakres pracy.",
    powod="Twoje konto w Danaco Nexus należało do grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %}",
    bloki=[
        nadtytul("Grupa"),
        tytul("Nie należysz już do grupy"),
        powitanie(),
        jesli("rozwiazana",
              akapit("Grupę{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} rozwiązano {{ czas }}."),
              inaczej=[akapit("Twoje konto odłączono od grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} {{ czas }}.")]),
        akapit("Konto, rozmowy i pliki zostają — to Twoja prywatna przestrzeń. Kończy się wspólny zakres pracy grupy: konto działa teraz według własnego planu, a jeśli planu nie ma — w zakresie konta bez planu: {{ zakres_bez_planu }}."),
        przycisk("Wybierz plan", "{{ link_planu }}"),
        ramka("neutralna", "Nie spodziewasz się tej zmiany?", f"Zapytaj założyciela grupy albo napisz na {POMOC}."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Ola"),
        email=("adres członka", "ola.nowak@example.com"),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", "Rodzina Kowalskich"),
        rozwiazana=("prawda przy rozwiązaniu grupy", False),
        czas=("chwila zmiany", "28 września 2026, 14:05"),
        zakres_bez_planu=("opis zakresu bez planu", "100 MB przestrzeni, cztery zadania naraz, bez synchronizacji i wersji plików"),
    ),
))

W.append(Wiadomosc(
    kod="grupa-nowy-zalozyciel",
    wdrozona=False,
    kategoria="Grupa",
    nazwa="Przejęcie roli założyciela grupy",
    zdarzenie="Przekazanie roli założyciela innemu członkowi (odbiorca musi mieć własny opłacony plan Grupa).",
    odbiorca="Nowy założyciel (kopia informacyjna do poprzedniego — opcjonalnie).",
    cel="Uświadomić, że od teraz to jego plan i pula obsługują grupę.",
    bezpieczenstwo="Brak.",
    prawne_uwagi="Zmiana osoby płacącej za pracę grupy — informacja na trwałym nośniku.",
    temat="Jesteś teraz założycielem grupy",
    preheader="Praca całej grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} schodzi teraz z Twojej puli i Twojego planu Grupa.",
    powod="rola założyciela grupy{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %} w Danaco Nexus przeszła na Twoje konto",
    bloki=[
        nadtytul("Grupa"),
        tytul("Prowadzisz teraz grupę{% if nazwa_grupy %} „{{ nazwa_grupy }}”{% endif %}"),
        powitanie(),
        akapit("Rola założyciela grupy należy od teraz do Ciebie. Co to zmienia:"),
        lista([
            "Praca wszystkich członków schodzi z Twojej puli dostępu.",
            "Limity i liczba miejsc wynikają z Twojego planu Grupa.",
            "Zapraszasz i odłączasz członków, a rolę przekażesz dalej osobie z własnym planem Grupa.",
        ]),
        szczegoly("", [
            ("Przekazanie od", "{{ poprzedni_zalozyciel }}"),
            ("Kiedy", "{{ czas }}"),
            ("Członkowie", "{{ czlonkowie_opis }}"),
            ("Twój plan Grupa", "{{ miejsca_opis }}, odnowienie {{ data_odnowienia }}"),
        ]),
        przycisk("Otwórz grupę", "{{ link_planu }}"),
        ramka("neutralna", "Nie spodziewasz się tej zmiany?", f"Napisz na {POMOC}."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Ola"),
        email=("adres nowego założyciela", "ola.nowak@example.com"),
        nazwa_grupy=("nazwa grupy (pusta = grupa bez nazwy)", "Rodzina Kowalskich"),
        poprzedni_zalozyciel=("nazwa i adres poprzedniego założyciela", "Marek Kowalski (marek.kowalski@example.com)"),
        czas=("chwila przekazania", "28 września 2026, 14:05"),
        czlonkowie_opis=("liczba członków z odmianą", "4 osoby"),
        miejsca_opis=("miejsca w planie z odmianą", "5 miejsc"),
        data_odnowienia=("odnowienie planu Grupa", "28 października 2026"),
    ),
))

# ============================================================================================
# Dokumenty
# ============================================================================================

W.append(Wiadomosc(
    kod="zmiana-dokumentow",
    wdrozona=False,
    kategoria="Dokumenty",
    nazwa="Zapowiedź zmiany regulaminu lub polityki prywatności",
    zdarzenie="Publikacja nowej wersji regulaminu albo polityki prywatności — wysyłka do wszystkich aktywnych kont co najmniej 14 dni przed wejściem w życie.",
    odbiorca="Wszystkie aktywne konta klientów (bez kont próbnych).",
    cel="Spełnić obowiązek informacyjny i dać czas na decyzję.",
    bezpieczenstwo="Wysyłka masowa: kolejka, tempo, obsługa odbić; bez śledzenia otwarć.",
    prawne_uwagi="Regulamin, rozdz. 14 (co najmniej 14 dni, prawo do rezygnacji bez kosztów przed wejściem zmian) i polityka prywatności, rozdz. 13. Wiadomość informacyjna wymagana umową — nie wymaga zgody marketingowej.",
    temat="Zmiany w dokumentach Nexusa od {{ data_krotka }}",
    preheader="Nowe wersje obowiązują od {{ data_wejscia }}. Najważniejsze zmiany — w środku wiadomości.",
    powod="masz konto w Danaco Nexus, a regulamin wymaga powiadomienia o zmianach dokumentów z wyprzedzeniem co najmniej 14 dni",
    bloki=[
        nadtytul("Dokumenty"),
        tytul("Zmiany w {{ dokumenty_miejscownik }} od {{ data_krotka }}"),
        powitanie(),
        akapit("Od {{ data_wejscia }} obowiązują nowe wersje: {{ dokumenty_lista }}. Najważniejsze zmiany:"),
        lista_petla("zmiany"),
        przycisk("Przeczytaj nowe wersje", "{{ link_dokumentu }}"),
        ramka("info", "Nie zgadzasz się ze zmianami?",
              "Przed {{ data_wejscia }} możesz usunąć konto albo zrezygnować z planu bez dodatkowych kosztów. Umowy zawarte przed zmianą podlegają regulaminowi w brzmieniu z dnia ich zawarcia, chyba że zmianę wymusza przepis prawa."),
        notka(f"Pytania o zmiany? Napisz na {POMOC}."),
    ],
    zmienne=_p(
        imie=("imię z profilu", "Anna"),
        email=("adres konta", EMAIL),
        data_krotka=("data wejścia bez roku", "12 października"),
        data_wejscia=("data wejścia w życie", "12 października 2026"),
        dokumenty_miejscownik=("„regulaminie”, „polityce prywatności” albo „regulaminie i polityce prywatności”", "regulaminie i polityce prywatności"),
        dokumenty_lista=("wykaz z numerem wersji (spacja nierozdzielająca przed numerem)", "regulamin" + NBSP + "1.4 i polityka prywatności" + NBSP + "1.4"),
        zmiany=("3–5 zdań o zmianach", [
            "Skrzynki pocztowe @nexus.mail.pl ruszają — regulamin opisuje limity wysyłki i zasady po końcu planu.",
            "Nowy dostawca poczty wychodzącej na liście podmiotów przetwarzających.",
            "Doprecyzowanie przelicznika przy przedłużeniu dostępu kwotą.",
        ]),
        link_dokumentu=("adres dokumentu", "https://danaco-nexus.pl/portal/regulamin"),
    ),
))

# ============================================================================================
# Strony
# ============================================================================================

# Liczba stron w bierniku, jak ``publikacja._liczba_stron`` w komunikacie odmowy publikacji:
# „1 stronę”, „3 strony”, „5 stron”, „12 stron”, „22 strony”.
LICZBA_STRON = (
    "{% if limit == 1 %}1" + NBSP + "stronę"
    + "{% elif limit % 10 in [2, 3, 4] and limit % 100 not in [12, 13, 14] %}{{ limit }}" + NBSP + "strony"
    + "{% else %}{{ limit }}" + NBSP + "stron{% endif %}"
)

W.append(Wiadomosc(
    kod="strony-wycofanie",
    kategoria="Strony",
    nazwa="Zapowiedź wycofania publikacji stron ponad limit planu",
    zdarzenie="Pętla produkcyjna procesu roboczego (DANACO_NEXUS_1_LOOPS_PRODUCTION=1, kontrola DANACO_NEXUS_1_PAGES_LIMITS) po wygaśnięciu albo zmianie planu na niższy: strony ponad limit dostają termin wycofania po karencji DANACO_NEXUS_1_PAGES_GRACE_DAYS (domyślnie 14 dni). Wiadomość raz na termin, z adresami stron, które termin dostały w tym kroku (platnosci.publikacja.wycofaj_ponad_limit).",
    odbiorca="Adres konta właściciela stron (powiadomienia.odbiorca: bez właściciela instalacji, kont próbnych i nieaktywnych).",
    cel="Uprzedzić przed wycofaniem publikacji i powiedzieć, jak je zatrzymać.",
    bezpieczenstwo="Bez odsyłaczy zmieniających stan jednym kliknięciem — tylko moduły Twój plan i Strony po zalogowaniu.",
    prawne_uwagi="Wiadomość usługowa o zakresie usługi wynikającym z planu; bez treści handlowych. Nazwa planu pada tylko przy limicie większym od zera: konto bez opłaconego planu ma limity planu domyślnego (uprawnienia.limity_planu), więc nazwa planu byłaby tam nieprawdziwa.",
    temat="Wycofanie publikacji stron {{ kiedy }}",
    preheader="Do tego dnia strony działają bez zmian. Jak zachować publikację — w środku wiadomości.",
    powod="publikacja stron na koncie w Danaco Nexus przypisanym do tego adresu wykracza poza obecny zakres konta",
    bloki=[
        nadtytul("Strony"),
        tytul("Publikacja części stron zostanie wycofana"),
        powitanie(),
        # Warunek w akapicie, nie blokiem ``jesli``: wersja tekstowa nie dostaje wtedy podwójnych pustych wierszy.
        akapit("{% if limit %}Plan {{ plan }} pozwala opublikować naraz " + LICZBA_STRON + ", a na koncie jest więcej opublikowanych stron. Pierwszeństwo mają strony założone najwcześniej — publikacja pozostałych zostanie wycofana **{{ kiedy }}**."
               "{% else %}Obecny zakres konta nie obejmuje publikacji stron, dlatego publikacja stron wymienionych niżej zostanie wycofana **{{ kiedy }}**.{% endif %}"),
        szczegoly("", [("Strony do wycofania", "{{ strony }}"), ("Termin wycofania", "{{ kiedy }}")]),
        akapit("Do tego dnia strony działają bez zmian. Potem przestaną być dostępne pod swoimi adresami, a szkice i wersje zostaną w module Strony — opublikujesz je ponownie, gdy plan na to pozwoli."),
        akapit("Publikację zachowasz, jeśli przed {{ kiedy }} {% if limit %}przejdziesz na wyższy plan albo wycofasz publikację innej strony — miejsce w limicie zajmie wtedy najstarsza ze stron czekających na wycofanie."
               "{% else %}wybierzesz plan, który ją obejmuje.{% endif %}"),
        jesli("limit",
              przycisk("Zmień plan", "{{ link_planu }}"),
              inaczej=[przycisk("Wybierz plan", "{{ link_planu }}")]),
        odsylacz_dalej("Otwórz moduł Strony", "{{ link_stron }}", odstep=18),
    ],
    zmienne=_p(
        imie=("imię z profilu (puste = bez imienia)", "Anna"),
        email=("adres konta właściciela stron", EMAIL),
        plan=("Limity.nazwa_planu; konto bez opłaconego planu dostaje nazwę planu domyślnego — tekst używa jej tylko przy limicie większym od zera", "Osobisty"),
        limit=("ile stron plan pozwala mieć opublikowanych naraz (DANACO_NEXUS_1_PAGES_LIMITS); 0 = zakres bez publikacji", 1),
        strony=("adresy stron z terminem wycofania ustawionym w tym kroku, po przecinku: /s/{adres}/", "/s/oferta-lato/, /s/zapisy-na-kurs/"),
        kiedy=("termin wycofania: chwila zapowiedzi + DANACO_NEXUS_1_PAGES_GRACE_DAYS (data, czas polski)", "13" + NBSP + "października 2026"),
        link_stron=("moduł Strony w aplikacji: {adres_aplikacji}/m/strony", "https://app.danaco-nexus.pl/m/strony"),
    ),
))

# ============================================================================================
# Kontakt
# ============================================================================================

W.append(Wiadomosc(
    kod="kontakt-zespol",
    kategoria="Kontakt",
    nazwa="Zgłoszenie z formularza kontaktowego — powiadomienie zespołu",
    zdarzenie="Zgłoszenie z formularza kontaktowego portalu (POST /api/portal/contact), po zapisie w bazie (portal.zgloszenia.po_zgloszeniu).",
    odbiorca="Adres zespołu: DANACO_NEXUS_1_PORTAL_CONTACT_TEAM, pusty = adres pomocy (z DANACO_NEXUS_1_PORTAL_MAIL_REPLY_TO, domyślnie support@danaco-nexus.pl).",
    cel="Powiadomić zespół o zgłoszeniu i pozwolić odpisać nadawcy wprost z programu pocztowego.",
    bezpieczenstwo="Formularz jest publiczny: imię, adres i treść wpisał nadawca, a adresu nikt nie potwierdzał — wiadomość to mówi. Wartości wchodzą do szablonu jako dane (w HTML z ucieczką), treść idzie wyłącznie do zespołu, nie do dziennika. Reply-To tej jednej wiadomości to adres nadawcy (kolejka_poczty.ZMIENNA_ODPOWIEDZ_DO).",
    prawne_uwagi="Wiadomość wewnętrzna. Dane z formularza przetwarzane do obsługi zapytania — polityka prywatności (art. 6 ust. 1 lit. f RODO).",
    temat="{% if temat_zgloszenia %}Zgłoszenie: {{ temat_zgloszenia }}{% else %}Zgłoszenie z formularza kontaktowego{% endif %}",
    preheader="{{ nadawca_imie }}, {{ kiedy }}. Odpowiedź na tę wiadomość trafi wprost do nadawcy.",
    powod="ten adres przyjmuje zgłoszenia z formularza kontaktowego Danaco Nexus",
    dopisek="To powiadomienie wewnętrzne, nie reklama — przychodzi po każdym zgłoszeniu z formularza.",
    bloki=[
        nadtytul("Formularz kontaktowy"),
        tytul("Nowe zgłoszenie z formularza"),
        powitanie(),
        akapit("Przez formularz kontaktowy na stronie Danaco Nexus wpłynęło zgłoszenie. Odpisz na tę wiadomość — odpowiedź trafi wprost do nadawcy."),
        szczegoly("Zgłoszenie", [
            ("Od", "{{ nadawca_imie }}"),
            ("Adres zwrotny", "[{{ nadawca_email }}](mailto:{{ nadawca_email }})"),
            ("Temat", "{{ temat_zgloszenia }}"),
            ("Wpłynęło", "{{ kiedy }}"),
        ], warunki={2: "temat_zgloszenia"}),
        pole_tekstu("tresc_zgloszenia", "Treść"),
        przycisk("Otwórz panel administratora", "{{ link_panelu }}"),
        notka("W panelu, w części „Wiadomości z formularza kontaktowego”, zaznacz przy zgłoszeniu „Odpowiedziano” i wybierz kategorię — z tych znaczników liczy się czas pierwszej odpowiedzi."),
        notka("Formularz jest publiczny: imię, adres i treść wpisał nadawca, a adresu nikt nie potwierdzał.", odstep=10),
    ],
    zmienne=_p(
        imie=("zawsze puste: wiadomość idzie do zespołu, nie do osoby z profilu", ""),
        email=("adres zespołu (odbiorca): DANACO_NEXUS_1_PORTAL_CONTACT_TEAM albo adres pomocy", "support@danaco-nexus.pl"),
        nadawca_imie=("imię i nazwisko z formularza (2–120 znaków, wpisane przez nadawcę)", "Anna Kowalska"),
        nadawca_email=("adres zwrotny z formularza (poprawny zapis, niepotwierdzony); także Reply-To wiadomości", EMAIL),
        temat_zgloszenia=("temat z formularza (opcjonalny, do 200 znaków; pusty = bez wiersza, temat wiadomości ogólny)", "Plan dla biura rachunkowego"),
        tresc_zgloszenia=("treść zapytania (10–5000 znaków) z podziałem na wiersze jak w formularzu", (
            "Dzień dobry,\n\nprowadzę biuro rachunkowe z pięcioma osobami. Czy plan Grupa wystarczy do "
            "przepisywania skanów faktur i wyciągów, około 300 stron miesięcznie?\n\nPozdrawiam\nAnna Kowalska"
        )),
        kiedy=("data i godzina zgłoszenia (czas polski)", "29" + NBSP + "września 2026, 10:15"),
        link_panelu=("panel administratora: {adres_aplikacji}/portal/admin", "https://app.danaco-nexus.pl/portal/admin"),
    ),
))

W.append(Wiadomosc(
    kod="kontakt-potwierdzenie",
    kategoria="Kontakt",
    nazwa="Potwierdzenie przyjęcia wiadomości z formularza kontaktowego",
    zdarzenie="Zgłoszenie z formularza kontaktowego portalu, po zapisie w bazie (portal.zgloszenia.po_zgloszeniu).",
    odbiorca="Adres wpisany w formularzu (osoba nie musi mieć konta).",
    cel="Potwierdzić, że wiadomość dotarła, i powiedzieć, kiedy i dokąd przyjdzie odpowiedź.",
    bezpieczenstwo="Formularz jest publiczny, więc potwierdzenie nie powtarza niczego, co wpisał nadawca (imienia, tematu, treści) — inaczej byłoby drogą do wysyłania cudzych treści z adresu Nexusa pod dowolny adres. Tempo zgłoszeń ogranicza DANACO_NEXUS_1_PORTAL_CONTACT_ATTEMPTS_15MIN.",
    prawne_uwagi="Wiadomość do osoby bez konta: jedna, na jej żądanie; bez treści handlowych. Czas odpowiedzi pada tylko wtedy, gdy ustawiono DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES; „w dni robocze” i odbiór wiadomości z weekendu w poniedziałek — jak na stronie Kontakt portalu.",
    temat="Wiadomość do Danaco Nexus przyjęta",
    preheader="Odpowiedź przyjdzie na ten adres w dni robocze.{% if czas_odpowiedzi %} Czas odpowiedzi: {{ czas_odpowiedzi }}.{% endif %}",
    powod="ten adres wpisano w formularzu kontaktowym na stronie Danaco Nexus",
    dopisek="To jednorazowe potwierdzenie, nie reklama — adres z formularza nie trafi do żadnej wysyłki reklamowej.",
    bloki=[
        nadtytul("Kontakt"),
        tytul("Wiadomość przyjęta"),
        powitanie(),
        akapit("Wiadomość z formularza kontaktowego Danaco Nexus dotarła do zespołu. Odpowiedź przyjdzie na ten adres w dni robocze; wiadomość z weekendu zespół odbiera w poniedziałek."),
        szczegoly("", [
            ("Wysłana", "{{ kiedy }}"),
            ("Adres odpowiedzi", "{{ email }}"),
            ("Czas odpowiedzi", "{{ czas_odpowiedzi }}"),
        ], warunki={2: "czas_odpowiedzi"}),
        notka(f"Chcesz coś dopisać? Napisz na {POMOC}."),
        ramka("neutralna", "Nie piszesz do Danaco Nexus?", f"Ktoś mógł wpisać ten adres w formularzu. Zignoruj tę wiadomość albo napisz na {POMOC}."),
    ],
    zmienne=_p(
        imie=("zawsze puste: potwierdzenie nie powtarza niczego, co wpisał nadawca", ""),
        email=("adres z formularza (odbiorca)", EMAIL),
        kiedy=("data i godzina zgłoszenia (czas polski)", "29" + NBSP + "września 2026, 10:15"),
        czas_odpowiedzi=("DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES — fraza w mianowniku, np. „1 dzień roboczy”; pusty = bez wiersza i bez obietnicy terminu", ""),
    ),
))


def wszystkie() -> list[Wiadomosc]:
    return W


def wdrozone() -> list[Wiadomosc]:
    """Wiadomości, których szablony trafiają do pakietu (``nexus/portal/mail_templates``)."""
    return [w for w in W if w.wdrozona]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
