<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/profiles.md -->
<!-- Responsibility:   Documents profiles.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: system profili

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
| **Tytuł** | Badanie Chromium: system profili |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zbiera elementy systemu profili Chromium i wnioski dla rodzajów profili Nexus One. |
| **Zakres** | elementy systemu profili, wnioski dla profili osobistych, służbowych i rodzinnych |
| **Poza zakresem** | rodzaje profili — [Rodzaje profili](../../../adr/nexus-one/0028-profile-kinds-and-family-filter.md); zasady z konta — [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Rodzaje profili](../../../adr/nexus-one/0028-profile-kinds-and-family-filter.md) · [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md) · [Zasady profilu](../../../../apps/nexus-one-browser/docs/profiles.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`chrome/browser/profiles/`, `components/supervised_user/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `apps/nexus-one-browser/browser/profiles/` · `apps/nexus-one-browser/patches/160-profile-policy.patch` |
| **Zasada nadrzędna** | Rodzaj profilu jest znacznikiem; ograniczenia profili służbowych i rodzinnych wynikają z zasad Chromium dostarczanych przez `ProfilePolicyProvider`. |

---

## Spis treści

1. [Elementy](#1-elementy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Elementy

| Element | Ścieżka | Rola |
|---|---|---|
| `Profile` | `chrome/browser/profiles/profile.h` | kontekst przeglądania (katalog danych, preferencje, usługi) |
| `ProfileImpl` | `chrome/browser/profiles/profile_impl.cc` | implementacja profilu na dysku |
| `ProfileManager` | `chrome/browser/profiles/profile_manager.cc` | tworzenie, ładowanie, usuwanie profili |
| `ProfileAttributesStorage` | `chrome/browser/profiles/profile_attributes_storage.cc` | metadane profili w `Local State` (nazwa, awatar, stan) |
| Fabryki usług | `components/keyed_service/content/browser_context_keyed_service_factory.h`, `chrome/browser/profiles/profile_keyed_service_factory.h` | jedna instancja usługi na profil, zależności między usługami |
| Profil incognito | `chrome/browser/profiles/off_the_record_profile_impl.cc` | profil tymczasowy powiązany z oryginalnym |
| Użytkownicy nadzorowani | `components/supervised_user/` | filtrowanie adresów i ustawienia rodzica oparte na usługach Google |

---

## 2. Wnioski dla Nexus

- Rodzaj profilu (osobisty, służbowy, rodzinny) jest przechowywany w preferencjach profilu (`nexus.profile.kind`) i opisany w `apps/nexus-one-browser/browser/profiles/profile_kind.h`.
- Profil służbowy i rodzinny dostają zasady z konta Nexus przez własny dostawca zasad `ProfilePolicyProvider` na poziomie profilu (łatka `160-profile-policy.patch`).
- Filtr dziecka to zasady Chromium (`URLBlocklist`, `URLAllowlist` i pokrewne), a nie `components/supervised_user/`, które zależy od usług Google
  ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../../../adr/nexus-one/0059-families-and-organisations-in-nexus.md)).
- Każdy profil ma własne konto Sync (osobny `SyncService` na profil, natywnie w Chromium).

---

*Koniec dokumentu. Badanie Chromium: system profili — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
