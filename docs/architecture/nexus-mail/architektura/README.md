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
| **Poza zakresem** | schematy tabel — [Model danych](dane.md); diagramy sekwencji — [Sekwencje](sequences.md); diagramy kontekstu — [C4](c4.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](../README.md) |
| **Dokumenty powiązane** | [Model danych](dane.md) · [Sekwencje](sequences.md) · [C4](c4.md) · [Wymagania produktowe](../prd.md) · [API](../api.md) |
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
┌───────────────┐  OIDC, /api/dostep ┌─────┴──────┐  │   │   │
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
| Stalwart 0.16.24 | `serwer/stalwart` (plan jako kod) | wszystkie protokoły poczty, kalendarza i kontaktów; antyspam; DKIM, SPF, DMARC, ARC | [ADR-0001](../../../adr/nexus-mail/0001-serwer-pocztowy-stalwart.md), [ADR-0002](../../../adr/nexus-mail/0002-protokoly-klientow-jmap.md), [ADR-0003](../../../adr/nexus-mail/0003-reguly-sieve.md) |
| generator planu, `stalwart-init` | `serwer/packages/stalwart-plan`, `serwer/docker` | konfiguracja serwera jako kod, nakładana w trybie recovery | [ADR-0026](../../../adr/nexus-mail/0026-wdrozenie-compose.md), [ADR-0036](../../../adr/nexus-mail/0036-plan-hosta-z-jednego-generatora.md) |
| control-plane | `serwer/apps/control-plane` | domeny i kreator DNS, skrzynki, aliasy, ślad wiadomości, organizacje, tokeny serwera poczty (`/mail-tokens`), trasy dla Nexus Home (skrzynka przy rejestracji, zdarzenia konta) | [ADR-0019](../../../adr/nexus-mail/0019-slad-wiadomosci-i-organizacje.md), [ADR-0031](../../../adr/nexus-mail/0031-konta-nexus-home.md), [ADR-0100](../../../adr/nexus-mail/0100-skrzynka-osobista-zaklada-home.md), [ADR-0102](../../../adr/nexus-mail/0102-usuniecie-konta-home.md) |
| Nexus Home (poza Nexus Mail) | repozytorium Nexus Home | konta, logowanie OIDC, drugi składnik, urządzenia, plany, rejestracja | [ADR-0031](../../../adr/nexus-mail/0031-konta-nexus-home.md) |
| assistant | `asystent/apps` | proxy do asystenta Nexusa: weryfikacja tokenu Home, limity żądań, treść poczty jako dane, filtr akcji | [ADR-0012](../../../adr/nexus-mail/0012-nazwa-asystenta.md), [ADR-0073](../../../adr/nexus-mail/0073-asystent-wylacznie-przez-asystenta-nexusa.md) |
| admin-api i portal | `administracja/apps/admin-api`, `aplikacja/apps/admin` | cztery role, 22 operacje, audyt | [ADR-0025](../../../adr/nexus-mail/0025-panel-administratora-rbac.md) |
| webmail i Account Center | `aplikacja/apps/web`, `aplikacja/apps/account-center` | Next.js z BFF: tokeny tylko na serwerze, sesje szyfrowane w Valkey | [ADR-0007](../../../adr/nexus-mail/0007-monorepo-web.md), [ADR-0020](../../../adr/nexus-mail/0020-renderowanie-html.md), [ADR-0021](../../../adr/nexus-mail/0021-uwierzytelnianie-klientow-web.md) |
| komputer i telefon | `aplikacja/apps/desktop`, `aplikacja/apps/mobile` | Tauri 2 (okno webmaila, powiadomienia), Expo (PKCE, magazyn kluczy systemu) | [ADR-0005](../../../adr/nexus-mail/0005-desktop-tauri.md), [ADR-0006](../../../adr/nexus-mail/0006-mobile-react-native.md) |
| wspólne pakiety | `aplikacja/packages` | klient JMAP, domena, synchronizacja, system projektowy (4 motywy), teksty, znak | [ADR-0009](../../../adr/nexus-mail/0009-design-system.md), [ADR-0017](../../../adr/nexus-mail/0017-kontrakty-api.md) |
| wdrożenie | `infrastruktura` | Docker Compose, stos etapów na danaco-nexus, monitoring, lokalna kontrola wydań; bez Helm, Terraform i kopii zapasowych | [ADR-0026](../../../adr/nexus-mail/0026-wdrozenie-compose.md), [ADR-0032](../../../adr/nexus-mail/0032-jeden-adres-i-serwer-poczty-hosta.md), [ADR-0034](../../../adr/nexus-mail/0034-bez-helm-terraform-i-kopii.md), [ADR-0038](../../../adr/nexus-mail/0038-kontrola-lokalna-zamiast-ci.md) |

---

## 2. Uwierzytelnianie i autoryzacja

| Zagadnienie | Rozwiązanie |
|---|---|
| Dostawca tożsamości | jeden: Nexus Home (OIDC, PKCE); klienci Nexus Mail dostają token dla odbiorcy `nexus-mail` (zakres `nexus.mail`), który przyjmują control-plane (`/v1/me`), asystent i admin-api |
| Dostęp do Stalwarta | krótki token serwera poczty wydany przez control-plane za token Home (`POST /v1/me/mail-token`; `email` to skrzynka logowania); katalog OIDC Stalwarta wskazuje `/mail-tokens` |
| Aplikacje web | tokeny nie trafiają do przeglądarki: BFF, ciasteczko sesji `__Host-`, sesja AES-256-GCM w Valkey |
| Aplikacje natywne | PKCE i bezpieczny magazyn systemu |
| Usługi między sobą | tokeny usługowe control-plane; Nexus Home — klucz aplikacji `nexus-mail` (`/api/dostep/konta/{sub}`); Stalwart — klucz API tworzony przez `stalwart-init` |
| Nexus Home wobec control-plane | token usługowy trasy skrzynki (`HOME_SERVICE_TOKENS`) i osobny sekret zdarzeń konta (`HOME_EVENT_SECRETS`); trasy tylko po pętli zwrotnej |
| Portal administratora | rola sprawdzana w admin-api wobec organizacji celu, wziętej z danych celu, nie z żądania |

---

## 3. Przepływy

| Przepływ | Przebieg |
|---|---|
| Przyjęcie poczty | MX → Stalwart (SPF, DKIM, DMARC, reguły antyspamowe, milter ClamAV) → Sieve użytkownika → skrzynka; webhook do control-plane zapisuje ślad (bez treści) |
| Wysyłka | klient (JMAP `EmailSubmission` albo SMTP 587/465) → podpis DKIM (RSA i Ed25519) → doręczenie do MX odbiorcy; wobec STARTTLS, MTA-STS i DANE odbiorcy działa domyślne zachowanie Stalwarta; bez limitów ilości poczty zależnych od planu |
| Rejestracja | konto w Nexus Home (także z aplikacji Nexus Mail) → Home woła control-plane → skrzynka `<login>@nexus.mail.pl` → logowanie kontem Home do webmaila |
| Usunięcie konta | Home wysyła zdarzenie `konto_usuniete` → control-plane usuwa skrzynkę i dane konta od razu; skrzynka pod blokadą prawną zostaje (odpowiedź 409, [ADR-0110](../../../adr/nexus-mail/0110-blokada-prawna-przy-usunieciu-konta.md)), reszta konta znika od razu, a Home ponawia zdarzenie, aż administrator zdejmie blokadę i skrzynka zniknie |
| Czas rzeczywisty | JMAP push (EventSource) do webmaila i desktopu |

Diagramy sekwencji: [sekwencje](sequences.md).

---

## 4. Dane

Schematy tabel: [model danych](dane.md).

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
| Kopie zapasowe | produkcja ich nie ma ([ADR-0034](../../../adr/nexus-mail/0034-bez-helm-terraform-i-kopii.md)); usunięcie skrzynki lub konta jest nieodwracalne |
| Szyfrowanie dysku | dysk serwera nie jest szyfrowany; poczta jest szyfrowana na życzenie osoby jej kluczem ([ADR-0082](../../../adr/nexus-mail/0082-szyfrowanie-poczty-na-zyczenie-osoby.md)) |
| Limity poczty | brak limitów wysyłania, odbierania i korzystania ze skrzynki zależnych od planu; zostają zabezpieczenia API i limity protokołu ([ADR-0101](../../../adr/nexus-mail/0101-poczta-bez-limitow-planu.md)) |
| Wdrożenie | Docker Compose i skrypty wydań; bez Helm, Terraform i GitHub Actions |

---

*Koniec dokumentu. Architektura — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
