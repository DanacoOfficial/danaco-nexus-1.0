<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/research/competitors.md -->
<!-- Responsibility:   Documents competitors.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Analiza konkurencji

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
| **Tytuł** | Analiza konkurencji |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Porównuje funkcje Nexus Mail z produktami konkurencyjnymi i wskazuje luki, które Nexus Mail wypełnia. |
| **Zakres** | macierz funkcji, mocne i słabe strony konkurentów, luki |
| **Poza zakresem** | ceny i warunki handlowe konkurentów |
| **Dokument nadrzędny** | [Badania](README.md) |
| **Dokumenty powiązane** | [Wymagania produktowe](../prd.md) · [Architektura](../architecture/README.md) · [Badania](README.md) |
| **Źródła normatywne** | dokumentacja publiczna produktów, cenniki, specyfikacje protokołów (stan wiedzy 2026) |
| **Zasada nadrzędna** | Ocena konkurentów opiera się na publicznie dostępnej dokumentacji z 2026 roku. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Macierz funkcji](#2-macierz-funkcji)
3. [Mocne i słabe strony](#3-mocne-i-słabe-strony)
4. [Luki, które wypełnia Nexus Mail](#4-luki-które-wypełnia-nexus-mail)

---

## 1. Przeznaczenie

Stan wiedzy: 2026. Źródła: dokumentacja publiczna produktów, cenniki, specyfikacje protokołów.
Legenda: ● pełne · ◐ częściowe / płatne / przez dodatek · ○ brak.

---

## 2. Macierz funkcji

| Funkcja | Outlook + Exchange Online (M365) | Gmail + Workspace | Proton Mail | Fastmail | Zoho Mail | Thunderbird | Spark | **Nexus Mail** |
|---|---|---|---|---|---|---|---|---|
| Własna domena | ● | ● | ◐ (płatne) | ● | ● | n/d (klient) | n/d | ● (kreator DNS, weryfikacja) |
| IMAP / POP3 dla innych klientów | ● / ● | ● / ● | ◐ (Bridge) | ● / ● | ● / ● | klient | klient | ● / ● |
| JMAP | ○ | ○ | ○ | ● (autor standardu) | ○ | ○ | ○ | ● (klienci Nexus) |
| CalDAV / CardDAV | ○ (EWS/Graph) | ● / ◐ | ○ | ● / ● | ● / ● | ● | ○ | ● / ● |
| Kalendarz, zadania, kontakty, notatki | ● ● ● ● (OneNote) | ● ● ● ◐ (Keep) | ● ○ ● ○ | ● ○ ● ● | ● ● ● ● | ● ● ● ○ | ◐ ○ ○ ○ | ● ● ● ● |
| Reguły po stronie serwera | ● | ● (filtry) | ● (Sieve) | ● (Sieve) | ● | ○ (lokalne) | ○ | ● (Sieve, edytor) |
| Cofnięcie i planowanie wysyłki | ● / ● | ● / ● | ● / ● | ● / ● | ● / ● | ○ / ◐ | ● / ● | ● / ● (w kolejce serwera) |
| Wyszukiwanie z operatorami | ● | ● | ◐ (lokalne indeksy) | ● | ● | ● | ◐ | ● |
| Tryb offline web | ◐ | ● | ○ | ○ | ○ | n/d | n/d | ● (IndexedDB + kolejka) |
| Szyfrowanie E2E | ◐ (S/MIME, OME) | ◐ (S/MIME, CSE w Enterprise) | ● (OpenPGP) | ○ | ◐ | ● (OpenPGP) | ○ | ◐ (ADR-0011: OpenPGP/S/MIME) |
| Passkeys / MFA | ● / ● | ● / ● | ● / ● | ● / ● | ● / ● | n/d | ◐ | konto Nexus Home (MFA i passkeys należą do Home) |
| Asystent AI | ● (Copilot, płatny) | ● (Gemini) | ◐ (Scribe, lokalny model) | ○ | ● (Zia) | ○ | ● | ● (asystent Nexusa) |
| Wielokontowość w kliencie | ● | ◐ (Gmailify, wygaszane) | ○ | ◐ | ◐ | ● | ● | ● (Nexus, IMAP, Gmail, Microsoft 365 także w webmailu — ADR-0070; Exchange kontraktowo) |
| Panel admina z RBAC i audytem | ● | ● | ● | ◐ | ● | n/d | n/d | ● |
| Ślad wiadomości (message trace) | ● | ● (Email Log Search) | ○ | ◐ | ● | n/d | n/d | ● |
| Samodzielny hosting | ◐ (Exchange SE) | ○ | ○ | ○ | ○ | n/d | n/d | ● (Compose) |
| Otwarte standardy klienta | ◐ | ◐ | ◐ | ● | ◐ | ● | ◐ | ● |

---

## 3. Mocne i słabe strony

| Produkt | Mocne strony | Słabe strony / luki |
|---|---|---|
| Outlook + Exchange Online | ekosystem Office, polityki zgodności, Teams, dojrzały panel | ciężki klient, EWS wygaszane w Exchange Online (2026), Copilot płatny i związany z chmurą Microsoft |
| Gmail + Workspace | najlepsze wyszukiwanie i antyspam, offline w przeglądarce | brak JMAP/CardDAV dla wszystkich, prywatność (model reklamowy w wersji darmowej), zamknięty ekosystem |
| Proton Mail | E2E domyślnie, prywatność | IMAP tylko przez Bridge, ograniczone wyszukiwanie po stronie serwera, słabsze kalendarze i zadania |
| Fastmail | JMAP, szybkość, standardy (Sieve, CalDAV) | brak AI, brak E2E, brak samodzielnego hostingu |
| Zoho Mail | cena, pakiet biurowy, AI | interfejs mniej dopracowany, integracje poza Zoho słabsze |
| Thunderbird | wolny klient, OpenPGP | brak własnego serwera i usług, synchronizacja między urządzeniami zależna od serwera |
| Spark | wygodny klient wielokontowy, AI | dane przechodzą przez serwery Readdle, brak serwera poczty |

---

## 4. Luki, które wypełnia Nexus Mail

1. **Asystent AI z kontrolą danych** — asystent Nexusa tylko na jawne żądanie (rozmowa zapisuje się w wiedzy i pamięci konta jak w Nexusie),
   treść poczty jako dane z ochroną przed prompt injection, akcje wyłącznie po potwierdzeniu.
2. **Otwarte standardy od serwera po klienta** — JMAP dla klientów Nexus, a IMAP/POP3/CalDAV/CardDAV/
   ManageSieve dla wszystkich innych, bez „mostów” i płatnych progów.
3. **Samodzielny hosting na poziomie SaaS** — konfiguracja serwera jako kod, Compose, wydania z kontrolą
   lokalną, monitoring — rzadkie w otwartych rozwiązaniach (kopie zapasowe i Helm/Terraform nie wchodzą w zakres: ADR-0034).
4. **Samoobsługa i administracja w jednym** — Account Center (skrzynki, aliasy, grupy, domeny
   z kreatorem DNS) i portal z RBAC, audytem oraz śladem wiadomości.
5. **Offline w przeglądarce** — replika IndexedDB z kolejką zmian, jak Gmail, w otwartym produkcie.

---

*Koniec dokumentu. Analiza konkurencji — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
