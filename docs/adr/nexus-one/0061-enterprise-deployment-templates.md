<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0061-enterprise-deployment-templates.md -->
<!-- Responsibility:   Documents 0061-enterprise-deployment-templates.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Szablony zasad i instalator MSI dla administratorów IT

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
| **Tytuł** | Szablony zasad i instalator MSI dla administratorów IT |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w zakresie kluczy i aktualizatora ([Własny klucz zasad Windows](0075-own-windows-policy-key.md), [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md)); generator wykonany, MSI przygotowany i niezbudowane |
| **Odbiorcy** | administrator IT · deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Ustala szablony zasad (ADMX, ADML, rejestr, profil macOS, JSON Linuksa) generowane z katalogu zasad Nexusa oraz instalator MSI dla organizacji. |
| **Zakres** | źródło listy zasad, klucze zasad na platformach, instalator MSI, wersja MSI, kody wyjścia instalatora przeglądarki |
| **Poza zakresem** | instalator PKG dla macOS — poza zakresem tego etapu; wdrożenie krok po kroku — [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Własny klucz zasad Windows](0075-own-windows-policy-key.md) · [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md) · [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) |
| **Źródła normatywne** | `przegladarka/scripts/generate-policy-templates.py` · `przegladarka/windows-msi/nexus-one.wxs` · `przegladarka/windows-msi/build-msi.ps1` · `przegladarka/patches/090-profiles.patch` |
| **Zasada nadrzędna** | Zasady komputera mają pierwszeństwo przed zasadami z konta Nexus (zakres użytkownika). |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Rozstrzygnięcie pytania o aktualizator](#3-rozstrzygnięcie-pytania-o-aktualizator)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Wymagania produktu obiecują administratorowi IT zasady GPO i ADMX, plist i JSON oraz wdrożenie MSI i PKG. Istniały tylko pliki JSON
Linuksa (`/etc/nexus-one/policies`, łatka `090-profiles.patch`); dla Windowsa i macOS nie było szablonów ani instalatora.

---

## 2. Decyzja

| Numer | Obszar | Rozstrzygnięcie |
|---|---|---|
| 1 | Źródło listy zasad | katalog Nexusa (`GET /api/nexus-one/directory-rules`); z niego `scripts/generate-policy-templates.py` generuje ADMX z ADML (`pl-PL` i `en-US`), plik `.reg`, profil macOS `.mobileconfig` i JSON Linuksa; lista obejmuje zasady, które organizacja ustawia też w panelu konta; zasady komputera mogą być dowolnymi zasadami Chromium, a administrator dopisuje własny wpis ręcznie |
| 2 | Klucze | Windows `Software\Policies\Danaco\NexusOne` ([Własny klucz zasad Windows](0075-own-windows-policy-key.md); wcześniej `Software\Policies\Chromium`), macOS domena `app.nexus-one.NexusOne` (`MAC_BUNDLE_ID` z `BRANDING`), Linux `/etc/nexus-one/policies/managed` (łatka `090`); zakres komputera wygrywa z zasadami z konta Nexus |
| 3 | MSI | pakiet WiX 4 osadza `mini_installer.exe` i uruchamia go dla komputera, jak instalator korporacyjny Chromium w opakowaniu MSI; wersja MSI to `MAJOR.(PATCH-1000).BUILD`, bo MSI pomija czwarte pole wersji; aktualizacje po instalacji prowadzi aktualizator ([Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md)); `UpgradeCode` jest stały |
| 4 | PKG dla macOS | poza tym etapem (budowa i notaryzacja na maszynie macOS, [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md)); profil `.mobileconfig` jest gotowy do wdrożenia przez MDM niezależnie od sposobu instalacji |
| 5 | Kody wyjścia instalatora przeglądarki w MSI | akcja niestandardowa uruchamiająca `mini_installer.exe` uznaje za błąd każdy kod inny niż 0, a instalator kończy się też kodem 4 (zainstalowana nowsza wersja), 1 (naprawa) i 2 (aktualizacja), które są wynikami prawidłowymi; Windows Installer nie mapuje kodów ani nie porównuje wersji w warunkach, więc pakiet ma dwie akcje: na czystym komputerze wynik jest sprawdzany (kod inny niż 0 przerywa instalację), a na komputerze z już zainstalowaną przeglądarką (klucz odinstalowania) wynik jest ignorowany |

---

## 3. Rozstrzygnięcie pytania o aktualizator

Właściciel zdecydował (2026-10-12), że MSI instaluje też Nexus One Updater, wyłączalny parametrem `INSTALL_UPDATER=0` i zasadą grupy
([Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md)). Wariant pakietu Burn z mapowaniem kodów wyjścia odrzucono;
punkt 5 obowiązuje dla instalatora przeglądarki.

---

## 4. Konsekwencje

- Szablonów i MSI nie sprawdzono na Windowsie ani macOS: generator uruchomiono na przykładowym katalogu, MSI nie jest zbudowany,
  a `nexus://policy` po zbudowaniu pokaże, czy zasady z rejestru są czytane z `Software\Policies\Danaco\NexusOne`.
- Podpis Authenticode jest potrzebny do instalacji bez ostrzeżenia SmartScreen (Blokady).
- Nazwa klucza odinstalowania (`Uninstall\Nexus One`) wynika z `base_app_name` łatki `120-windows-install-identity.patch` i wymaga potwierdzenia
  na pierwszej instalacji.

---

*Koniec dokumentu. Szablony zasad i instalator MSI dla administratorów IT — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
