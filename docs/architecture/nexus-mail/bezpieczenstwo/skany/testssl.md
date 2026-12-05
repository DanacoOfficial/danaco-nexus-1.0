# Nexus Mail — Skan testssl.sh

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
| **Tytuł** | Skan testssl.sh |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu TLS listenerów Stalwarta z 2026-09-30. |
| **Zakres** | protokoły i szyfry, certyfikat środowiska testowego, nagłówki HTTP |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | surowe wyniki poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Protokoły i szyfry (produkt)](#2-protokoły-i-szyfry-produkt)
3. [Certyfikat (środowisko testowe)](#3-certyfikat-środowisko-testowe)
4. [Nagłówki HTTP (12443)](#4-nagłówki-http-12443)

---

## 1. Przeznaczenie

Cel: stos deweloperski na 127.0.0.1 — submission z niejawnym TLS (12465), IMAPS (12993), HTTPS JMAP/DAV
(12443). Certyfikat stosu deweloperskiego jest samopodpisany (`serwer/.run/tls`), więc
znaleziska certyfikatu są artefaktem środowiska testowego, a nie produktu. Surowe wyniki:
`logs/security/testssl-*.json`, próg `--severity MEDIUM`.

---

## 2. Protokoły i szyfry (produkt)

Na żadnym porcie brak znalezisk MEDIUM/HIGH/CRITICAL dotyczących protokołów, zestawów szyfrów,
wymiany kluczy ani znanych podatności (Heartbleed, ROBOT, CCS, renegocjacja, POODLE, BEAST, LUCKY13,
SWEET32, FREAK, DROWN, LOGJAM, TICKETBLEED).

---

## 3. Certyfikat (środowisko testowe)

| Port | Znaleziska | Przyczyna |
|---|---|---|
| 12465, 12993, 12443 | CRITICAL `cert_chain_of_trust`, HIGH `cert_revocation`, MEDIUM `cert_extlifeSpan`, MEDIUM `overall_grade` | certyfikat samopodpisany bez OCSP/CRL, z długim okresem ważności; ocena ogólna obniżona przez certyfikat |

Na production certyfikaty wydaje ACME (Stalwart, Caddy) — lista kontrolna wdrożenia obejmuje
powtórzenie testu na nazwach publicznych.

---

## 4. Nagłówki HTTP (12443)

MEDIUM `security_headers`: odpowiedzi HTTPS Stalwarta nie mają HSTS i nagłówków ochronnych. Przeglądarki nie
łączą się ze Stalwartem bezpośrednio — webmail używa JMAP przez BFF (ADR-0021), a publiczne `mail.*`
stoi za brzegiem (Caddy), który dodaje HSTS i nagłówki. Konfigurację brzegu platformy sprawdzi ten sam test.

Wynik: zero High/Critical dotyczących produktu.

---

*Koniec dokumentu. Skan testssl.sh — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
