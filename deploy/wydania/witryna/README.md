# Łatki wydań witryny (repozytorium `/danaco-projects/danaco-nexus-1.0/nexus/witryna/repozytorium`)

Witryna ma własne repozytorium i własne skrypty wydań (`wydania/*.sh`). Zmiany planu naprawy,
które jej dotyczą, leżą tu jako łatki do nałożenia w repozytorium witryny — tor wydań aplikacji
nie zmienia cudzego drzewa roboczego.

| Łatka | Zadanie | Co zmienia |
|---|---|---|
| `0001-Z45-wersja-witryny-tylko-ze-stanu-zatwierdzonego.patch` | Z45 | `wydania/zbuduj.sh`: odmowa przy niezatwierdzonych zmianach i plikach nieśledzonych oraz przy commicie spoza gałęzi zdalnych; `--podglad` buduje mimo to wersję do obejrzenia (plik `WYDANIE-PODGLAD`); `WYDANIE-ZMIANY` zapisywany zawsze (pusty, gdy drzewo czyste). `.gitignore`: `.tmp-*/` — robocze drzewa gita zakładane obok (dziś `.tmp-seo-latki/`), które inaczej zatrzymałyby budowę w drzewie wspólnym. |

## Nałożenie

```bash
cd /danaco-projects/danaco-nexus-1.0/nexus/witryna/repozytorium
git apply --check <ścieżka>/0001-Z45-wersja-witryny-tylko-ze-stanu-zatwierdzonego.patch
git apply <ścieżka>/0001-Z45-wersja-witryny-tylko-ze-stanu-zatwierdzonego.patch
git commit -am "Z45: wersja witryny tylko ze stanu zatwierdzonego i wypchniętego"
```

`git apply --check` przechodzi 29.09.2026 na `etap-1/szkielet` (ec6deeb) i na
`seo/wdrozenie-planu` (6f316db, łatki SEO 0001–0007 nałożone) — łatka nie dotyka bloku bramki.

**Skutek od razu po nałożeniu:** `etap-1/szkielet` jest 7 commitów przed `origin/etap-1/szkielet`,
więc budowa wersji z tej gałęzi odmówi, dopóki gałąź nie zostanie wypchnięta (albo do
podglądu: `wydania/zbuduj.sh --podglad`). Promocja wersji z `WYDANIE-PODGLAD` nie jest jeszcze
blokowana w `wydania/wypchnij.sh` witryny — to dalszy krok (odpowiednik Z47 dla witryny).

## Jak sprawdzone

0001: na atrapie repozytorium witryny z lokalnym „origin” (skrypt z łatką, `uklad.sh` z witryny,
atrapy `pnpm` i `astro`, `--migawka --bez-bramki`): stan czysty i wypchnięty → wersja
z pustym `WYDANIE-ZMIANY`; zmieniony plik śledzony → kod 1 („ODMOWA: drzewo robocze…”);
`--podglad` z tego samego stanu → wersja z `WYDANIE-ZMIANY` i `WYDANIE-PODGLAD`; plik
nieśledzony → kod 1; commit niewypchnięty → kod 1 („nie jest na żadnej gałęzi zdalnej”);
bez pozostałości `*.tmp` w magazynie wersji. `shellcheck -x` bez zgłoszeń.
