<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0074-releases-through-the-local-gate.md -->
<!-- Responsibility:   Documents 0074-releases-through-the-local-gate.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions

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
| **Tytuł** | Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 2026-10-12) |
| **Odbiorcy** | wydawca przeglądarki · deweloper · administrator serwera budującego |
| **Przeznaczenie** | Ustala, że wydania Nexus One przechodzą przez lokalną kontrolę skryptów wydań repozytorium głównego, a repozytorium nie używa GitHub Actions. |
| **Zakres** | zakres kontroli, część Chromium poza kontrolą, brak workflowów, Dependabot, dokumenty |
| **Poza zakresem** | opis kontroli — [Kontrola wydań](../../runbooks/nexus-one/check-releases.md); stos i wersje — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Model nakładki na Chromium](0001-chromium-overlay-model.md) · [Polityki łańcucha dostaw pnpm](0036-pnpm-supply-chain-policies.md) · [Budowa Windows na serwerze Linux i maszyna testowa Windows](0039-windows-cross-build-and-test-machine.md) · [Kontrola wydań](../../runbooks/nexus-one/check-releases.md) |
| **Źródła normatywne** | `infrastruktura/tools/nexus/release-checks/aplikacja.sh` · `infrastruktura/docs/kontrola-wydan.md` · `sync/.github/dependabot.yml` · `przegladarka/.github/dependabot.yml` |
| **Zasada nadrzędna** | Nexus Mail i Nexus One nie używają GitHub Actions; wydanie przechodzi przez lokalną kontrolę, a testy Chromium wykonują maszyny budujące. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Pliki przepływów CI przeglądarki usunięto 2026-10-07 (commit `8aaa239`); dokumenty pytały, czy odtworzyć CI na runnerze GitHub, czy przejść na kontrolę
na serwerze. Właściciel zdecydował (2026-10-12), że Nexus Mail i Nexus One nie używają GitHub Actions, a wydania przechodzą przez lokalną kontrolę
skryptów wydań.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Kontrola | wydanie Nexus One przechodzi przez kontrolę skryptów wydań repozytorium głównego (`build.sh nexus-one`, haki w `infrastruktura/tools/nexus/release-checks/aplikacja.sh`); kontrola obejmuje także WebUI przeglądarki (`przegladarka/webui`: zależności z zamrożonego pliku blokady, lint, typy, testy z pokryciem) obok `sync/`, serwera aktualizacji, skryptów wdrożenia i stosu Compose; lokalna kontrola zamiast przepływu CI jest więc przyjęta |
| Chromium | Chromium nie jest budowane ani testowane w kontroli: `nexus_unittests`, `browser_tests`, `interactive_ui_tests`, `export-patches.sh --check` i pakowanie wykonuje się na maszynach budujących ([Kontrola wydań](../../runbooks/nexus-one/check-releases.md)), a wynik zapisuje w [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) |
| Workflowy | w repozytorium nie ma `.github/workflows`; Dependabot (`.github/dependabot.yml` w czterech obszarach) pilnuje wyłącznie pakietów npm, wpisy `github-actions` usunięto; nieużywany `infrastruktura/github/repositories.json` (lista zadań CI nieistniejących repozytoriów) usunięto, a `branch-protection.json` (bez wymaganych kontroli) zostaje |
| Dokumenty | dokumenty nie obiecują CI: `ci-runners.md` zastąpiono opisem `check-releases.md`, a wiersz kontroli wydań w `gates.md` opisuje kontrolę lokalną |

---

## 3. Konsekwencje

- Przebieg kontroli wymaga programów `pnpm`, `node`, `shellcheck`, `shfmt`, `python3` i Dockera na koncie budującym.
- Testy się pisze i utrzymuje, a uruchamia je kontrola wydań.

---

*Koniec dokumentu. Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
