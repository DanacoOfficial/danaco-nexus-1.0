<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/architecture/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Architektura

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
| **Tytuł** | Architektura |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Opisuje składniki Nexus Mail, ich połączenia, uwierzytelnianie, przepływy danych i granice rozwiązania w bieżącym wydaniu. |
| **Zakres** | składniki i porty, uwierzytelnianie, przepływy, magazyny danych, granice rozwiązania |
| **Poza zakresem** | schematy tabel — [Model danych](data.md); diagramy sekwencji — [Sekwencje](sequences.md); diagramy kontekstu — [C4](c4.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](../README.md) |
| **Dokumenty powiązane** | [Model danych](data.md) · [Sekwencje](sequences.md) · [C4](c4.md) · [Wymagania produktowe](../prd.md) · [API](../api.md) |
| **Źródła normatywne** | kod w `serwer/`, `asystent/`, `administracja/`, `aplikacja/`, `infrastruktura/` · [Rejestr decyzji](../../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Gdy opis i kod różnią się, rozstrzyga kod, a opis poprawia się razem z nim. |

---

## Spis treści

1. [Składniki](#1-składniki)
   - [1.1 Wykaz składników](#11-wykaz-składników)
2. [Uwierzytelnianie i autoryzacja](#2-uwierzytelnianie-i-autoryzacja)
3. [Przepływy](#3-przepływy)
4. [Dane](#4-dane)
5. [Granice rozwiązania](#5-granice-rozwiązania)

---

## 1. Składniki

Diagram pokazuje składniki Nexus Mail, ich połączenia i porty.

```
             Internet (SMTP 25/465/587, IMAP 993, POP3 995, ManageSieve 4190, HTTPS 443)
                 │                                         │
          ┌──────┴───────┐                       ┌─────────┴──────────┐
          │   Stalwart   │◄──── JMAP / DAV ──────│  Caddy (serwer TLS) │
          │   0.16.24    │                       └─┬───┬───┬───┬──────┘
          │ SMTP IMAP    │   milter    ┌───────┐   │   │   │   │
          │ POP3 JMAP    │────────────►│ clamd │   │   │   │   │
          │ CalDAV/Card  │             └───────┘   │   │   │   │
          │ DAV, Sieve   │──webhook (ślad)──┐      │   │   │   │
          └──────▲───────┘                  ▼      │   │   │   │
                 │ API zarządzania   ┌──────────────┐  │   │   │
                 └───────────────────│ control-plane│◄─┼───┼───┤  domeny, skrzynki, DNS, ślad
                                     │  (NestJS)    │  │   │   │
                                     └──────▲───────┘  │   │   │
┌───────────────┐  OIDC, /api/access ┌─────┴──────┐  │   │   │
│ Nexus Home    │◄───────────────────│  admin-api  │◄─┼───┼───┤  role, audyt
│ (konta, OIDC, │                    └─────────────┘  │   │   │
│ MFA, plany)   │◄──────────── BFF: webmail (13100), Account Center (13101), portal (13102)
└───────────────┘                                    │
       │                     assistant (13003) ◄─────┘  proxy do asystenta Nexusa
  PostgreSQL · Valkey
```

Legenda: strzałka wskazuje kierunek wywołania; `BFF` to warstwa serwerowa aplikacji web, która trzyma tokeny
i sesje; liczby w nawiasach to porty usług w sieci Compose.

### 1.1 Wykaz składników

| Składnik | Katalog w repozytorium | Rola | Decyzje |
|---|---|---|---|
| Stalwart 0.16.24 | `tools/nexus-mail-server/stalwart` (plan jako kod) | wszystkie protokoły poczty, kalendarza i kontaktów; antyspam; DKIM, SPF, DMARC, ARC | [ADR-0001](../../../adr/nexus-mail/0001-server-mail-stalwart.md), [ADR-0002](../../../adr/nexus-mail/0002-protocols-clients-jmap.md), [ADR-0003](../../../adr/nexus-mail/0003-rules-sieve.md) |
| generator planu, `stalwart-init` | `packages/nexus-mail-stalwart-plan`, `tools/nexus-mail-server/docker` | konfiguracja serwera jako kod, nakładana w trybie recovery | [ADR-0026](../../../adr/nexus-mail/0026-deployment-compose.md), [ADR-0036](../../../adr/nexus-mail/0036-plan-host-with-one-generator.md) |
| control-plane | `services/nexus-mail-control-plane` | domeny i kreator DNS, skrzynki, aliasy, ślad wiadomości, organizacje, tokeny serwera poczty (`/mail-tokens`), trasy dla Nexus Home (skrzynka przy rejestracji, zdarzenia konta) | [ADR-0019](../../../adr/nexus-mail/0019-trace-messages-and-organizations.md), [ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md), [ADR-0100](../../../adr/nexus-mail/0100-mailbox-personal-creates-home.md), [ADR-0102](../../../adr/nexus-mail/0102-deletion-accounts-home.md) |
| Nexus Home (poza Nexus Mail) | repozytorium Nexus Home | konta, logowanie OIDC, drugi składnik, urządzenia, plany, rejestracja | [ADR-0031](../../../adr/nexus-mail/0031-accounts-nexus-home.md) |
| assistant | `asystent/apps` | proxy do asystenta Nexusa: weryfikacja tokenu Home, limity żądań, treść poczty jako dane, filtr akcji | [ADR-0012](../../../adr/nexus-mail/0012-name-assistant.md), [ADR-0073](../../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md) |
| admin-api i portal | `services/nexus-mail-admin-api`, `apps/nexus-mail-admin` | cztery role, 22 operacje, audyt | [ADR-0025](../../../adr/nexus-mail/0025-panel-admin-rbac.md) |
| webmail i Account Center | `apps/nexus-mail-web`, `apps/nexus-mail-account-center` | Next.js z BFF: tokeny tylko na serwerze, sesje szyfrowane w Valkey | [ADR-0007](../../../adr/nexus-mail/0007-monorepo-web.md), [ADR-0020](../../../adr/nexus-mail/0020-rendering-html.md), [ADR-0021](../../../adr/nexus-mail/0021-authentication-clients-web.md) |
| komputer i telefon | `apps/nexus-mail-desktop`, `apps/nexus-mail-mobile` | Tauri 2 (okno webmaila, powiadomienia), Expo (PKCE, magazyn kluczy systemu) | [ADR-0005](../../../adr/nexus-mail/0005-desktop-tauri.md), [ADR-0006](../../../adr/nexus-mail/0006-mobile-react-native.md) |
| wspólne pakiety | `aplikacja/packages` | klient JMAP, domena, synchronizacja, system projektowy (4 motywy), teksty, znak | [ADR-0009](../../../adr/nexus-mail/0009-design-system.md), [ADR-0017](../../../adr/nexus-mail/0017-contracts-api.md) |
| wdrożenie | `infrastruktura` | Docker Compose, stos etapów na serwerze produkcyjnym, monitoring, lokalna kontrola wydań; bez Helm, Terraform i kopii zapasowych | [ADR-0026](../../../adr/nexus-mail/0026-deployment-compose.md), [ADR-0032](../../../adr/nexus-mail/0032-one-address-and-server-mail-host.md), [ADR-0034](../../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md), [ADR-0038](../../../adr/nexus-mail/0038-check-local-instead-ci.md) |

---

## 2. Uwierzytelnianie i autoryzacja

| Zagadnienie | Rozwiązanie |
|---|---|
| Dostawca tożsamości | jeden: Nexus Home (OIDC, PKCE); klienci Nexus Mail dostają token dla odbiorcy `nexus-mail` (zakres `nexus.mail`), który przyjmują control-plane (`/v1/me`), asystent i admin-api |
| Dostęp do Stalwarta | krótki token serwera poczty wydany przez control-plane za token Home (`POST /v1/me/mail-token`; `email` to skrzynka logowania); katalog OIDC Stalwarta wskazuje `/mail-tokens` |
| Aplikacje web | tokeny nie trafiają do przeglądarki: BFF, ciasteczko sesji `__Host-`, sesja AES-256-GCM w Valkey |
| Aplikacje natywne | PKCE i bezpieczny magazyn systemu |
| Usługi między sobą | tokeny usługowe control-plane; Nexus Home — klucz aplikacji `nexus-mail` (`/api/access/accounts/{sub}`); Stalwart — klucz API tworzony przez `stalwart-init` |
| Nexus Home wobec control-plane | token usługowy trasy skrzynki (`HOME_SERVICE_TOKENS`) i osobny sekret zdarzeń konta (`HOME_EVENT_SECRETS`); trasy tylko po pętli zwrotnej |
| Portal administratora | rola sprawdzana w admin-api wobec organizacji celu, wziętej z danych celu, nie z żądania |

---

## 3. Przepływy

| Przepływ | Przebieg |
|---|---|
| Przyjęcie poczty | MX prowadzi do Stalwart (SPF, DKIM, DMARC, reguły antyspamowe, milter ClamAV) prowadzi do Sieve użytkownika prowadzi do skrzynka; webhook do control-plane zapisuje ślad (bez treści) |
| Wysyłka | klient (JMAP `EmailSubmission` albo SMTP 587/465) prowadzi do podpis DKIM (RSA i Ed25519) prowadzi do doręczenie do MX odbiorcy; wobec STARTTLS, MTA-STS i DANE odbiorcy działa domyślne zachowanie Stalwarta; bez limitów ilości poczty zależnych od planu |
| Rejestracja | konto w Nexus Home (także z aplikacji Nexus Mail) prowadzi do Home woła control-plane prowadzi do skrzynka `<login>@nexus.mail.pl` prowadzi do logowanie kontem Home do webmaila |
| Usunięcie konta | Home wysyła zdarzenie `konto_usuniete` prowadzi do control-plane usuwa skrzynkę i dane konta od razu; skrzynka pod blokadą prawną zostaje (odpowiedź 409, [ADR-0110](../../../adr/nexus-mail/0110-lock-legal-at-deletion-accounts.md)), reszta konta znika od razu, a Home ponawia zdarzenie, aż administrator zdejmie blokadę i skrzynka zniknie |
| Czas rzeczywisty | JMAP push (EventSource) do webmaila i desktopu |

Diagramy sekwencji: [sekwencje](sequences.md).

---

## 4. Dane

Schematy tabel: [model danych](data.md).

| Magazyn | Zawartość |
|---|---|
| RocksDB Stalwarta | poczta, kalendarze, kontakty, zadania, notatki, ustawienia serwera |
| PostgreSQL `control` | domeny, organizacje, skrzynki z właścicielem (`sub` Home), konta poczty, ślad wiadomości (retencja 30 dni), raporty DMARC i TLS-RPT, konta zewnętrzne, urządzenia push, zgody rezerwacji, klucze WKD, dziennik bezpieczeństwa serwera poczty |
| PostgreSQL `admin` | role portalu, audyt |
| Valkey | sesje BFF (szyfrowane), pamięć podręczna |

---

## 5. Granice rozwiązania

| Granica | Zapis |
|---|---|
| Kopie zapasowe | produkcja ich nie ma ([ADR-0034](../../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md)); usunięcie skrzynki lub konta jest nieodwracalne |
| Szyfrowanie dysku | dysk serwera nie jest szyfrowany; poczta jest szyfrowana na życzenie osoby jej kluczem ([ADR-0082](../../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)) |
| Limity poczty | brak limitów wysyłania, odbierania i korzystania ze skrzynki zależnych od planu; zostają zabezpieczenia API i limity protokołu ([ADR-0101](../../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| Wdrożenie | Docker Compose i skrypty wydań; bez Helm, Terraform i GitHub Actions |

---

*Koniec dokumentu. Architektura — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
