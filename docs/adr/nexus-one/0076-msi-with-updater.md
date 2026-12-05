<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0076-msi-with-updater.md -->
<!-- Responsibility:   Documents 0076-msi-with-updater.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Instalator MSI instaluje też Nexus One Updater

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
| **Tytuł** | Instalator MSI instaluje też Nexus One Updater |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 2026-10-12); MSI niezbudowany i niesprawdzony na Windowsie |
| **Odbiorcy** | administrator IT · wydawca przeglądarki |
| **Przeznaczenie** | Ustala, że instalator MSI instaluje przeglądarkę razem z aktualizatorem, który administrator wyłącza parametrem instalatora albo zasadą grupy. |
| **Zakres** | kolejność instalacji, parametr `INSTALL_UPDATER`, zasady grupy aktualizatora, odrzucony wariant, niesprawdzone elementy |
| **Poza zakresem** | pozostałe cechy MSI — [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) · [Własny klucz zasad Windows](0075-own-windows-policy-key.md) · [Instalator MSI](../../../apps/nexus-one-browser/windows-msi/README.md) |
| **Źródła normatywne** | `przegladarka/windows-msi/nexus-one.wxs` · `przegladarka/windows-msi/build-msi.ps1` · `przegladarka/scripts/generate-policy-templates.py` · kod Chromium Updater 156.0.8078.25 (`policy_manager.cc`, `win_constants.h`) |
| **Zasada nadrzędna** | Błąd instalacji aktualizatora przerywa MSI, żeby komputer nie został bez aktualizacji bez wiedzy administratora. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Decyzja [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) zostawiała pytanie, czy MSI ma instalować aktualizator
razem z przeglądarką. Właściciel zdecydował: tak, z możliwością wyłączenia zasadą grupy.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Instalacja | `windows-msi/nexus-one.wxs` osadza dodatkowo `UpdaterSetup.exe` (bez oznaczenia aplikacji; `build-msi.ps1 -InstalatorAktualizatora`) i uruchamia go po przeglądarce: `--install --system --silent`; kolejność ma znaczenie: aktualizator bez zarejestrowanej aplikacji sam się odinstalowuje, a przeglądarka rejestruje się w nim sama (`Clients\<identyfikator>`, łatka `180`) |
| Błąd | błąd instalacji aktualizatora przerywa MSI (`Return="check"`) |
| Wyłączenie przy wdrożeniu | parametr `INSTALL_UPDATER=0` |
| Wyłączenie po instalacji | zasada grupy aktualizatora `Software\Policies\Danaco\Update`: `Update{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}` (0 wyłączone, 1 włączone, 2 tylko ręczne, 3 tylko automatyczne), `UpdateDefault` i `AutoUpdateCheckPeriodMinutes`; nazwy wartości i klucz wzięto z kodu Chromium Updater 156.0.8078.25 (`policy_manager.cc`, `win_constants.h`; nazwa firmy „Danaco” z łatki `080`); generator zasad zapisuje je w osobnym szablonie `nexus-one-updater.admx` (klasa Machine) |
| Odrzucony wariant | MSI z oznaczonym `NexusOneSetup.exe` (instalator online, pakiet Burn): MSI ma działać bez dostępu do serwera aktualizacji w chwili instalacji, a przeglądarkę instaluje osadzony `mini_installer.exe` |

---

## 3. Konsekwencje

- Niesprawdzone: parametry wiersza poleceń `UpdaterSetup.exe` (zgodne z kodem 156 i 157.0.8103.78, `chrome/updater/constants.h`: `install`, `system`, `silent`), zachowanie `Return="check"` przy zainstalowanym już
  aktualizatorze, samoodinstalowanie aktualizatora po usunięciu MSI i działanie zasad aktualizatora (Chromium Updater stosuje zasady komputera tylko na komputerach
  domenowych lub zarządzanych). Sprawdzenie wymaga budowy na maszynie Windows i podpisu `UpdaterSetup.exe` (Blokady).
- Aktualizator opiera się na łatkach `080` i `180` (własne identyfikatory COM, rejestracja aplikacji; [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md)),
  także niezbudowanych.

---

*Koniec dokumentu. Instalator MSI instaluje też Nexus One Updater — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
