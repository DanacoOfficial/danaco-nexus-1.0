---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0001. Model forka Chromium: nakładka (łatki + nadpisania) na przypiętą wersję

## Kontekst i problem

Nexus One Browser bazuje na Chromium, które wydaje wersję Stable co 4 tygodnie, a poprawki bezpieczeństwa
co tydzień. Trzeba wybrać sposób utrzymywania zmian Nexus względem drzewa Chromium (≈ 40 mln linii, ≈ 450 tys.
plików), tak by przeniesienie na nową wersję trwało dni, a nie tygodnie.

## Czynniki decyzji

- czas i koszt przejścia na nową wersję Stable (rebase),
- czytelność różnic względem upstreamu (audyt bezpieczeństwa, licencje),
- rozmiar repozytorium i czas klonowania w CI,
- możliwość testowania kodu Nexus w izolacji,
- zgodność z mechanizmami budowy Chromium (GN, `gclient`).

## Rozważane warianty

1. **Pełna kopia drzewa (fork `chromium/src`)** — wszystkie zmiany jako commity w kopii repozytorium.
2. **Nakładka: łatki `git diff` + nadpisania + własne cele GN** (wzorzec `brave-core`, `ungoogled-chromium`).
3. **Wyłącznie zewnętrzne cele GN bez łatek** (np. `//nexus` dołączany przez `gclient custom_deps`).

## Decyzja

Wybrano wariant 2. Repozytorium `nexus-one-browser` zawiera:

| Katalog | Rola |
|---|---|
| `CHROMIUM_VERSION`, `CHROMIUM_REVISION` | przypięta wersja i skrót commitu upstreamu |
| `patches/` | łatki `git diff` na drzewo Chromium, numerowane, każda z nagłówkiem opisu; nakładane `git apply --3way` |
| `overrides/` | pliki kopiowane 1:1 do drzewa (zasoby graficzne, `BRANDING`) — gdy łatka byłaby większa niż plik |
| `nexus/` | kod Nexus (C++, Mojo, GN, WebUI) wkopiowany jako `//nexus` w drzewie Chromium (dowiązanie symboliczne) |
| `scripts/` | `sync.sh`, `apply-patches.sh`, `build.sh`, `package.sh`, `update-patches.sh` |

Zasada minimalnych łatek: kod Nexus żyje w `//nexus`; łatki w drzewie Chromium ograniczają się do punktów
zaczepienia (rejestracja fabryk, wpisy GN `deps`, przełączniki flag, podmiana stałych).

## Konsekwencje

- Dobre: przejście na nową wersję = `sync.sh` + `apply-patches.sh`; konflikty dotyczą wyłącznie punktów
  zaczepienia, widocznych jako odrzucone hunki `--3way`.
- Dobre: repozytorium ma kilka MB zamiast ≈ 60 GB; CI klonuje je w sekundach, drzewo Chromium jest cache'owane.
- Dobre: różnice względem upstreamu są jawne i przeglądalne (każda łatka = jeden temat).
- Złe: łatki wymagają dyscypliny (`update-patches.sh` regeneruje je z drzewa roboczego).
- Złe: narzędzia IDE widzą kod Nexus dopiero po `sync.sh` i dowiązaniu `//nexus`.

## Porównanie wariantów

| Kryterium | Fork drzewa | Nakładka (wybrana) | Tylko cele GN |
|---|---|---|---|
| Koszt rebase co 4 tyg. | wysoki (merge 30–60 tys. commitów) | niski (tylko punkty zaczepienia) | najniższy |
| Zakres możliwych zmian | pełny | pełny | niewystarczający: branding, Sync, polityki wymagają zmian w `//chrome` |
| Rozmiar repozytorium | ≈ 60 GB | kilka MB | kilka MB |
| Audyt różnic | trudny (historia wymieszana) | łatwy (katalog `patches/`) | łatwy |
| Wzorzec produkcyjny | Vivaldi (częściowo) | Brave, ungoogled-chromium, Thorium | brak |

Wariant 3 odrzucono: rebranding (`chrome/app/theme`), przekierowanie Sync i usunięcie usług Google wymagają
zmian w istniejących plikach.

## Potwierdzenie

Bramka F8: `scripts/sync.sh && scripts/apply-patches.sh && scripts/build.sh linux-x64` na czystym katalogu
daje uruchamialny plik `nexus-one`. CI sprawdza, że każda łatka nakłada się bez odrzuceń na `CHROMIUM_REVISION`.
