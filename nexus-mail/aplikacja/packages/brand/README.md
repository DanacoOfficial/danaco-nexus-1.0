# Nexus Mail — Pakiet brand (`@nexus-mail/brand`)

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Pakiet brand (`@nexus-mail/brand`) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper zasobów znaku, projektant marki, deweloper aplikacji pobierających zasoby znaku |
| **Przeznaczenie** | Opisuje zawartość pakietu znaku i generatora zasobów oraz polecenia, aby deweloper zbudował zasoby wskazanego kierunku i dodał nowy kierunek. |
| **Zakres** | stan wyboru znaku, wykaz plików pakietu, polecenia generatora, pobieranie zasobów przez aplikacje, dodanie lub zmiana kierunku, sprzątanie |
| **Poza zakresem** | reguły użycia znaku ([Księga znaku](../../../dokumentacja/system-projektowy/ksiega-znaku.md)), ocena kierunków ([Kierunki znaku](../../../dokumentacja/system-projektowy/znak-kierunki.md)), komponent `Logo` ([Pakiet design-system](../design-system/README.md)) |
| **Dokument nadrzędny** | [Pakiety klienckie](../README.md) |
| **Dokumenty powiązane** | [Wykaz zasobów marki](dokumentacja/zasoby.md) · [Pięć kierunków do wyboru](dokumentacja/kierunki-2026-10/README.md) · [Cztery warianty litery m](dokumentacja/kierunki-2026-10-m/README.md) · [Cztery konstrukcje litery m](dokumentacja/kierunki-2026-10-m2/README.md) · [Cztery pomysły w gramatyce rodziny](dokumentacja/kierunki-2026-10-m3/README.md) · [Kierunki znaku](../../../dokumentacja/system-projektowy/znak-kierunki.md) · [Księga znaku](../../../dokumentacja/system-projektowy/ksiega-znaku.md) · [Pakiet design-system](../design-system/README.md) |
| **Źródła normatywne** | `aplikacja/packages/brand/directions/` · `aplikacja/packages/brand/scripts/` · [Logotyp Nexus Mail](../../../dokumentacja/adr/0013-logo.md) · [Wybór znaku Nexus Mail](../../../dokumentacja/adr/0089-znak-nexus-mail-wybor.md) |
| **Zasada nadrzędna** | Znak wybrał właściciel (12.10.2026); w użyciu jest wyłącznie kierunek `wysylka-glebia`, a zmiana znaku wymaga nowej decyzji właściciela. |

## Spis treści

1. [Cel i stan wyboru znaku](#1-cel-i-stan-wyboru-znaku)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Polecenia](#4-polecenia)
5. [Dodanie lub zmiana kierunku](#5-dodanie-lub-zmiana-kierunku)
6. [Sprzątanie](#6-sprzątanie)
7. [Kryteria odbioru](#7-kryteria-odbioru)

---

## 1. Cel i stan wyboru znaku

Znak Nexus Mail i generator zasobów. **Znak jest zatwierdzony**: właściciel wybrał 12.10.2026 kierunek
„Wysyłka” w palecie „Głębia” (`directions/wysylka-glebia.json`, status „zatwierdzony”, aktywny w
`directions/aktywny.txt`; decyzja: [Wybór znaku Nexus Mail](../../../dokumentacja/adr/0089-znak-nexus-mail-wybor.md)).
Poprzedni znak (dwa łuki jako m na gradiencie Aurora,
[decyzja o logotypie](../../../dokumentacja/adr/0013-logo.md)) powstał decyzją agenta bez zgody
właściciela i jest zastąpiony. Zasady użycia: [Księga znaku](../../../dokumentacja/system-projektowy/ksiega-znaku.md);
plansze księgi i portfolio: `dokumentacja/marka/` w korzeniu repozytorium.

Kierunki z wcześniejszych rund zostają jako historia wyboru (status „odrzucony przez właściciela”):
`directions/{adres,odebrane,golab,znaczek,dwa-kafle,obecny}.json`, `dokumentacja/kierunki-2026-10/` i zestawy litery m:

| Zestaw | Treść | Stan |
|---|---|---|
| `dokumentacja/kierunki-2026-10-m/` | cztery warianty litery m z własnymi gradientami (decyzja właściciela o literze m) | odrzucony przez właściciela (kształt litery i kolory gradientów) |
| `dokumentacja/kierunki-2026-10-m2/` | cztery konstrukcje litery m (Wstęga, Pióro, Cięcie, Matryca), po dwie palety każda | odrzucony przez właściciela (odejście od tożsamości rodziny Nexus) |
| `dokumentacja/kierunki-2026-10-m3/` | cztery pomysły (Koperta, Pierścień, Łuk i oś, Wysyłka) w gramatyce rodziny Nexus, po dwie palety każdy; rozdział o twardych regułach gramatyki rodziny zapisuje gramatykę jako reguły twarde | wybrano pomysł „Wysyłka” w palecie „Głębia”; pozostałe odrzucone |

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail; zasoby pobierają aplikacje
web, desktop i mobile.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `directions/<id>.json` | definicja jednego znaku w polu 84 × 84: kafel, glify, paleta, tło ikony aplikacji, uzasadnienie i ocena | zespół (git) | tak |
| `directions/aktywny.txt` | identyfikator kierunku, z którego generator korzysta bez `--direction`; ustawiony na `wysylka-glebia` | zespół (git) | tak |
| `reference/` | znaki rodziny (Danaco Nexus, Nexus One) do testu rodziny na planszach | zespół (git) | tak |
| `source/` | znak nadrzędny Danaco Nexus i obrys słowa „mail” (Figtree 500) | zespół (git) | tak |
| `scripts/mark.py` | biblioteka renderująca znak z definicji (kolor, jasny i ciemny, jeden kolor, logo poziome i pionowe, ikona aplikacji) | zespół (git) | tak |
| `scripts/build-assets.py` | generator kompletu zasobów do `dist/<id>/` | zespół (git) | tak |
| `scripts/build-logos.py` | sam zestaw SVG (`build-assets.py --only svg`) | zespół (git) | tak |
| `scripts/build-directions.py` | plansze kierunków do wyboru | zespół (git) | tak |
| `scripts/sync-web.mjs` | kopiuje do aplikacji web (Account Center, panel administratora) ikony karty i znak aktywnego kierunku | zespół (git) | tak |
| `dokumentacja/kierunki-2026-10/` | plansze, SVG kierunków i opis wyboru ([opis](dokumentacja/kierunki-2026-10/README.md)) | `build:directions` | tak |
| `dokumentacja/kierunki-2026-10-m/` | cztery warianty litery m: `przeglad.png`, plansze, SVG, definicje w `zrodla/` i opis ([opis](dokumentacja/kierunki-2026-10-m/README.md)) | `scripts/build-directions.py` | tak |
| `dokumentacja/kierunki-2026-10-m2/` | cztery konstrukcje litery m z dwiema paletami: `przeglad.png`, `rodzina.png`, plansze, SVG, generator w `zrodla/` i opis ([opis](dokumentacja/kierunki-2026-10-m2/README.md)) | `zrodla/generuj.py` | tak |
| `dokumentacja/kierunki-2026-10-m3/` | cztery pomysły w gramatyce rodziny: `przeglad.png`, `rodzina.png`, plansze, SVG, generator w `zrodla/` i opis z regułami gramatyki ([opis](dokumentacja/kierunki-2026-10-m3/README.md)) | `zrodla/generuj.py` | tak |
| `dokumentacja/zasoby.md` | wykaz zasobów i docelowe ścieżki w aplikacjach ([opis](dokumentacja/zasoby.md)) | zespół (git) | tak |
| `dist/<id>/` | zbudowane zasoby kierunku | `pnpm build` | nie (poza git) |
| `zasoby/wysylka-glebia/` | komplet zasobów zatwierdzonego znaku (svg, web, desktop, ios, android, expo, splash, store, email, bimi, `index.json`) do kopiowania przez zespoły aplikacji | `scripts/build-assets.py` | tak |
| `scripts/build-ksiega.py`, `scripts/build-portfolio.py` | plansze księgi znaku (PNG i PDF) i portfolio (`dokumentacja/marka/`) | zespół (git) | tak |

---

## 4. Polecenia

Wymagane: `python3` i `rsvg-convert` (librsvg).

```bash
pnpm --filter @nexus-mail/brand build                      # dist/<aktywny>/
python3 packages/brand/scripts/build-assets.py --direction adres --out /tmp/adres   # próba innego kierunku
pnpm --filter @nexus-mail/brand build:directions           # plansze do dokumentacja/kierunki-2026-10
```

Generator sam niczego nie wdraża do `apps/*`. Aplikacje pobierają zasoby aktywnego kierunku własnym
skryptem:

| Aplikacja | Skrypt |
|---|---|
| desktop | `scripts/brand-assets.mjs` |
| mobile | `scripts/sync-brand.mjs` |
| Account Center i panel administratora | `pnpm sync-brand`, który uruchamia `scripts/sync-web.mjs` przed `dev` i `build` |

Wszystkie skrypty przyjmują tylko kierunek o statusie `zatwierdzony` ([W aplikacjach tylko zatwierdzony kierunek znaku](../../../dokumentacja/adr/0130-approved-mark-direction-only.md)),
a pobrane pliki nie są w git. W użyciu jest kierunek `wysylka-glebia`.

Komplet zasobów zatwierdzonego kierunku leży w git w `zasoby/wysylka-glebia/` (kopia wyjścia
`build-assets.py`, żeby zespoły aplikacji kopiowały pliki bez python3 i rsvg-convert); po zmianie znaku
odtwarza się go poleceniem `pnpm --filter @nexus-mail/brand build` i kopiuje z `dist/<id>/`.
Księgę znaku i portfolio budują `scripts/build-ksiega.py` i `scripts/build-portfolio.py`.
Kierunki odrzucone (w tym `obecny`, gradient Aurora zatwierdzony tylko dla znaku Danaco Nexus) są
odrzucane przez generator; próbę buduje się wyłącznie poleceniem z `--direction <id> --out <katalog poza dist/>`.

---

## 5. Dodanie lub zmiana kierunku

Kierunek to jeden plik JSON; pola opisuje nagłówek `scripts/mark.py`. Elementy glifu zapisuje się
jako SVG z miejscami `{ink}`, `{accent}`, `{uid}` i `{squircle}`. Wersja jednobarwna wymaga, by
rozróżniające przerwy powstały w masce (`monoGlyph`, `monoKnock`, `monoOverlay`); plik BIMI (SVG
Tiny PS) nie dopuszcza masek, więc kierunek z maską dostaje `bimiGlyph`. Generator przerywa pracę
z komunikatem, gdy `bimi.svg` łamie profil.

---

## 6. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym
wykazie. `dist/` jest generowany i nie wchodzi do repozytorium. Plików roboczych, kopii i wyników
uruchomień tu się nie zostawia.

---

## 7. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Generator buduje komplet zasobów aktywnego kierunku | `pnpm --filter @nexus-mail/brand build` i `dist/<aktywny>/index.json` |
| `bimi.svg` mieści się w profilu SVG Tiny PS | komunikat generatora; błąd przerywa budowę |
| Aplikacje web pobierają znak aktywnego kierunku | `pnpm sync-brand` w Account Center i panelu administratora |
| Generator odrzuca kierunek `obecny` bez `--out` poza `dist/` | uruchomienie `build-assets.py --direction obecny` |

---

*Koniec dokumentu. Pakiet brand — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
