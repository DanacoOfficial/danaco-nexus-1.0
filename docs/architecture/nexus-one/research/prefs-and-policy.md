<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/prefs-and-policy.md -->
<!-- Responsibility:   Documents prefs-and-policy.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: preferencje i zasady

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
| **Tytuł** | Badanie Chromium: preferencje i zasady |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · administrator IT |
| **Przeznaczenie** | Zbiera elementy preferencji i zasad Chromium oraz wnioski dla zasad Nexus One. |
| **Zakres** | elementy preferencji i zasad, wnioski dla katalogu zasad, szablonów i nowych zasad |
| **Poza zakresem** | dostawca zasad z konta Nexus — [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md); szablony — [Szablony zasad i instalator MSI dla administratorów IT](../../../adr/nexus-one/0061-enterprise-deployment-templates.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md) · [Szablony zasad i instalator MSI dla administratorów IT](../../../adr/nexus-one/0061-enterprise-deployment-templates.md) · [Własny klucz zasad Windows](../../../adr/nexus-one/0075-own-windows-policy-key.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`components/prefs/`, `components/policy/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `apps/nexus-one-browser/patches/090-profiles.patch` |
| **Zasada nadrzędna** | Zasady z konta Nexus są zasadami obowiązkowymi użytkownika; zasady komputera mają pierwszeństwo. |

---

## Spis treści

1. [Elementy](#1-elementy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Elementy

| Element | Ścieżka | Rola |
|---|---|---|
| `PrefService` | `components/prefs/pref_service.h` | odczyt i zapis preferencji, powiadomienia |
| Magazyn JSON | `components/prefs/json_pref_store.cc` | pliki `Preferences` i `Local State` |
| Rejestracja preferencji | `chrome/browser/prefs/browser_prefs.cc` | `RegisterProfilePrefs`, `RegisterLocalState` |
| Warstwy wartości | `components/prefs/pref_value_store.h` | zasada obowiązkowa, nadzór, rozszerzenie, wiersz poleceń, użytkownik, zalecana, domyślna |
| Definicje zasad | `components/policy/resources/templates/policy_definitions/` | YAML: nazwa, typ, platformy, mapowanie na preferencję |
| Usługa zasad | `components/policy/core/common/policy_service_impl.cc` | łączenie dostawców |
| Loader Linux | `components/policy/core/common/config_dir_policy_loader.cc` | `/etc/<produkt>/policies/managed/*.json` |
| Mapowanie zasady na preferencję | `chrome/browser/policy/configuration_policy_handler_list_factory.cc` | tabela obsługi |

---

## 2. Wnioski dla Nexus

- Katalog zasad Linuksa to `/etc/nexus-one/policies/{managed,recommended}` (łatka `090-profiles.patch`); klucz Windows to
  `Software\Policies\Danaco\NexusOne` ([Własny klucz zasad Windows](../../../adr/nexus-one/0075-own-windows-policy-key.md)).
- Szablony ADMX i ADML (Windows), plik `.reg`, profil macOS i JSON generuje `scripts/generate-policy-templates.py` z katalogu zasad Nexusa, a nie z definicji YAML
  Chromium (`components/policy/tools/template_writers/`).
- Własne zasady Nexus (propozycje: włączenie asystenta, zapis pobrań do plików Nexusa, adres serwera Sync) nie istnieją; ich dodanie wymagałoby plików YAML i łatki
  listy definicji, a decyzja o nich nie została podjęta **[DO DECYZJI OPERATORA]**.

---

*Koniec dokumentu. Badanie Chromium: preferencje i zasady — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
