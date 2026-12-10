<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/api.md -->
<!-- Responsibility:   Documents api.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — API

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | API |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Wskazuje dokumenty API usług Nexus Mail, trasy płaszczyzny sterowania, trasy usługowe dla Nexus Home i wspólne zasady API. |
| **Zakres** | dokumenty OpenAPI, uwierzytelnianie usług, trasy poza kontami i domenami, trasy dla Nexus Home, błędy, wersjonowanie, zabezpieczenia przed nadużyciem |
| **Poza zakresem** | pełny wykaz tras — [README serwera](server-overview.md) i dokumenty OpenAPI; model danych — [Model danych](architecture/data.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Architektura](architecture/README.md) · [Model danych](architecture/data.md) · [Wymagania produktowe](prd.md) · Rejestr blokad |
| **Źródła normatywne** | pliki `openapi.json` usług · [README serwera](server-overview.md) · [Rejestr decyzji](../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Gdy opis i dokument OpenAPI różnią się, rozstrzyga dokument OpenAPI. |

---

## Spis treści

1. [Dokumenty API usług](#1-dokumenty-api-usług)
2. [Trasy płaszczyzny sterowania poza kontami i domenami](#2-trasy-płaszczyzny-sterowania-poza-kontami-i-domenami)
3. [Trasy usługowe dla Nexus Home](#3-trasy-usługowe-dla-nexus-home)
4. [Wspólne zasady](#4-wspólne-zasady)

---

## 1. Dokumenty API usług

Każda usługa z własnym API ma dokument OpenAPI 3.1 w repozytorium; zgodność z kodem sprawdzają testy `openapi.test.ts` usług w kroku `mail` kontroli `tools/run-tests.sh`.

| Usługa | Dokument | Pilnowanie zgodności | Uwierzytelnianie |
|---|---|---|---|
| Nexus Home (konta) | umowa kont w repozytorium platformy (`contracts/accounts/openapi.yaml`) | testy zgodności umowy | OIDC; `/api/access` tokenem konta albo kluczem aplikacji |
| control-plane (13002) | `services/nexus-mail-control-plane/openapi.json` | `pnpm openapi:check` | token usługi (`SERVICE_TOKENS`) z nagłówkiem `x-nexus-actor` albo token Nexus Home dla `nexus-mail` (`/v1/me`); `/mail-tokens` bez uwierzytelnienia (dokument wykrywania i klucze JWKS) |
| assistant (13003) | `services/nexus-mail-assistant/openapi.json` | test `openapi.test.ts` (trasy kontrolerów równe ścieżkom dokumentu) | token Nexus Home dla `nexus-mail` (klienci webmail i mobile) z zakresami `nexus.mail` i `nexus.assistant`; odpowiedzi pochodzą wyłącznie z asystenta Nexusa ([ADR-0073](../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)) |
| admin-api (13004) | `services/nexus-mail-admin-api/openapi.json` | test `openapi.test.ts` | token Nexus Home klienta `nexus-mail-admin` |
| Stalwart | JMAP (RFC 8620 i 8621, kalendarze, kontakty), CalDAV, CardDAV, IMAP, POP3, SMTP, ManageSieve | standardy | token serwera poczty z płaszczyzny sterowania (katalog OIDC) albo hasło aplikacji |

---

## 2. Trasy płaszczyzny sterowania poza kontami i domenami

| Obszar | Trasy | Decyzja |
|---|---|---|
| Raporty | `/v1/reports/*` (DMARC i TLS-RPT) | [ADR-0039](../../adr/nexus-mail/0039-reports-dmarc-and-tls-rpt.md) |
| Kolejka i monitoring | `/v1/queue`, `/v1/monitoring` | [ADR-0027](../../adr/nexus-mail/0027-observability.md) |
| Dokumenty domen klientów | `/.well-known/mta-sts.txt`, `/mail/config-v1.1.xml`, `/autodiscover/autodiscover.xml` | [ADR-0035](../../adr/nexus-mail/0035-mta-sts-and-autoconfiguration-domains-clients.md) |
| Wylogowanie z Home | `/v1/auth/backchannel-logout` | [ADR-0040](../../adr/nexus-mail/0040-logout-with-nexus-home.md) |
| Eksport skrzynki | `/v1/me/mailboxes/{id}/export` | [ADR-0041](../../adr/nexus-mail/0041-export-mailboxes.md) |
| Konta zewnętrzne osoby | `/v1/me/external-accounts`: możliwości, wykrywanie ustawień, dodanie z hasłem, logowanie OAuth `oauth/start`, `oauth/complete`, `oauth/cancel`, foldery, wiadomości, akcje, wysyłka, wspólna skrzynka `unified` | [ADR-0070](../../adr/nexus-mail/0070-accounts-external-in-plane-control.md) |
| Strony rezerwacji | `/v1/me/booking-grant`; token poczty strony `POST /v1/booking-grants/{sub}/mail-token` tokenem usługowym webmaila | [ADR-0076](../../adr/nexus-mail/0076-credential-pages-reservations.md) |
| Proxy obrazów i kalendarzy | `/v1/me/proxy/image`, `/v1/me/proxy/calendar-feed` | [ADR-0077](../../adr/nexus-mail/0077-proxy-images-and-calendars.md) |
| Klucze OpenPGP | `/v1/me/openpgp-keys`; katalog `/.well-known/openpgpkey/{domena}/hu/{skrót}` na hoście `openpgpkey.<domena>` | [ADR-0078](../../adr/nexus-mail/0078-catalog-keys-openpgp.md) |
| Aktualizacje aplikacji desktop | `/desktop-releases/{platforma}/{wersja}` | [ADR-0079](../../adr/nexus-mail/0079-route-updates-desktop.md) |
| Dziennik bezpieczeństwa | `GET /v1/security-events` (token usługi); w portalu `GET /v1/platform/security-events` | [ADR-0093](../../adr/nexus-mail/0093-log-security-server-mail.md) |
| Portal (admin-api) | wyszukiwanie konta Home po adresie e-mail `GET /v1/organizations/{org}/accounts/lookup?email=` (prawo `mailboxes.write`; `id` konta idzie do `…/users/{id}/mailboxes`; Home: `/api/access/search`); trasy `/v1/platform/*` (monitoring, audyt, kolejka, administratorzy platformy) | [ADR-0025](../../adr/nexus-mail/0025-panel-admin-rbac.md) |

Pełny wykaz tras: [README serwera](server-overview.md) i dokumenty OpenAPI.

---

## 3. Trasy usługowe dla Nexus Home

Trasy służą Nexus Home i są osiągalne tylko po pętli zwrotnej hosta; serwer Caddy platformy ich nie wystawia. Kontrakty: [ADR-0100](../../adr/nexus-mail/0100-mailbox-personal-creates-home.md),
[ADR-0102](../../adr/nexus-mail/0102-deletion-accounts-home.md), [ADR-0103](../../adr/nexus-mail/0103-data-over-plan-free.md).

| Trasa | Uwierzytelnianie | Ciało | Odpowiedzi |
|---|---|---|---|
| `POST /v1/service/accounts/{sub}/mailbox` | token z `HOME_SERVICE_TOKENS` | `{ nazwa, nazwa_wyswietlana? }` | 201 albo 200 `{ id, adres, sub }`; 409 `konto_ma_skrzynke`; 409 `adres_zajety`; 422 `nazwa_niezgodna`; 503 `serwer_poczty_niedostepny`; 401; 429 |
| `GET /v1/service/addresses/{nazwa}` | token z `HOME_SERVICE_TOKENS` | — | 200 `{ dostepny, powod }`; powód to kod reguły: `too-short`, `too-long`, `invalid-characters`, `invalid-dots`, `numeric-only`, `reserved`, `confusable`, `taken` |
| `DELETE /v1/service/accounts/{sub}` | token z `HOME_SERVICE_TOKENS` | — | 204 (powtórzenie też 204); 409 `legal-hold` (skrzynka pod blokadą zostaje, reszta konta jest usunięta); usuwa skrzynkę i dane konta, gdy Home nie zapisał konta; ten sam kod co zdarzenie `konto_usuniete` |
| `POST /internal/account-events` | nagłówek `X-Nexus-Sekret` z `HOME_EVENT_SECRETS` | `{ id, zdarzenie, sub, czas, plan_docelowy?, limity? }`; `zdarzenie` to `konto_usuniete` albo `dane_ponad_plan_do_usuniecia` | 200 `{ id, wykonano }`; 401; 409 `legal-hold` (skrzynka pod blokadą zostaje, reszta konta jest usunięta, Home ponawia; ADR-0110); 422 |

Osoba nie zakłada skrzynki osobistej w Nexus Mail: trasy `POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability` i `GET /v1/me/captcha` nie istnieją
([ADR-0104](../../adr/nexus-mail/0104-withdrawal-captchy-and-samoobslugi-mailboxes.md)).

---

## 4. Wspólne zasady

| Zasada | Zapis |
|---|---|
| Błędy | RFC 9457 (`application/problem+json`); `type` pod `https://docs.danaco-nexus.pl/nexus-mail/problems/<kod>`; bez tekstu z usług niższego poziomu i bez danych osobowych |
| Wersjonowanie | ścieżką (`/v1`); zmiany niekompatybilne tylko w nowej wersji |
| Zabezpieczenia przed nadużyciem | płaszczyzna sterowania, admin-api i asystent odpowiadają 429 `rate-limited` z nagłówkiem `Retry-After` i polem `retryAfterSeconds`: osoba 600 żądań na minutę, wymiana tokenu poczty 30 na minutę, odrzucone tokeny 60 na minutę na adres klienta, wykrywanie ustawień konta zewnętrznego 20 na minutę ([ADR-0081](../../adr/nexus-mail/0081-limits-pace-tasks-and-address-client.md)); BFF aplikacji web limituje logowanie i proxy na adres klienta; rejestracja i logowanie należą do Nexus Home |
| Poczta bez limitów planu | odpowiedzi skrzynek nie mają pola `probationUntil`; `quotaBytes` zawsze 0 (brak przydziału); nie ma tras `…/limits` ani `PUT /v1/mailboxes/{id}/quota` ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| Webhooki Stalwarta | podpis HMAC (`WEBHOOK_SECRET`), limit ciała 64 MB (własny odczyt trasy `/internal/webhooks/stalwart`; pozostałe trasy JSON: 8 MB) |
| Klienci | aplikacje web wołają te API z serwera (BFF, `packages/nexus-mail-bff`), JMAP przez `packages/nexus-mail-jmap-client` |

---

*Koniec dokumentu. API — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
