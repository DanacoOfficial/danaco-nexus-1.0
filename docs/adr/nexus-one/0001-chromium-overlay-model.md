<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0001-chromium-overlay-model.md -->
<!-- Responsibility:   Documents 0001-chromium-overlay-model.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Model nakładki na Chromium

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
| **Tytuł** | Model nakładki na Chromium |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Ustala sposób utrzymywania zmian Nexus One względem drzewa Chromium: nakładka łatek, nadpisań i własnego kodu na przypiętą wersję. |
| **Zakres** | wybór modelu (nakładka zamiast forka drzewa), układ katalogów przeglądarki, zasada minimalnych łatek |
| **Poza zakresem** | procedura przejścia na nową wersję Chromium — [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md); bieżąca przypięta wersja — [Przejście na Chromium 156](0073-chromium-156.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Procedura przejścia na nową wersję Chromium](0058-chromium-update-procedure.md) · [Przejście na Chromium 156](0073-chromium-156.md) · [Przeglądarka](../../../apps/nexus-one-browser/README.md) |
| **Źródła normatywne** | `przegladarka/CHROMIUM_VERSION` · `przegladarka/CHROMIUM_REVISION` · `przegladarka/patches/series` · `przegladarka/patches/areas.txt` · `przegladarka/scripts/` |
| **Zasada nadrzędna** | Kod Nexus żyje w katalogu `//nexus`; łatki w drzewie Chromium ograniczają się do punktów zaczepienia. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Porównanie wariantów](#4-porównanie-wariantów)
5. [Konsekwencje](#5-konsekwencje)
6. [Potwierdzenie](#6-potwierdzenie)

---

## 1. Kontekst i problem

Nexus One bazuje na Chromium, które wydaje wersję stabilną co cztery tygodnie, a poprawki bezpieczeństwa
co tydzień. Drzewo Chromium liczy około 40 milionów linii i 450 tysięcy plików. Trzeba wybrać sposób
utrzymywania zmian Nexus względem tego drzewa tak, by przeniesienie na nową wersję trwało dni, a nie tygodnie.

Czynniki decyzji:

- czas i koszt przejścia na nową wersję stabilną,
- czytelność różnic względem upstreamu (audyt bezpieczeństwa, licencje),
- rozmiar repozytorium i czas jego pobrania,
- możliwość testowania kodu Nexus w izolacji,
- zgodność z mechanizmami budowy Chromium (GN, `gclient`).

---

## 2. Rozważane warianty

| Wariant | Opis |
|---|---|
| Pełna kopia drzewa | wszystkie zmiany jako commity w kopii `chromium/src` |
| Nakładka | łatki `git diff`, nadpisania plików i własne cele GN (wzorzec `brave-core` i `ungoogled-chromium`) |
| Same cele GN | `//nexus` dołączany przez `gclient custom_deps`, bez łatek |

---

## 3. Decyzja

Wybrano nakładkę. Repozytorium przeglądarki (`przegladarka/`) zawiera:

| Katalog lub plik | Rola |
|---|---|
| `CHROMIUM_VERSION`, `CHROMIUM_REVISION` | przypięta wersja i skrót commitu upstreamu |
| `patches/` | łatki `git diff` na drzewo Chromium, kolejność w pliku `series`, obszary w `areas.txt`; nakładane przez `scripts/apply-patches.sh` |
| `overrides/` | pliki kopiowane jeden do jednego do drzewa (zasoby graficzne, `BRANDING`, `VERSION`), gdy łatka byłaby większa niż plik |
| `browser/`, `app/`, `services/`, `webui/` | kod Nexus (C++, Mojo, GN, WebUI) dołączany jako `//nexus` w drzewie Chromium |
| `scripts/` | `sync.sh`, `apply-patches.sh`, `export-patches.sh`, `build.sh`, `package.sh` i skrypty pakowania platform |

Zasada minimalnych łatek: kod Nexus żyje w `//nexus`, a łatki w drzewie Chromium ograniczają się do punktów
zaczepienia (rejestracja fabryk, wpisy GN `deps`, przełączniki flag, podmiana stałych).

---

## 4. Porównanie wariantów

| Kryterium | Fork drzewa | Nakładka (wybrana) | Same cele GN |
|---|---|---|---|
| Koszt przejścia co cztery tygodnie | wysoki (scalenie 30–60 tysięcy commitów) | niski (tylko punkty zaczepienia) | najniższy |
| Zakres możliwych zmian | pełny | pełny | niewystarczający: branding, Sync i zasady wymagają zmian w `//chrome` |
| Rozmiar repozytorium | około 60 GB | kilka MB | kilka MB |
| Audyt różnic | trudny (historia wymieszana) | łatwy (katalog `patches/`) | łatwy |
| Wzorzec produkcyjny | Vivaldi (częściowo) | Brave, ungoogled-chromium, Thorium | brak |

Wariant „same cele GN” odrzucono: zmiana marki (`chrome/app/theme`), przekierowanie Sync i usunięcie usług
Google wymagają zmian w istniejących plikach.

---

## 5. Konsekwencje

- Przejście na nową wersję to `scripts/sync.sh` i `scripts/apply-patches.sh`; konflikty dotyczą wyłącznie punktów
  zaczepienia i widać je jako odrzucone hunki.
- Repozytorium ma kilka MB zamiast około 60 GB; drzewo Chromium jest pobierane osobno i trzymane w pamięci podręcznej budowy.
- Różnice względem upstreamu są jawne i przeglądalne: jedna łatka to jeden temat.
- Łatki wymagają dyscypliny: `scripts/export-patches.sh` odtwarza je z drzewa roboczego i sprawdza, że każdy zmieniony plik ma obszar w `patches/areas.txt`.
- Narzędzia edytora widzą kod Nexus dopiero po `sync.sh` i dowiązaniu `//nexus`.

---

## 6. Potwierdzenie

Budowa na czystym katalogu (`scripts/sync.sh`, `scripts/apply-patches.sh`, `scripts/build.sh linux-x64`) daje
uruchamialny plik przeglądarki. Każda łatka nakłada się bez odrzuceń na `CHROMIUM_REVISION`; kontrolę tę wykonuje
`scripts/update-chromium.py conflicts` oraz kontrola wydań opisana w [Kontrola wydań](../../runbooks/nexus-one/check-releases.md).

---

*Koniec dokumentu. Model nakładki na Chromium — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
