<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/updater.md -->
<!-- Responsibility:   Documents updater.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: aktualizator i protokół Omaha

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Badanie Chromium: aktualizator i protokół Omaha |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Zbiera elementy aktualizatora Chromium i protokołu Omaha oraz wnioski dla Nexus Updater. |
| **Zakres** | elementy aktualizatora i instalatorów, wnioski dla marki, serwera i pakietów Linuksa |
| **Poza zakresem** | aktualizacje na Windows — [Automatyczne aktualizacje Nexus One na Windows](../../../adr/nexus-one/0050-windows-auto-update.md); podpis CUP — [Badanie Chromium: serwer aktualizacji i podpis CUP](update-server-notes.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Nexus Updater](../../../adr/nexus-one/0007-updater.md) · [Automatyczne aktualizacje Nexus One na Windows](../../../adr/nexus-one/0050-windows-auto-update.md) · [Badanie Chromium: serwer aktualizacji i podpis CUP](update-server-notes.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`chrome/updater/`, `components/update_client/`, `chrome/installer/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `apps/nexus-one-browser/patches/080-updater.patch` |
| **Zasada nadrzędna** | Marka aktualizatora i adres serwera pochodzą z łatki `chrome/updater/branding.gni`, a nie z kodu aktualizatora. |

---

## Spis treści

1. [Elementy](#1-elementy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Elementy

| Element | Ścieżka | Rola |
|---|---|---|
| Aktualizator | `chrome/updater/` | usługa systemowa lub użytkownika (Windows, macOS) |
| Usługa aktualizacji | `chrome/updater/update_service_impl.cc` | sprawdzanie, pobieranie, instalacja |
| Marka aktualizatora | `chrome/updater/branding.gni` | nazwy, identyfikatory, adresy serwera |
| Klient protokołu | `components/update_client/update_client.h` | Omaha 4 (JSON) |
| Serializacja | `components/update_client/protocol_serializer_json.cc` | format żądania `updatecheck`, `event`, `ping` |
| CUP | `components/client_update_protocol/cup.cc` | podpis odpowiedzi serwera ECDSA (ochrona przed podstawieniem) |
| Różnicowe | `components/zucchini/` | łatki binarne |
| Instalator Windows | `chrome/installer/mini_installer/`, `chrome/installer/setup/` | instalacja i aktualizacja plików |
| Pakiety Linux | `chrome/installer/linux/debian/`, `chrome/installer/linux/rpm/` | deb, rpm, skrypty repozytorium |

---

## 2. Wnioski dla Nexus

- Marka aktualizatora pochodzi z łatki `chrome/updater/branding.gni` (nazwa „Nexus One Updater”, firma „Danaco”, adres serwera z `nexus_services.gni`, klucz publiczny CUP)
  ([Nexus Updater](../../../adr/nexus-one/0007-updater.md)).
- Serwer aktualizacji w `services/nexus-one-update-server` odpowiada w Omaha 4 z podpisem CUP.
- Linux: pakiety `nexus-one` z `chrome/installer/linux`, repozytoria apt i dnf podpisane OpenPGP.

---

*Koniec dokumentu. Badanie Chromium: aktualizator i protokół Omaha — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
