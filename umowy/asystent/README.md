# Danaco Nexus 1.0 — Umowa asystenta Nexusa dla Nexus Mail

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Umowa asystenta Nexusa dla Nexus Mail |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły Nexusa i Nexus Mail |
| **Przeznaczenie** | Opisuje drugi odcinek asystenta w Nexus Mail (usługa asystenta woła API Nexusa tokenem Nexus Home osoby) oraz zasadę jednego asystenta na użytkownika we wszystkich aplikacjach |
| **Zakres** | rozmowa incognito, polecenie z materiałem poczty w `kontekst_strony`, strumień odpowiedzi, usunięcie rozmowy, wymagany token, odwzorowanie odmów, skutki planu, wspólna pamięć i kontekst asystenta per `sub` konta Home, pole `zrodlo`, izolacja między użytkownikami |
| **Poza zakresem** | pierwszy odcinek (przeglądarka do usługi, `POST /v1/assistant/{task}`) — `asystent/apps/assistant/openapi.json` w repozytorium Nexus Mail; te same punkty dla przeglądarki Nexus One — [Umowa Nexus z aplikacjami](../nexus-one/README.md) |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa Nexus z aplikacjami](../nexus-one/README.md) · [Umowa kont Nexus Home](../konta/README.md) |
| **Źródła normatywne** | `umowy/asystent/openapi.yaml` · `umowy/asystent/testy/` · kod Nexusa (`NEXUS_KOD`), Nexus Home (`NEXUS_HOME_KOD`) i usługi asystenta Nexus Mail (`NEXUS_MAIL_KOD`) |
| **Zasada nadrzędna** | Gdzie użytkownik jest, tam jest jego osobisty asystent: ten sam Nexus z kontekstem izolowanym na pamięci per użytkownik; w Nexus Mail wyłącznie asystent Nexusa, bez Ollamy, trybu lokalnego i innych bram modeli |

---

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Testy](#4-testy)
5. [Sprzątanie](#5-sprzątanie)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Cel

Opis (OpenAPI 3.1) drugiego odcinka asystenta w Nexus Mail: usługa asystenta Nexus Mail (`asystent/apps/assistant`, port
13003) woła API Nexusa tokenem Nexus Home osoby (zakres `nexus.assistant`, odbiorca `nexus-api`).

| Krok jednego zadania | Trasa |
|---|---|
| rozmowa incognito | `POST /api/conversations` |
| polecenie z materiałem poczty w polu `kontekst_strony` | `POST .../messages` |
| strumień odpowiedzi | `GET /api/runs/{id}/events` |
| usunięcie rozmowy | usunięcie rozmowy |

Ta sama specyfikacja stwierdza wprost zasadę jednego asystenta na użytkownika (sekcja „Jeden asystent na użytkownika”
w opisie `openapi.yaml`):

| Zasada | Treść |
|---|---|
| wspólna pamięć i kontekst | aplikacja Nexus, Nexus One i Nexus Mail trafiają do jednej przestrzeni wyznaczanej z `sub` konta Home (`konta.przestrzen`): rozmowy, pliki, baza wiedzy i katalog sesji CLI są wspólne dla wszystkich klientów osoby; osobnej pamięci per klient nie ma |
| źródło rozmowy | pole `zrodlo`: `nexus-mail`, `nexus-one` albo pusty napis (aplikacja Nexus); tylko rozróżnienie w historii |
| izolacja | zapytania filtrują po właścicielu; cudza rozmowa daje 404 |
| Nexus Mail | rozmowy asystenta są incognito: nie zapisują niczego do bazy wiedzy konta i nie trafiają do historii, ale działają w przestrzeni per `sub` tej samej osoby |

W specyfikacji są też: wymagany token (zakresy `nexus.mail` i `nexus.assistant`), odwzorowanie odmów Nexusa na
odpowiedzi usługi Nexus Mail (403 `assistant-sign-in-required`, 402 `plan-required`, 503 `assistant-unavailable`) i
skutki planu. Decyzja o asystencie Nexus Mail (zapis architektoniczny w repozytorium Nexus Mail): asystent wyłącznie przez
asystenta Nexusa.

---

## 2. Kto korzysta

| Odbiorca | Rola |
|---|---|
| Nexus | udostępnia |
| Nexus Mail (usługa asystenta) | klient |
| Nexus One (przeglądarka), aplikacja Nexus | klienci tej samej przestrzeni konta; opis punktów: [Umowa Nexus z aplikacjami](../nexus-one/README.md) |

Kod po stronie Nexus Mail jest w `main` repozytorium Nexus Mail. Nexus Mail nie działa na produkcji, więc zgodność
sprawdzają testy na kodzie, nie ruch. Token i plany: [Umowa kont Nexus Home](../konta/README.md).

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i usłudze asystenta | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł trzech stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. 4 | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy czytają źródła Nexusa (`NEXUS_KOD`), Nexus Home (`NEXUS_HOME_KOD`) i usługi asystenta Nexus Mail
(`NEXUS_MAIL_KOD`; domyślnie repozytorium główne; kod ze zmian jeszcze niescalonych wskazać drzewem roboczym), nie
uruchamiają ich.

```bash
cd umowy/asystent
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

---

## 5. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Domyślne repozytorium główne Nexus Mail wystarcza; zmiany niescalone
wskazać drzewem roboczym w `NEXUS_MAIL_KOD`. Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Trzy strony umowy są zgodne | testy w `testy/` |
| Specyfikacja przechodzi lint | `spectral lint openapi.yaml --fail-severity=warn` |
| Umowa stwierdza wspólną przestrzeń per `sub`, pole `zrodlo` i izolację, a kod Nexusa to potwierdza | `testy/test_umowa.py` (testy `jednego_asystenta`, `przestrzen_z_sub`, `zrodlo_rozmowy`, `404`) oraz `backend/tests/test_wspolna_przestrzen_asystenta.py` w repozytorium Nexusa |

---

*Koniec dokumentu. Umowa asystenta Nexusa dla Nexus Mail — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
