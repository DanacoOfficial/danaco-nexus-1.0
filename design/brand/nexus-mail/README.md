<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Marka: księga znaku i portfolio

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
| **Tytuł** | Marka: księga znaku i portfolio |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | projektant, deweloper aplikacji web, desktop i mobile, osoba przygotowująca materiały z logo |
| **Przeznaczenie** | Wskazuje plansze księgi znaku i portfolio makiet użycia, aby odbiorca znalazł rysunek właściwy dla swojego zadania. |
| **Zakres** | katalogi `brand-book/` i `portfolio/` oraz sposób ich odtworzenia |
| **Poza zakresem** | tekst księgi znaku ([Księga znaku](../../../design/brand/nexus-mail/design-system/brand-book.md)), definicja znaku i zasoby (`packages/nexus-mail-brand/`) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Mail](../../../docs/architecture/nexus-mail/README.md) |
| **Dokumenty powiązane** | [Księga znaku](../../../design/brand/nexus-mail/design-system/brand-book.md) · [Plansze księgi znaku](brand-book/README.md) · [Portfolio](portfolio/README.md) · [Pakiet brand](../../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `packages/nexus-mail-brand/scripts/build-book.py` · `packages/nexus-mail-brand/scripts/build-portfolio.py` |
| **Zasada nadrzędna** | Gdy plansza i tekst księgi znaku różnią się, rozstrzyga tekst księgi, a plansze buduje się ponownie. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Sprzątanie](#4-sprzątanie)
5. [Kryteria odbioru](#5-kryteria-odbioru)

---

## 1. Cel

Rysunki zatwierdzonego znaku Nexus Mail: plansze księgi znaku (idea, konstrukcja, pole ochronne, wersje,
zakazy, barwy) i portfolio makiet użycia (ikona, logowanie, e-mail, strona produktu, sklepy, materiały firmowe).

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści, projektanci i agenci) oraz osoby przygotowujące materiały z logo.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `brand-book/` | osiem plansz księgi znaku (PNG) i jeden plik PDF ([opis](brand-book/README.md)) | `build-book.py` | tak |
| `portfolio/` | siedem plansz makiet użycia znaku (PNG) ([opis](portfolio/README.md)) | `build-portfolio.py` | tak |

---

## 4. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie.
Plansze powstają z generatorów, więc ręcznie ich nie poprawia się. Plików roboczych i kopii tu się nie zostawia.

---

## 5. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy katalog wykazu istnieje i ma własny opis | `ls docs/architecture/nexus/marka` |
| Plansze odpowiadają aktywnemu kierunkowi | porównanie z `packages/nexus-mail-brand/directions/active.txt` |

---

*Koniec dokumentu. Marka: księga znaku i portfolio — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
