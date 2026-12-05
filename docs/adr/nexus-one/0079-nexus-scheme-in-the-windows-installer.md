<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0079-nexus-scheme-in-the-windows-installer.md -->
<!-- Responsibility:   Documents 0079-nexus-scheme-in-the-windows-installer.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Schemat nexus rejestrowany przez instalator Windows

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
| **Tytuł** | Schemat nexus rejestrowany przez instalator Windows |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (wykonanie wymagania z rejestru naprawczego A1 w ramach decyzji właściciela z 2026-10-12 o pierwszym wydaniu na Windows x64; potwierdzenie budową otwarte) |
| **Odbiorcy** | wydawca przeglądarki · deweloper · zespół Nexusa (odnośniki „Otwórz w Nexus One”) |
| **Przeznaczenie** | Ustala, że instalator użytkownika i instalator komputera Chromium rejestrują w Windows schemat `nexus://`, dzięki któremu odnośnik z aplikacji Nexus otwiera Nexus One także po instalacji z `NexusOneSetup.exe`. |
| **Zakres** | łatka `120-windows-install-identity.patch`, wartość `direct_launch_url_scheme`, związek z kluczem w MSI, elementy niesprawdzone |
| **Poza zakresem** | przyjmowanie adresu przy uruchomieniu — łatki `020` i `045`; opis odnośnika — [Przenikanie aplikacji](../../architecture/nexus-one/integration/crossfade-app.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md) · [Przenikanie aplikacji](../../architecture/nexus-one/integration/crossfade-app.md) |
| **Źródła normatywne** | `przegladarka/patches/120-windows-install-identity.patch` · `przegladarka/windows-msi/nexus-one.wxs` · `chrome/installer/util/shell_util.cc` (Chromium 156.0.8078.25) |
| **Zasada nadrzędna** | Odnośnik `nexus://` ma działać po każdej instalacji Windows, nie tylko po MSI. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Czego nie sprawdzono](#3-czego-nie-sprawdzono)

---

## 1. Kontekst

Odnośnik „Otwórz w Nexus One” z aplikacji Nexus ma postać `nexus://nexus-newtab/?open=<adres>`; łatka `020` zamienia schemat na `chrome://`, a łatka `045` dopuszcza dokładnie ten adres przy uruchomieniu.
System musi jednak najpierw przekazać odnośnik przeglądarce, więc schemat `nexus` musi być zarejestrowany w Windows. Zapisywał go tylko MSI (`windows-msi/nexus-one.wxs`, klucz `HKLM\Software\Classes\nexus`);
instalator użytkownika (`NexusOneSetup.exe`, `mini_installer`) go nie rejestrował, więc użytkownik pierwszego wydania nie miałby działającego odnośnika.

---

## 2. Decyzja

Instalator Chromium zapisuje wszystkie wpisy rejestru schematu zgłoszonego w trybie instalacji jako `direct_launch_url_scheme`: w Chromium 156 i 157 funkcja `GetDirectLaunchEntries` (`chrome/installer/util/shell_util.cc`)
dodaje `Software\Classes\<schemat>` z wartością `URL Protocol` i poleceniem `shell\open\command` przeglądarki, w HKCU przy instalacji użytkownika i w HKLM przy instalacji na komputer, a wpis `URLAssociations`
w możliwościach aplikacji. Łatka `120-windows-install-identity.patch` ustawiała tę wartość na `nexus-one`; nic nie używało schematu `nexus-one://`. Zmieniono ją na `nexus`.
Składnik `SchematNexus` w MSI zostaje: zapisuje ten sam klucz i zapewnia go także wtedy, gdy rejestracja instalatora nie ruszy.

---

## 3. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Rejestracja | budowa Windows niewykonana; zachowanie `GetDirectLaunchEntries` odczytane z kodu Chromium 156 i ponownie z drzewa 157.0.8103.78 (2026-11-15, bez zmian); pozostaje sprawdzić klucz `HKCU\Software\Classes\nexus` po instalacji `NexusOneSetup.exe` i otwarcie odnośnika w przeglądarce |
| Łatka | po zmianie jednego wiersza `update-chromium.py conflicts 156.0.8078.25` zgłosił zgodność wszystkich 22 łatek (kontrola nakładania, nie budowa); na drzewie 157.0.8103.78 `apply-patches.sh` kod 0 (22 z 22), łatka `120` bez konfliktu |
| Zderzenie z MSI | oba zapisują ten sam klucz z tymi samymi wartościami; usunięcie przez MSI kasuje klucz, usunięcie przez odinstalowanie Chromium też |

---

*Koniec dokumentu. Schemat nexus rejestrowany przez instalator Windows — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
