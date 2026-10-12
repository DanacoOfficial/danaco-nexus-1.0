# Danaco Nexus 1.0 — Umowy między aplikacjami

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Dariusz Naharnowicz |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Umowy między aplikacjami |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | deweloper · zespoły aplikacji · koordynator wdrożeń |
| **Przeznaczenie** | Wskazuje umowy API między aplikacjami Nexus 1.0, ich stan, zasady planów i uprawnień oraz sposób uruchamiania testów zgodności |
| **Zakres** | wykaz umów, plany i uprawnienia, wspólne pliki umowy, uruchomienie testów umów |
| **Poza zakresem** | treść poszczególnych umów — dokumenty z pola „Dokumenty powiązane” |
| **Dokument nadrzędny** | [Repozytorium główne Danaco Nexus 1.0](../README.md) |
| **Dokumenty powiązane** | [Umowa kont Nexus Home](konta/README.md) · [Umowa usuwania i widoku danych Sync](sync/README.md) · [Umowa rodzin i organizacji](rodzina-firma/README.md) · [Umowa Nexus z aplikacjami](nexus-one/README.md) · [Umowa asystenta](asystent/README.md) · [Umowa skrzynek](skrzynki/README.md) · [Platforma Nexus 1.0](../dokumentacja/README.md) |
| **Źródła normatywne** | `umowy/*/openapi.yaml` · `umowy/*/testy/` |
| **Zasada nadrzędna** | Aplikacja udostępniająca API sprawdza w bramce, że zmiana nie łamie umowy; aplikacje korzystające sprawdzają, że działają z wersją z produkcji |

---

## Spis treści

1. [Cel](#1-cel)
2. [Wykaz umów](#2-wykaz-umów)
3. [Plany i uprawnienia](#3-plany-i-uprawnienia)
4. [Wspólne pliki umowy](#4-wspólne-pliki-umowy)
5. [Uruchomienie testów umów](#5-uruchomienie-testów-umów)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Cel

Każda umowa to specyfikacja OpenAPI 3.1 z testami zgodności. Każda operacja ma pole `x-stan` (schematy i pola tylko tam,
gdzie stan różni się od operacji, w umowie `konta/`): `zaimplementowane` (działa w kodzie i jest sprawdzane testami) albo
`zaproponowane`. Testy zgodności czytają źródła obu stron (nie uruchamiają aplikacji), a katalogi repozytoriów podają
zmienne `NEXUS_KOD`, `NEXUS_HOME_KOD`, `NEXUS_ONE_KOD`, `NEXUS_MAIL_KOD`; sposób uruchomienia jest w README każdej
umowy.

---

## 2. Wykaz umów

Stan z 2026-10-12.

| Katalog | Udostępnia | Korzystają | Co | Stan |
|---|---|---|---|---|
| `konta/` | Nexus Home | Nexus, Nexus One, Nexus Mail | logowanie OIDC (klienci wszystkich aplikacji), dostęp, plan i limity, rozliczenie i kredyty, unieważnienie dostępu, rejestracja z adresem `@nexus.mail.pl` i planem, zdarzenia `konto_usuniete` i `dane_ponad_plan_do_usuniecia` | zaimplementowane po stronie Home (gałąź `realizacja-2-home`), w tym `acr`/`amr` w `id_token`, `prompt=login`, `max_age`, `acr_values`, wysyłanie back-channel logout (odbiorcy: Nexus Mail i konto Nexus One; Nexus: `POST /api/auth/home/wylogowanie-zaplecza`), trasy panelu konta `sesje`, `dziennik`, `sso`, `/api/dostep/wyszukaj`; odbiór SAML `/saml/{organizacja}/acs` to `zaproponowane` (503 do czasu zatwierdzenia biblioteki podpisu XML); `plan` zawsze podany i pole `limity` w odpowiedzi dostępu; poczta bez limitów to zasada dla Nexus Mail |
| `sync/` | Nexus One Sync | Nexus Home | usuwanie danych Sync konta usuniętego w Home, odbiornik zdarzeń konta Home (`POST /wewnetrzne/zdarzenia-konta`) oraz widok i czyszczenie danych Sync w panelu konta | zaimplementowane po obu stronach; ścieżki plików sekretów sprawdza test |
| `rodzina-firma/` | Nexus | Nexus Home, Nexus One | zasady profilu przeglądarki, katalog zasad organizacji, rodziny i organizacje zarządzane z panelu konta Home | zaimplementowane: Home w `main`; Nexus w gałęzi `realizacja-nexus` (scalenie `rodzina-firma`), w `main` Nexusa po jej scaleniu — do tego czasu testy zgodności trzeba skierować na drzewo tej gałęzi przez `NEXUS_KOD` |
| `nexus-one/` | Nexus | Nexus One (przeglądarka) | uprawnienia konta, zasady profilu, dostęp WebDAV urządzenia, kalendarz (odczyt i dodanie wydarzenia), rozmowy i przebiegi asystenta ze strumieniem SSE, pliki chmury, kody odmów 402, zakresy tokenu Home | zaimplementowane po stronie Nexusa; `POST /api/nexus-one/kalendarz/wydarzenia` i część `/api/cloud/*` bez klienta w przeglądarce (`x-klient: brak`) |
| `asystent/` | Nexus | Nexus Mail (usługa asystenta) | rozmowa incognito z asystentem Nexusa tokenem Home (`nexus.assistant`), materiał poczty w `kontekst_strony`, odwzorowanie odmów | zaimplementowane w `main` Nexus Mail (odwzorowanie źródła rozmowy po stronie Nexusa: gałąź `realizacja-nexus`, `main` Nexusa po jej scaleniu); Nexus Mail nie działa na produkcji |
| `skrzynki/` | Nexus Mail (trasy usługowe) i serwer poczty Stalwart (API zarządzania) | Nexus Home, Nexus Mail (Nexus do wycofania) | trasy usługowe zakładania i usuwania skrzynki konta oraz sprawdzenia nazwy, brak limitów poczty, blokada prawna wygrywa z usunięciem konta, adres usuniętej skrzynki zarezerwowany 365 dni, opis stanu obecnego na Stalwarcie | trasy usługowe `zaimplementowane` w gałęzi `realizacja-2-mail-serwer`; stan obecny `zaimplementowane` do wycofania modułu skrzynek Nexusa |

Nexus Mail korzysta z umów `konta/` (klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`,
`nexus-mail-mobile`, zakres `nexus.mail`), `asystent/` i `skrzynki/`.

---

## 3. Plany i uprawnienia

Plan konta podaje Nexus Home (umowa `konta/`, sekcja „Kto egzekwuje plan”); egzekwuje go aplikacja.

| Aplikacja | Egzekwowanie |
|---|---|
| Nexus | usługa `agent` (402), kredyty, limity zadań i miejsca |
| Nexus One (przeglądarka) | przez Nexusa (umowa `nexus-one/`) |
| Nexus One Sync | plan i limity czytane z Home przy weryfikacji tokenu (odświeżane w tle), enum planów zgodny z Home; limitów zależnych od planu Sync jeszcze nie egzekwuje |
| Nexus Mail | tylko flaga `dostep`, bez limitów zależnych od planu |

---

## 4. Wspólne pliki umowy

| Plik/katalog | Rola |
|---|---|
| `openapi.yaml` | specyfikacja |
| `.spectral.yaml` | reguły lintu (`spectral lint openapi.yaml --fail-severity=warn`) |
| `pyproject.toml` | zależności testów zgodności |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron |
| `README.md` | cel, korzystający, wykaz, testy, sprzątanie |
| `.venv/` | środowisko testów (nie w repozytorium) |

Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`. Sekrety wspólne aplikacji leżą w
`/etc/danaco/secrets/danaco-nexus-1.0/...` (ścieżki w opisach umów); wartości nigdy nie trafiają do repozytorium.

---

## 5. Uruchomienie testów umów

Zależności każdej umowy są zadeklarowane w jej `pyproject.toml` (`pyjwt[crypto]` w `konta/`, `jsonschema` w `konta/` i
`rodzina-firma/`, `openapi-spec-validator` w pozostałych) i instalują się do jej własnego `.venv` (polecenia w README
każdej umowy). Jedno uruchomienie wszystkich umów z korzenia repozytorium w środowisku bez tych pakietów kończy się
błędami wczytania testów (`No module named 'jwt'`, `'jsonschema'`, `'openapi_spec_validator'`), więc takie środowisko
dostaje je wspólnie, z sumy deklaracji:

```bash
uv run --with 'pytest>=9' --with 'pyyaml>=6' --with 'jsonschema>=4.26' --with 'openapi-spec-validator>=0.7' \
  --with 'schemathesis>=4.28,<5' --with 'httpx>=0.28,<1' --with 'pyjwt[crypto]>=2.10,<3' \
  pytest umowy/konta umowy/sync umowy/asystent umowy/nexus-one umowy/rodzina-firma umowy/skrzynki
```

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Każda umowa ma wiersz w tabeli rozdz. 2 | porównanie z `ls umowy` |
| Każda operacja ma `x-stan` | testy specyfikacji w `umowy/*/testy` |
| Testy zgodności przechodzą | polecenie `uv run … pytest` z rozdz. 5 |

---

*Koniec dokumentu. Umowy między aplikacjami — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: repozytorium nie ma pliku licencji produktu [DO DECYZJI OPERATORA]. Kontakt: support@danaco-group.pl*
