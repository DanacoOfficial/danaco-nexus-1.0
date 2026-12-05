<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0044-protection-open-threat-lists.md -->
<!-- Responsibility:   Documents 0044-protection-open-threat-lists.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń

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
| **Tytuł** | Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) |
| **Odbiorcy** | deweloper · administrator usług · użytkownik |
| **Przeznaczenie** | Ustala ochronę przed niebezpiecznymi stronami opartą na otwartych listach zagrożeń scalanych przez serwer aktualizacji zamiast Google Safe Browsing. |
| **Zakres** | źródła list, scalanie i wystawianie listy, zachowanie przeglądarki, ustawienia, Google Safe Browsing jako wybór użytkownika |
| **Poza zakresem** | strona ostrzeżenia — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md); eksploatacja serwera — [Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Brak kluczy Google API i usług Google](0010-no-google-services.md) · [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) · [Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md) |
| **Źródła normatywne** | `przegladarka/browser/protection/` · `przegladarka/browser/ui/protection/nexus_protection.cc` · `infrastruktura/update-server/src/` (`update-threats`, `GET /protection/hosts.txt`) |
| **Zasada nadrzędna** | Żaden adres odwiedzanej strony nie opuszcza urządzenia; przeglądarka porównuje host z pobraną listą. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

[Brak kluczy Google API i usług Google](0010-no-google-services.md) wyłącza Google Safe Browsing. Właściciel
([Decyzje właściciela z 30.09.2026](0040-owner-decisions.md)) zdecydował: domyślnie otwarte listy zagrożeń, Google
Safe Browsing jako wybór użytkownika. Makieta okna pokazuje w pasku adresu stan „Ochrona aktywna”.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Źródła | URLhaus (abuse.ch, licencja CC0: hosty rozsyłające złośliwe oprogramowanie; od 5.11.2026 plik hostów z projektu malware-filter `urlhaus-filter-hosts-online.txt`, bo własne pliki abuse.ch odpowiadają HTTP 410 albo wymagają `Auth-Key`) i Phishing.Database (MIT: aktywne domeny phishingowe); źródło, które nie odpowiada, jest pomijane z ostrzeżeniem, a aktualizacja nie udaje się dopiero wtedy, gdy nie odpowiada żadne |
| Serwer | serwer aktualizacji scala źródła raz na dobę (`update-threats`) w jedną listę hostów i wystawia ją pod `GET /protection/hosts.txt` (ETag, pamięć podręczna 1 godzina); wpisy obejmujące całą platformę współdzieloną (`github.io`, `google.com`) są pomijane |
| Przeglądarka | `NexusProtectionService` wczytuje zapisaną listę z katalogu danych (`Nexus Protection/hosts.txt`) i pobiera nową przy starcie oraz co 24 godziny (adres: serwer aktualizacji i `/protection/hosts.txt`, przełącznik `--nexus-protection-list-url`); pusta lub uszkodzona lista nie zastępuje poprzedniej; `NexusProtectionThrottle` blokuje host z listy i jego subdomeny stroną ostrzeżenia Nexus (`ERR_BLOCKED_BY_CLIENT`) |
| Prywatność | żaden adres odwiedzanej strony nie opuszcza urządzenia |
| Ustawienia | przełącznik „Blokuj strony z otwartych list zagrożeń” (domyślnie włączony, `nexus.protection.enabled`) i stan listy (liczba hostów, data pobrania) |
| Google Safe Browsing | wybór użytkownika, wymaga klucza API Google przypisanego do Nexus One, o którym decyduje właściciel ([Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md)); do tego czasu niedostępny w ustawieniach |

---

## 3. Konsekwencje

- Ochrona działa na poziomie hosta (bez sprawdzania pełnych adresów URL), więc jest mniej dokładna niż Safe Browsing dla stron
  na platformach współdzielonych.
- Testy: `ThreatListTest` (parsowanie, subdomeny), `ProtectionBlocksListedHosts` (blokada, wyłączenie) i testy serwera (`threats.test.ts`).

---

*Koniec dokumentu. Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
