<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/mailboxes/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowa skrzynek Nexus Home i Nexus Mail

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
| **Tytuł** | Umowa skrzynek Nexus Home i Nexus Mail |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły Nexus Home i Nexus Mail |
| **Przeznaczenie** | Opisuje trasy usługowe Nexus Mail, którymi Nexus Home zakłada i usuwa skrzynkę osobistą konta, oraz stan obecny zarządzania skrzynkami na Stalwarcie |
| **Zakres** | `POST /v1/service/accounts/{sub}/mailbox`, `DELETE /v1/service/accounts/{sub}`, `GET /v1/service/addresses/{nazwa}`; sesja i wywołania JMAP na Stalwarcie; porównanie reguł Nexusa i Nexus Mail; znane rozbieżności |
| **Poza zakresem** | zdarzenia konta w pełnym brzmieniu — [Umowa kont Nexus Home](../accounts/README.md); polityka DNS poczty — CAA i egzekwowanie poczty |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa kont Nexus Home](../accounts/README.md) · CAA i egzekwowanie poczty |
| **Źródła normatywne** | `contracts/mailboxes/openapi.yaml` · `contracts/mailboxes/testy/` · kod Nexus Mail (`DANACO_NEXUS_1_MAIL_CODE`) i Nexusa (`DANACO_NEXUS_1_CODE`) |
| **Zasada nadrzędna** | Skrzynkę osobistą zakłada wyłącznie Nexus Home trasą usługową Nexus Mail; Nexus skrzynek nie zakłada |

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

Stan docelowy (operacja trasy usługowej `zaimplementowane` w `nexus-mail/`): skrzynkę osobistą
zakłada Nexus Home przy rejestracji konta trasą usługową płaszczyzny sterowania Nexus Mail
`POST /v1/service/accounts/{sub}/mailbox`. Nexus i Account Center skrzynek nie zakładają, a poczta nie ma limitów
wysyłania, odbierania i korzystania ze skrzynki. Zakres obejmuje też usunięcie konta (`DELETE /v1/service/accounts/{sub}`)
i sprawdzenie nazwy (`GET /v1/service/addresses/{nazwa}`), z blokadą prawną (409 `legal-hold`, ponawialne: reszta konta jest usunięta, a zostaje skrzynka pod blokadą prawną,
która wygrywa z usunięciem konta) i rezerwacją adresu usuniętej skrzynki na 365 dni.

Opis stanu obecnego na Stalwarcie (do wycofania w części Nexusa): skrzynki w domenie `nexus.mail.pl` zakładają dwie
aplikacje, każda własnym klientem API zarządzania Stalwarta (JMAP z rozszerzeniem `urn:stalwart:jmap`, obiekty
`x:...`, wyłącznie pętla zwrotna serwera poczty).

| Aplikacja | Sposób zakładania skrzynek |
|---|---|
| Nexus | jako część planu konta (moduł `skrzynki`) |
| Nexus Mail | przez Account Center niezależnie od planu |

Specyfikacja zawiera sposób uwierzytelnienia, użyte obiekty i metody, porównanie reguł obu stron (kto może założyć
skrzynkę, nazwy, limity miejsca, wstrzymanie, uzgodnienie, lista nowych adresów) oraz znane rozbieżności. Jednego
właściciela skrzynek wyznaczyły decyzje właściciela: właścicielem jest Nexus Mail, a skrzynkę zakłada Home.

---

## 2. Kto korzysta

| Odbiorca | Rola |
|---|---|
| Nexus Home | klient trasy usługowej Nexus Mail |
| Nexus Mail (`services/nexus-mail-control-plane`, pakiet `packages/nexus-mail-stalwart-client`) | klient Stalwarta |
| Nexus (`services/nexus-api/nexus/mailboxes`) | do wycofania |
| Operator serwera poczty (`danaco-mail-server`) | serwer poczty |

Plany i limity skrzynek: [Umowa kont Nexus Home](../accounts/README.md).

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w klientach Stalwarta | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu klientów | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. „Testy” | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy czytają źródła Nexusa (`nexus/`) i Nexus Mail (`nexus-mail/`) z korzenia monorepo, nie uruchamiają ich. Zmienne
`DANACO_NEXUS_1_CODE` i `DANACO_NEXUS_1_MAIL_CODE` są opcjonalnymi nadpisaniami tych katalogów.

| Zmienna | Wskazanie |
|---|---|
| `DANACO_NEXUS_1_CODE` | opcjonalnie; domyślnie `nexus/` w korzeniu monorepo |
| `DANACO_NEXUS_1_MAIL_CODE` | opcjonalnie; domyślnie `nexus-mail/` w korzeniu monorepo, gdzie leży kod umowy i trasy usługowe (`/v1/service/accounts/{sub}/mailbox`, `DELETE /v1/service/accounts/{sub}`, `GET /v1/service/addresses/{nazwa}`, blokada prawna 409 `legal-hold`, rezerwacja adresu 365 dni) |

Co sprawdzają testy: obiekty Stalwarta po obu stronach, wspólna domena i lista nowych skrzynek, reguły nazw i limity z
tabeli, warunek założenia skrzynki.

```bash
cd contracts/mailboxes
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

---

## 5. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Klucze API Stalwarta leżą w plikach o prawach 600 poza
repozytorium; wartości nie trafiają do dzienników ani dokumentów.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Obiekty Stalwarta z umowy są obiektami obu klientów | testy w `testy/` |
| Trasy usługowe Nexus Mail istnieją w kodzie i zgadzają się z umową | `testy/test_umowa_skrzynki.py` (kod Nexus Mail w `nexus-mail/`) |
| Specyfikacja przechodzi lint | `spectral lint openapi.yaml --fail-severity=warn` |

---

*Koniec dokumentu. Umowa skrzynek Nexus Home i Nexus Mail — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
