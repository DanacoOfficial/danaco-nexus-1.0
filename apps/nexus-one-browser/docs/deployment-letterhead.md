<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/docs/deployment-letterhead.md -->
<!-- Responsibility:   Documents deployment-letterhead.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wdrożenie w organizacji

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
| **Tytuł** | Wdrożenie w organizacji |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | administrator IT organizacji · zespół wydań |
| **Przeznaczenie** | Opisuje, skąd przeglądarka bierze zasady, jak wdrożyć szablony ADMX, profil macOS i pliki JSON oraz instalator MSI, a także jak zarządzać aktualizacjami. |
| **Zakres** | źródła zasad, szablony zasad, migracja klucza zasad Windows, wdrożenie macOS i Linux, instalator MSI, aktualizacje a zasady grupy |
| **Poza zakresem** | budowa instalatora — [Instalator MSI Nexus One](../windows-msi/README.md); rodzaje profili — [Profile](profiles.md) |
| **Dokument nadrzędny** | [Przeglądarka Nexus One](../README.md) |
| **Dokumenty powiązane** | [Profile](profiles.md) · [Pakowanie przeglądarki](packaging.md) · [Rodziny i organizacje w Nexusie](../../../docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md) · [Szablony zasad i instalator MSI dla administratorów IT](../../../docs/adr/nexus-one/0061-enterprise-deployment-templates.md) · [Własny klucz zasad Windows](../../../docs/adr/nexus-one/0075-own-windows-policy-key.md) · [Instalator MSI instaluje też Nexus One Updater](../../../docs/adr/nexus-one/0076-msi-with-updater.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/scripts/generate-policy-templates.py` · `apps/nexus-one-browser/windows-msi/` · `apps/nexus-one-browser/patches/090-profiles.patch` |
| **Zasada nadrzędna** | Zasady komputera mają pierwszeństwo przed zasadami z konta Nexus, a szablony powstają zawsze z katalogu zasad Nexusa. |

---

## Spis treści

1. [Skąd przeglądarka bierze zasady](#1-skąd-przeglądarka-bierze-zasady)
2. [Szablony: ADMX/ADML, profil macOS, JSON](#2-szablony-admxadml-profil-macos-json)
   - [2.1 Windows (GPO)](#21-windows-gpo)
   - [2.2 macOS (MDM)](#22-macos-mdm)
   - [2.3 Linux](#23-linux)
   - [2.4 Sprawdzenie](#24-sprawdzenie)
3. [Instalator MSI (Windows)](#3-instalator-msi-windows)
4. [Aktualizacje a zasady grupy](#4-aktualizacje-a-zasady-grupy)
5. [Poza zakresem](#5-poza-zakresem)

---

## 1. Skąd przeglądarka bierze zasady

Dokument jest przeznaczony dla administratora IT z wymagań produktu ([Wymagania produktu](../../../docs/architecture/nexus-one/architecture/prd.md)).

| Źródło | Kto ustawia | Kiedy działa | Zakres w Chromium |
|---|---|---|---|
| Zasady komputera: rejestr Windows, profil macOS, pliki JSON Linuksa | administrator IT na komputerach | od pierwszego uruchomienia, bez logowania | komputer |
| Zasady organizacji z konta Nexus | administrator organizacji w panelu konta Nexus Home | po zalogowaniu kontem członka, odświeżane przy starcie i co 3 godziny, zapamiętane w profilu | użytkownik (źródło „chmura”) |

Zasada o tej samej nazwie, ustawiona na komputerze, ma pierwszeństwo przed zasadą z konta (zakres komputera wygrywa z zakresem użytkownika). Zasady z konta obejmują wyłącznie katalog z `GET /api/nexus-one/directory-rules`;
zasady komputera mogą być dowolnymi zasadami Chromium.

---

## 2. Szablony: ADMX/ADML, profil macOS, JSON

Szablony powstają z katalogu zasad Nexusa, więc zawsze zgadzają się z tym, co organizacja ustawia w panelu:

```bash
apps/nexus-one-browser/scripts/generate-policy-templates.py \
  --catalog https://danaco-nexus.pl/api/nexus-one/directory-rules \
  --output wyniki-zasad \
  [--values wartosci.json --organization "Nazwa firmy"]
```

Bez `--values` powstają tylko szablony Windows (`windows/nexus-one.admx`, `windows/pl-PL/nexus-one.adml`, `windows/en-US/nexus-one.adml` oraz szablon aktualizatora `windows/nexus-one-updater.admx` z plikami
`nexus-one-updater.adml`; wersja `en-US` ma polskie teksty, bo Windows szuka jej, gdy brakuje katalogu języka). Z `--values` (obiekt JSON `nazwa zasady → wartość`, sprawdzany z katalogiem) powstają też:

| Plik | System | Gdzie trafia |
|---|---|---|
| `windows/nexus-one.reg` | Windows | import `regedit` albo preferencje GPO; klucz `HKLM\Software\Policies\Danaco\NexusOne` |
| `macos/app.nexus-one.NexusOne.mobileconfig` | macOS | profil konfiguracyjny MDM; domena zasad to identyfikator pakietu `app.nexus-one.NexusOne` |
| `linux/nexus-one.json` | Linux | `/etc/nexus-one/policies/managed/nexus-one.json` (zasady zalecane: `…/recommended/`) |

### 2.1 Windows (GPO)

1. Skopiuj `nexus-one.admx` oraz katalogi `pl-PL` i `en-US` do `C:\Windows\PolicyDefinitions` albo do magazynu centralnego domeny (`\\<domena>\SYSVOL\<domena>\Policies\PolicyDefinitions`).
2. W konsoli zasad grupy: Konfiguracja komputera → Szablony administracyjne → Nexus One.
3. Zasady zapisują się w `HKLM\Software\Policies\Danaco\NexusOne` (własny klucz Nexus One, łatka `090-profiles.patch`, [Własny klucz zasad Windows](../../../docs/adr/nexus-one/0075-own-windows-policy-key.md)).
   Przeglądarka **nie czyta** już `HKLM\Software\Policies\Chromium`, więc zasady Chrome i Chromium na tym samym komputerze nie wpływają na Nexus One i odwrotnie.

#### Migracja z klucza `Software\Policies\Chromium`

Dotyczy administratorów, którzy wdrożyli zasady z wcześniejszych szablonów (zapisywały do `Software\Policies\Chromium`).

1. Zainstaluj nowe szablony ADMX/ADML (zastępują stare pliki `nexus-one.admx`) i ustaw zasady ponownie w GPO; wartości trafią do nowego klucza. Najprostsza droga dla wielu komputerów.
2. Albo skopiuj istniejące wartości na komputerze (z uprawnieniami administratora), wybierając tylko zasady Nexus One:
   ```powershell
   New-Item -Path 'HKLM:\Software\Policies\Danaco\NexusOne' -Force | Out-Null
   Copy-Item -Path 'HKLM:\Software\Policies\Chromium\*' -Destination 'HKLM:\Software\Policies\Danaco\NexusOne' -Recurse -Force
   ```
   Sprawdź w `nexus://policy`, że zasady są widoczne, i dopiero potem usuń wartości ze starego klucza, jeśli inna przeglądarka oparta na Chromium ich nie używa.
3. Zasady wymuszone zasadami grupy w starym kluczu przestają działać po aktualizacji Nexus One do wersji z własnym kluczem (przeglądarka ich nie widzi); migrację zaplanuj przed wdrożeniem tej wersji.
4. macOS (domena `app.nexus-one.NexusOne`) i Linux (`/etc/nexus-one/policies`) nie zmieniły się.

### 2.2 macOS (MDM)

Wgraj `.mobileconfig` w Jamf, Intune, Kandji albo innym MDM. Profil jest deterministyczny: ta sama lista wartości daje te same identyfikatory, więc ponowne wgranie aktualizuje profil, a nie dubluje go.

### 2.3 Linux

Skopiuj plik do `/etc/nexus-one/policies/managed/`. Ścieżka pochodzi z łatki `090-profiles.patch` (osobna od Chromium).

### 2.4 Sprawdzenie

Strona zasad przeglądarki (`nexus://policy`) pokazuje zasady, ich źródło (platforma albo chmura) i wartości.

---

## 3. Instalator MSI (Windows)

Definicja i skrypt budowy: [Instalator MSI Nexus One](../windows-msi/README.md). Pakiet instaluje przeglądarkę dla całego komputera:

```powershell
msiexec /i nexus-one-156.4.8078-x64.msi /qn /l*v nexus-one-msi.log
msiexec /x nexus-one-156.4.8078-x64.msi /qn
```

Można go wdrożyć przez GPO (Instalacja oprogramowania), Intune lub SCCM. MSI instaluje przeglądarkę i Nexus One Updater ([Instalator MSI instaluje też Nexus One Updater](../../../docs/adr/nexus-one/0076-msi-with-updater.md)), który prowadzi
aktualizacje; nowe MSI służy do ponownego wdrożenia. Pakiet buduje runner Windows z WiX 4 i podpisem Authenticode (wiersz „certyfikat Authenticode” w Blokady); bez podpisu SmartScreen ostrzega przy ręcznej instalacji.

---

## 4. Aktualizacje a zasady grupy

- **Bez updatera od początku:** `msiexec /i nexus-one-…-x64.msi /qn INSTALL_UPDATER=0`. Przeglądarka nie zaktualizuje się sama; nowe wersje wdraża się kolejnym MSI.
- **Wyłączenie aktualizacji po instalacji:** szablon `nexus-one-updater.admx` (Konfiguracja komputera → Szablony administracyjne → Nexus One: aktualizacje) zapisuje `HKLM\Software\Policies\Danaco\Update`:
  `Update{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}` (0 wyłączone, 1 włączone, 2 tylko ręczne, 3 tylko automatyczne w tle), `UpdateDefault` (wartość dla pozostałych aplikacji updatera) i `AutoUpdateCheckPeriodMinutes`.
  Zasady updatera działają na komputerach należących do domeny albo zarządzanych (Intune), jak w Chromium Updater.
- Odinstalowanie MSI usuwa przeglądarkę; updater, który nie ma już zarejestrowanych aplikacji, sam się odinstalowuje.
- Zasady updatera nie wpływają na ścieżki aktualizacji w repozytoriach linuksowych (apt i dnf) ani na macOS.

---

## 5. Poza zakresem

Instalator PKG dla macOS (budowa i notaryzacja na maszynie macOS) oraz zarządzanie zasadami z chmury bez konta (odpowiednik Chrome Enterprise Core, [Rodzaje profili](../../../docs/adr/nexus-one/0028-profile-kinds-and-family-filter.md)) nie należą do tego etapu.

---

*Koniec dokumentu. Wdrożenie w organizacji — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
