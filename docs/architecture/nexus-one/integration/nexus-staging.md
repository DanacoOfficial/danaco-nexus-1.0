<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/integration/nexus-staging.md -->
<!-- Responsibility:   Documents nexus-staging.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Usługi Danaco Nexus dla Nexus One na stagingu

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Usługi Danaco Nexus dla Nexus One na stagingu |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · tester · administrator usług |
| **Przeznaczenie** | Zbiera adresy, punkty i zasady dostępu usług Danaco Nexus i Nexus Home, z którymi Nexus One łączy się na stagingu. |
| **Zakres** | wystawca OIDC, punkty OAuth, zasoby z tokenem Bearer, usługi Nexus One na stagingu, token dostępu, usunięcie konta, konto bez planu płatnego |
| **Poza zakresem** | kontrakt punktów — repozytorium Nexus (`docs/architecture/nexus/integrations/nexus-one.md`); stos usług — [Stos etapu i wydania](../../../../tools/nexus-one-stack/README.md) |
| **Dokument nadrzędny** | [Integracje Nexus One z innymi aplikacjami](README.md) |
| **Dokumenty powiązane** | [Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) · [Stos etapu i wydania](../../../../tools/nexus-one-stack/README.md) |
| **Źródła normatywne** | kontrakt Nexusa (`docs/architecture/nexus/integrations/nexus-one.md`) · `apps/nexus-one-browser/build/args/staging.gni` · ustawienia etapu staging w katalogu `DANACO_NEXUS_1_STACK_SETTINGS_DIR` (konfiguracja serwera) |
| **Zasada nadrzędna** | Wystawcą tożsamości jest Nexus Home pod adresem `https://test.danaco-nexus.pl` na stagingu i `https://danaco-nexus.pl` na production. |

---

## Spis treści

1. [Stan z 2026-10-01 z uzupełnieniami do 2026-10-12](#1-stan-z-2026-10-01-z-uzupełnieniami-do-2026-10-12)

---

## 1. Stan z 2026-10-01 z uzupełnieniami do 2026-10-12

Źródłem są wiadomość zespołu Danaco Nexus z 2026-10-01 i kontrakt `docs/architecture/nexus/integrations/nexus-one.md` repozytorium Nexusa. Od 2026-10-07 dostawcą
OIDC pod tymi samymi adresami jest Nexus Home ([Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)).

| Element | Wartość |
|---|---|
| Wystawca (`iss`) | `https://test.danaco-nexus.pl` (staging) |
| Odkrywanie i JWKS | `/.well-known/openid-configuration` i `/.well-known/jwks.json` (ES256), bez hasła Basic |
| OAuth | `/oauth/authorize` (PKCE S256), `/oauth/token`, `/oauth/userinfo`, `/oauth/revoke`, `/oauth/end-session`, bez hasła Basic |
| Powrót klientów | `nexus-one-desktop` do `/oauth/nexus-one/callback`; `nexus-one-android` do `/oauth/nexus-one/android` |
| Zasoby z tokenem Bearer (bez hasła Basic) | `GET /api/nexus-one/permissions`; `/api/conversations*`; `/api/runs/{id}` i `/api/runs/{id}/events` (SSE: `run.started`, `text.delta`, `run.completed`); `/api/cloud/*` |
| Pozostałe `/api/*` | wymagają hasła stagingu |
| Usługi Nexus One na stagingu (od 2026-10-07) | `/nexus-one2/konto/*` na `127.0.0.1:8980`, `/nexus-one2/sync/*` na `8981`, `/nexus-one2/update/*` na `8982` (stos `nexus-one@staging`, bez hasła Basic, bez kompresji; `/internal/*` zwraca 404); dawny tor `/nexus-one/*` (porty 8970 i 8971) usunięto, a serwer Caddy zwraca 404 |
| Token dostępu | `aud` równe `["nexus-api","nexus-one-sync"]`, ważność 15 minut; z `resource=nexus-one-sync` `aud` równe `nexus-one-sync` i `scope` równy `nexus.sync` |
| Usunięcie konta | Home woła `POST http://127.0.0.1:8981/wewnetrzne/konta/<sub>/usun` z nagłówkiem `X-Nexus-One-Sekret` ([Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md)) |
| Konto bez planu płatnego | `nexus_active=false` i odpowiedź 402 `{"kod":"wymagana_usluga_nexus"}` na rozmowach i w plikach |
| Pliki na stagingu | `/api/cloud/*` zwraca 502 (staging bez podpiętej chmury) |

Baza Sync przedsionka to PostgreSQL stosu (`nexus-one/przedsionek/postgres`); dawna baza `nexus_one_sync_test` w klastrze Nexusa należała do usuniętego toru 8970.

---

*Koniec dokumentu. Usługi Danaco Nexus dla Nexus One na stagingu — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
