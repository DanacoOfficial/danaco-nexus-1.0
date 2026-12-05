<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0075-own-windows-policy-key.md -->
<!-- Responsibility:   Documents 0075-own-windows-policy-key.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Własny klucz zasad Windows Software\Policies\Danaco\NexusOne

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
| **Tytuł** | Własny klucz zasad Windows Software\Policies\Danaco\NexusOne |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 2026-10-12); łatka i szablony napisane, niepotwierdzone budową |
| **Odbiorcy** | administrator IT · deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Ustala, że przeglądarka na Windows czyta zasady komputera z własnego klucza rejestru, a nie z klucza wspólnego z innymi przeglądarkami na Chromium. |
| **Zakres** | zmiana klucza w łatce, szablony, klucz zasad aktualizatora, migracja ze starego klucza |
| **Poza zakresem** | lista zasad i szablony — [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md); aktualizator — [Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Przejście na Chromium 156](0073-chromium-156.md) · [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) |
| **Źródła normatywne** | `przegladarka/patches/090-profiles.patch` · `przegladarka/patches/areas.txt` · `przegladarka/scripts/generate-policy-templates.py` |
| **Zasada nadrzędna** | Zasady z kluczy `Software\Policies\Chromium` nie wpływają na Nexus One i odwrotnie. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Przeglądarka bez marki Google czyta zasady komputera z `HKLM\Software\Policies\Chromium` (stała `kRegistryChromePolicyKey`, generowana przez
`components/policy/tools/generate_policy_source.py`). Ten klucz dzielą wszystkie przeglądarki zbudowane z Chromium bez marki Google, więc zasady
jednej wpływały na Nexus One i odwrotnie, a szablony ADMX kolidowały z cudzymi.

---

## 2. Decyzja

- Łatka `090-profiles.patch` zmienia w `generate_policy_source.py` wartość `CHROMIUM_POLICY_KEY` na `SOFTWARE\\Policies\\Danaco\\NexusOne`;
  z niej powstaje `kRegistryChromePolicyKey` (zasady wymuszone i zalecane `\Recommended`), a plik należy do obszaru `090` w `patches/areas.txt`.
- `scripts/generate-policy-templates.py` zapisuje ADMX, ADML i `.reg` do nowego klucza; te same testy pilnują klucza.
- Zasady aktualizatora są osobno w `Software\Policies\Danaco\Update` ([Instalator MSI instaluje też Nexus One Updater](0076-msi-with-updater.md)),
  czyli w tej samej gałęzi `Danaco`.
- Migracja: wartości ze starego klucza nie są czytane po aktualizacji do wersji z tą zmianą. Administratorzy ustawiają zasady ponownie z nowych szablonów
  albo kopiują wartości poleceniem z [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) (sekcja „Migracja z klucza Software\Policies\Chromium”).
  macOS (`app.nexus-one.NexusOne`) i Linux (`/etc/nexus-one/policies`) bez zmian.

---

## 3. Konsekwencje

- Nie sprawdzono budowy ani odczytu na Windowsie: po zbudowaniu `nexus://policy` musi pokazać zasady ustawione w nowym kluczu i nie pokazywać zasad
  z `Software\Policies\Chromium`. Nie sprawdzono też, czy inne miejsca Chromium (poza `kRegistryChromePolicyKey`) czytają literał klucza `Chromium`;
  wykaże to budowa i przegląd drzewa 156 ([Przejście na Chromium 156](0073-chromium-156.md)).
- Wersje Nexus One sprzed tej zmiany czytały stary klucz, więc komputer z mieszanymi wersjami wymaga obu kluczy do czasu pełnej aktualizacji.

---

*Koniec dokumentu. Własny klucz zasad Windows Software\Policies\Danaco\NexusOne — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
