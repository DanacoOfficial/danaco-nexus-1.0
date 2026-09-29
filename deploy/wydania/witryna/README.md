# Łatki wydań witryny (repozytorium `/danaco/nexus/witryna/repozytorium`)

Witryna ma własne repozytorium i własne skrypty wydań (`wydania/*.sh`). Zmiany planu naprawy,
które jej dotyczą, leżą tu jako łatki do nałożenia w repozytorium witryny — tor wydań aplikacji
nie zmienia cudzego drzewa roboczego.

| Łatka | Zadanie | Co zmienia |
|---|---|---|
| `0001-Z45-wersja-witryny-tylko-ze-stanu-zatwierdzonego.patch` | Z45 | `wydania/zbuduj.sh`: odmowa przy niezatwierdzonych zmianach i plikach nieśledzonych oraz przy commicie spoza gałęzi zdalnych; `--podglad` buduje mimo to wersję do obejrzenia (plik `WYDANIE-PODGLAD`); `WYDANIE-ZMIANY` zapisywany zawsze (pusty, gdy drzewo czyste). `.gitignore`: `.tmp-*/` — robocze drzewa gita zakładane obok (dziś `.tmp-seo-latki/`), które inaczej zatrzymałyby budowę w drzewie wspólnym. |
| `0002-Z46-ciagla-integracja-witryny.patch` | Z46 | Nowy `.github/workflows/ci.yml`: na PR i wypchnięcie na `main` — pnpm 12.4.2 i `pnpm install --frozen-lockfile` z rejestru npm, budowa Astro z migawki `tresci/tresci-portalu.json`, bramka `narzedzia/kontrola/odnosniki.mjs`, Nu Html Checker (vnu-jar 26.9.27, same błędy). Akcje przypięte skrótem commita, `contents: read`, bez sekretów. Bez linkinatora: nie zna przekierowań z konfiguracji Caddy wersji i zgłaszał 33 fałszywe 404 (np. `/portal/blog`). |

## Nałożenie

```bash
cd /danaco/nexus/witryna/repozytorium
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

Łatka 0002 zakłada nowy plik, więc nakłada się niezależnie od 0001 (`git apply --check` na obu
gałęziach). CI zacznie działać po wypchnięciu gałęzi z tym plikiem — to i scalenie
`etap-1/szkielet` przez PR (plan Z46, pkt 2) robi właściciel konta.

## Jak sprawdzone

0002: kroki przepływu wykonane na kopii plików śledzonych witryny (`git archive HEAD`, gałąź
`etap-1/szkielet`) poza serwerową półką pnpm — pnpm 12.4.2 z rejestru npm, `pnpm install
--frozen-lockfile` do własnego magazynu, budowa (35 stron), bramka odnośników (2179 odnośników,
34 adresy mapy, 10 przekierowań — bez błędów), vnu — 0 błędów. `actionlint` bez zgłoszeń,
`zizmor --persona pedantic` bez zgłoszeń (dwie świadome instalacje spoza blokady — pnpm i vnu-jar
w przypiętych wersjach — opisane w pliku).

0001: na atrapie repozytorium witryny z lokalnym „origin” (skrypt z łatką, `uklad.sh` z witryny,
atrapy `pnpm` i `astro`, `--migawka --bez-bramki`): stan czysty i wypchnięty → wersja
z pustym `WYDANIE-ZMIANY`; zmieniony plik śledzony → kod 1 („ODMOWA: drzewo robocze…”);
`--podglad` z tego samego stanu → wersja z `WYDANIE-ZMIANY` i `WYDANIE-PODGLAD`; plik
nieśledzony → kod 1; commit niewypchnięty → kod 1 („nie jest na żadnej gałęzi zdalnej”);
bez pozostałości `*.tmp` w magazynie wersji. `shellcheck -x` bez zgłoszeń.
