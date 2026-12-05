<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0050-windows-auto-update.md -->
<!-- Responsibility:   Documents 0050-windows-auto-update.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Automatyczne aktualizacje na Windows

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
| **Tytuł** | Automatyczne aktualizacje na Windows |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana (akceptuje właściciel); łatki 120 i 180 są w `patches/series`, a skrypty pakowania i publikacji w repozytorium; budowa łatek, `UpdaterSetup.exe` i aktualizacja 1003 do 1004 nie zostały sprawdzone na Windowsie |
| **Odbiorcy** | deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Ustala rejestrację przeglądarki w Nexus One Updater na Windows, instalator online, własne identyfikatory COM, pakiety CRX3 i sprawdzenie w maszynie testowej. |
| **Zakres** | instalator online, rejestracja przeglądarki w aktualizatorze, identyfikatory COM, serwer i pakiety, sprawdzenie |
| **Poza zakresem** | instalator MSI dla organizacji — [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md); mechanizm ogólny — [Nexus Updater](0007-updater.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus Updater](0007-updater.md) · [Serwer aktualizacji](0029-update-server.md) · [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md) · [Budowa Windows na serwerze Linux i maszyna testowa Windows](0039-windows-cross-build-and-test-machine.md) · Blokady |
| **Źródła normatywne** | `przegladarka/patches/080-updater.patch` · `przegladarka/patches/120-windows-install-identity.patch` · `przegladarka/patches/180-updater-registration.patch` · `przegladarka/scripts/package-windows.sh` · `infrastruktura/deploy/publish-windows.sh` |
| **Zasada nadrzędna** | Aktualizator rozpoznaje przeglądarkę po własnym identyfikatorze aplikacji `{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}` i nie koliduje z innymi przeglądarkami na Chromium. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja (plan)](#2-decyzja-plan)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Linux aktualizuje się z repozytoriów apt i dnf ([Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md)). Na Windows
przeglądarka instaluje się z `mini_installer`, który nie instaluje aktualizatora, a gałąź Chromium bez marki Google nie rejestruje
się w żadnym aktualizatorze (`USE_GOOGLE_UPDATE_INTEGRATION=false`, puste `app_guid` w trybie instalacji, łatka `120`). Serwer
aktualizacji (Omaha 4 z CUP, klucz 2) działa, ale katalog wydań `releases.json` production jest pusty. Nexus One Updater (łatka `080`:
marka „Danaco”, identyfikator aplikacji przeglądarki `{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}`) jest zbudowany i przetestowany
tylko na Linuksie.

---

## 2. Decyzja (plan)

| Element | Rozstrzygnięcie |
|---|---|
| Instalator online | cel `updater` dla `win-x64` daje metainstalator `UpdaterSetup.exe` oznaczany tagiem `appguid=<identyfikator aplikacji>&appname=Nexus One&needsadmin=False` (`chrome/updater/tools`, cel `tag`); plik instaluje aktualizator, pobiera z serwera instalator przeglądarki i go uruchamia |
| Rejestracja przeglądarki | łatka `120` dostaje `app_guid` równy identyfikatorowi aplikacji, a `install_static` włącza integrację z aktualizatorem także dla budowy Nexus (dotąd tylko `is_chrome_branded`) ze ścieżkami rejestru `Software\Danaco\Update\Clients\<identyfikator>` i `ClientState\<identyfikator>`; `setup.exe` zapisuje wersję (`pv`), którą aktualizator porównuje z serwerem; strona „O programie” sprawdza aktualizacje interfejsem COM aktualizatora (`chrome/browser/ui/webui/help/BUILD.gn` buduje `version_updater_win.cc`; łatka `180`) |
| Pakowanie | `przegladarka/scripts/package-windows.sh` oznacza metainstalator narzędziem `tag_exe` po podpisie, bo oznaczenie jest dodatkowym certyfikatem dopisanym do podpisanego pliku; bez certyfikatu Authenticode podpis jest nośnikowy ([Windows bez podpisu Authenticode do czasu certyfikatu](0080-windows-unsigned-release.md)) |
| Identyfikatory COM | upstreamowe identyfikatory COM aktualizatora (około 50 klas i interfejsów w `branding.gni`) zastąpiono własnymi, żeby instalacja Nexus One nie kolidowała z innymi przeglądarkami na Chromium: 47 identyfikatorów klas i interfejsów oraz mutexy `prefs_access_mutex` i `setup_mutex_prefix` zmieniono w łatce `080` 2026-10-11; wymaga to ponownej budowy aktualizatora i sprawdzenia rejestracji COM i `UpdaterSetup.exe` w maszynie Windows |
| Serwer | odpowiedź Omaha 4 opisuje pakiet jako `crx3` (serwer: `omaha.ts`, operacja `install`), więc instalator przeglądarki jest pakowany w archiwum CRX3 (instalator, ścieżka i argumenty uruchomienia) narzędziem `//components/crx_file:crx3_build_action`, podpisanym kluczem RSA wydań z serwera (`crx-wydania.der`); skrót klucza wpisany jako `crx_pkhash` aktualizatora wiąże aktualizator z wydawcą; pakiet trafia do `repo/windows/<etap>/`, a wpis w `releases.json` (identyfikator, wersja, kanał `stable`, platforma, adres https, SHA-256, rozmiar, instalator i argumenty) publikuje `publish-windows.sh`; wycofanie wydania: `pulled: true` |
| Sprawdzenie w maszynie testowej | instalacja przez oznaczony `UpdaterSetup.exe`, potem nowe wydanie na serwerze i `updater --wake`: przeglądarka w nowej wersji, CUP zweryfikowany |

---

## 3. Konsekwencje

- Jeden plik instalacyjny dla Windows i aktualizacje bez udziału użytkownika.
- Podpis Authenticode dotyczy dwóch plików: metainstalatora i instalatora przeglądarki; bez certyfikatu SmartScreen ostrzega przy
  pierwszej instalacji (Blokady).
- Instalator MSI dla organizacji instaluje aktualizator razem z przeglądarką i ma wyłączenie przez zasadę grupy
  ([Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md)).

---

*Koniec dokumentu. Automatyczne aktualizacje na Windows — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
