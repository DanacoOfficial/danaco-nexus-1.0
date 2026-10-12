# Umowy między aplikacjami

Każda umowa to specyfikacja OpenAPI 3.1 z testami zgodności. Aplikacja udostępniająca API sprawdza w bramce, że zmiana nie łamie umowy; aplikacje korzystające sprawdzają, że działają z wersją z produkcji. Każda operacja ma pole `x-stan` (schematy i pola tylko tam, gdzie stan różni się od operacji, np. `konta/`): `zaimplementowane` (działa w kodzie i jest sprawdzane testami) albo `zaproponowane`. Testy zgodności czytają źródła obu stron (nie uruchamiają aplikacji), a katalogi repozytoriów podają zmienne `NEXUS_KOD`, `NEXUS_HOME_KOD`, `NEXUS_ONE_KOD`, `NEXUS_MAIL_KOD`; sposób uruchomienia jest w README każdej umowy.

## Wykaz umów
| Katalog | Udostępnia | Korzystają | Co | Stan (11.10.2026) |
|---|---|---|---|---|
| `konta/` | Nexus Home | Nexus, Nexus One, Nexus Mail | logowanie OIDC (klienci wszystkich aplikacji), dostęp, plan i limity, rozliczenie i kredyty, unieważnienie dostępu | zaimplementowane, w tym decyzje 33–37 po stronie Home (gałąź `realizacja-2-home`: rejestracja z adresem `@nexus.mail.pl` i planem, zdarzenia `konto_usuniete` i `dane_ponad_plan_do_usuniecia` z adresami odbiorców każdej aplikacji; poczta bez limitów to zasada dla Nexus Mail); od gałęzi `realizacja-nexus-home`: `acr`/`amr` w `id_token`, `prompt=login`, `max_age`, `acr_values`, wysyłanie back-channel logout (odbiorcy: Nexus Mail, ADR-0040, i konto Nexus One, ADR-0063; Nexus: `POST /api/auth/home/wylogowanie-zaplecza`), trasy panelu konta `sesje`, `dziennik`, `sso`, `/api/dostep/wyszukaj`; odbiór SAML `/saml/{organizacja}/acs` to `zaproponowane` (503 do czasu zatwierdzenia biblioteki podpisu XML); `plan` zawsze podany i pole `limity` w odpowiedzi dostępu |
| `sync/` | Nexus One Sync | Nexus Home | usuwanie danych Sync konta usuniętego w Home, odbiornik zdarzeń konta Home (`POST /wewnetrzne/zdarzenia-konta`) oraz widok i czyszczenie danych Sync w panelu konta | zaimplementowane po obu stronach; ścieżki plików sekretów sprawdza test |
| `rodzina-firma/` | Nexus | Nexus Home, Nexus One | zasady profilu przeglądarki, katalog zasad organizacji, rodziny i organizacje zarządzane z panelu konta Home | zaimplementowane: Home w `main`; Nexus w gałęzi `realizacja-nexus` (scalenie `rodzina-firma`), w `main` Nexusa po jej scaleniu — do tego czasu testy zgodności trzeba skierować na drzewo tej gałęzi przez `NEXUS_KOD` |
| `nexus-one/` | Nexus | Nexus One (przeglądarka) | uprawnienia konta, zasady profilu, dostęp WebDAV urządzenia, kalendarz (odczyt i dodanie wydarzenia), rozmowy i przebiegi asystenta ze strumieniem SSE, pliki chmury, kody odmów 402, zakresy tokenu Home | zaimplementowane po stronie Nexusa; `POST /api/nexus-one/kalendarz/wydarzenia` i część `/api/cloud/*` bez klienta w przeglądarce (`x-klient: brak`) |
| `asystent/` | Nexus | Nexus Mail (usługa asystenta) | rozmowa incognito z asystentem Nexusa tokenem Home (`nexus.assistant`), materiał poczty w `kontekst_strony`, odwzorowanie odmów (ADR-0073 Nexus Mail) | zaimplementowane w `main` Nexus Mail (odwzorowanie źródła rozmowy po stronie Nexusa: gałąź `realizacja-nexus`, `main` Nexusa po jej scaleniu); Nexus Mail nie działa na produkcji (PL-003) |
| `skrzynki/` | Nexus Mail (trasa usługowa) i serwer poczty Stalwart (API zarządzania) | Nexus Home, Nexus Mail (Nexus do wycofania) | trasa `POST /v1/service/accounts/{sub}/mailbox`, którą Home zakłada skrzynkę osobistą przy rejestracji (decyzje 33, 34); brak limitów poczty (37); opis stanu obecnego na Stalwarcie | trasy usługowe (zakładanie i usuwanie konta, sprawdzenie nazwy; blokada prawna 409 `legal-hold` wygrywa, adres zarezerwowany 365 dni, decyzje 43, 44) `zaimplementowane` w gałęzi `realizacja-2-mail-serwer`; stan obecny `zaimplementowane` do wycofania modułu skrzynek Nexusa |

Nexus Mail korzysta z umów `konta/` (klienci `nexus-mail-web`, `nexus-mail-account-center`, `nexus-mail-admin`, `nexus-mail-mobile`, zakres `nexus.mail`), `asystent/` i `skrzynki/`.

## Plany i uprawnienia
Plan konta podaje Nexus Home (umowa `konta/`, sekcja „Kto egzekwuje plan”); egzekwuje go aplikacja:
- Nexus - usługa `agent` (402), kredyty, limity zadań, miejsca i skrzynek;
- Nexus One (przeglądarka) - przez Nexusa (umowa `nexus-one/`);
- Nexus One Sync - plan i limity czytane z Home przy weryfikacji tokenu (odświeżane w tle), enum planów zgodny z Home; limitów zależnych od planu Sync jeszcze nie egzekwuje;
- Nexus Mail - tylko flaga `dostep`, bez limitów zależnych od planu (PL-019, PL-020).

## Wspólne pliki umowy
| Plik/katalog | Rola |
|---|---|
| `openapi.yaml` | specyfikacja |
| `.spectral.yaml` | reguły lintu (`spectral lint openapi.yaml --fail-severity=warn`) |
| `pyproject.toml` | zależności testów zgodności |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron |
| `README.md` | cel, korzystający, wykaz, testy, sprzątanie |
| `.venv/` | środowisko testów (nie w repozytorium) |

Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`. Sekrety wspólne aplikacji leżą w `/etc/danaco/secrets/danaco-nexus-1.0/...` (ścieżki w opisach umów); wartości nigdy nie trafiają do repozytorium.

## Uruchomienie testów umów
Zależności każdej umowy są zadeklarowane w jej `pyproject.toml` (m.in. `pyjwt[crypto]` w `konta/`, `jsonschema` w `konta/` i `rodzina-firma/`,
`openapi-spec-validator` w pozostałych) i instalują się do jej własnego `.venv` (polecenia w README każdej umowy). Jedno uruchomienie
wszystkich umów z korzenia repozytorium w środowisku bez tych pakietów kończy się błędami wczytania testów (`No module named 'jwt'`,
`'jsonschema'`, `'openapi_spec_validator'`), więc takie środowisko dostaje je wspólnie, z sumy deklaracji:

```bash
uv run --with 'pytest>=9' --with 'pyyaml>=6' --with 'jsonschema>=4.26' --with 'openapi-spec-validator>=0.7' \
  --with 'schemathesis>=4.28,<5' --with 'httpx>=0.28,<1' --with 'pyjwt[crypto]>=2.10,<3' \
  pytest umowy/konta umowy/sync umowy/asystent umowy/nexus-one umowy/rodzina-firma umowy/skrzynki
```
