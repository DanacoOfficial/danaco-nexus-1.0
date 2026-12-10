<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/brand-book/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Plansze księgi znaku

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
| **Tytuł** | Plansze księgi znaku |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | projektant, deweloper aplikacji, osoba przygotowująca materiały z logo |
| **Przeznaczenie** | Wymienia plansze księgi znaku i wskazuje rozdział tekstu księgi, który każda z nich rysuje. |
| **Zakres** | osiem plansz PNG i plik PDF z kompletem plansz |
| **Poza zakresem** | tekst i wartości księgi ([Księga znaku](../../../../design/brand/nexus-mail/design-system/brand-book.md)), makiety użycia ([Portfolio](../portfolio/README.md)) |
| **Dokument nadrzędny** | [Marka: księga znaku i portfolio](../README.md) |
| **Dokumenty powiązane** | [Księga znaku](../../../../design/brand/nexus-mail/design-system/brand-book.md) · [Portfolio](../portfolio/README.md) · [Pakiet brand](../../../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `packages/nexus-mail-brand/scripts/build-book.py` · `packages/nexus-mail-brand/directions/dispatch-depth.json` |
| **Zasada nadrzędna** | Wartości liczbowe na planszach pochodzą z tekstu księgi znaku; gdy się różnią, obowiązuje tekst. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Odtworzenie](#4-odtworzenie)
5. [Sprzątanie](#5-sprzątanie)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Cel

Rysunki do księgi znaku: porównanie z rodziną Nexus, siatka konstrukcji z wymiarami, pole ochronne,
wersje barwne, logo, zakazy i barwy interfejsu.

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści, projektanci i agenci) oraz osoby przygotowujące materiały z logo.

---

## 3. Wykaz

| Plik/katalog | Rola | Rozdział księgi | Kto tworzy | Trwały |
|---|---|---|---|---|
| `README.md` | ten opis | n/d | zespół (git) | tak |
| `01-cover.png` | okładka: znak i tytuł | n/d | `build-book.py` | tak |
| `02-idea-and-family.png` | idea; Danaco Nexus, Nexus One i Nexus Mail obok siebie, cechy wspólne i różne | 1 i „Rodzina Nexus” | `build-book.py` | tak |
| `03-construction.png` | siatka 84 × 84 j. z wymiarami znaku | „Konstrukcja i siatka” | `build-book.py` | tak |
| `04-field-protective.png` | pole ochronne, rozmiary rzeczywiste i minimalne | 4 i 5 | `build-book.py` | tak |
| `05-versions-color.png` | cztery wersje, gradient Głębia, znak na innych tłach | 6 i 7 | `build-book.py` | tak |
| `06-logo.png` | logo poziome i pionowe, napis | 8 | `build-book.py` | tak |
| `07-prohibitions.png` | osiem zakazanych użyć | 9 | `build-book.py` | tak |
| `08-colors-and-typography.png` | skala akcentu, motywy, stany, krój | 7 i 8 | `build-book.py` | tak |
| `brand-book.pdf` | osiem plansz w jednym pliku | 1 do 9 | `build-book.py` | tak |

---

## 4. Odtworzenie

```bash
python3 packages/nexus-mail-brand/scripts/build-book.py docs/architecture/nexus/marka/ksiega-znaku
```

Polecenie wymaga `rsvg-convert` i `pdfunite` i tworzy katalog roboczy `.robocze/`, którego nie dodaje się do repozytorium.

---

## 5. Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plansze są generowane,
więc ręcznie ich nie poprawia się. Plików roboczych i kopii tu się nie zostawia.

---

## 6. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Wykaz zawiera osiem plansz PNG i plik PDF | `ls docs/architecture/nexus/marka/ksiega-znaku` |
| Plik PDF ma osiem stron | `pdfinfo docs/architecture/nexus/marka/brand-book/brand-book.pdf` |
| Wymiary na planszy 03 zgadzają się z tabelą w rozdziale „Konstrukcja i siatka” księgi | porównanie planszy z tekstem |

---

*Koniec dokumentu. Plansze księgi znaku — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
