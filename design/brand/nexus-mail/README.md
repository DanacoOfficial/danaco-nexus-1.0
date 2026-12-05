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
| **Zakres** | katalogi `ksiega-znaku/` i `portfolio/` oraz sposób ich odtworzenia |
| **Poza zakresem** | tekst księgi znaku ([Księga znaku](../../../docs/architecture/nexus-mail/system-projektowy/ksiega-znaku.md)), definicja znaku i zasoby (`aplikacja/packages/brand/`) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Mail](../../../docs/architecture/nexus-mail/README.md) |
| **Dokumenty powiązane** | [Księga znaku](../../../docs/architecture/nexus-mail/system-projektowy/ksiega-znaku.md) · [Plansze księgi znaku](ksiega-znaku/README.md) · [Portfolio](portfolio/README.md) · [Pakiet brand](../../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `aplikacja/packages/brand/scripts/build-ksiega.py` · `aplikacja/packages/brand/scripts/build-portfolio.py` |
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
| `ksiega-znaku/` | osiem plansz księgi znaku (PNG) i jeden plik PDF ([opis](ksiega-znaku/README.md)) | `build-ksiega.py` | tak |
| `portfolio/` | siedem plansz makiet użycia znaku (PNG) ([opis](portfolio/README.md)) | `build-portfolio.py` | tak |

---

## 4. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie.
Plansze powstają z generatorów, więc ręcznie ich nie poprawia się. Plików roboczych i kopii tu się nie zostawia.

---

## 5. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy katalog wykazu istnieje i ma własny opis | `ls dokumentacja/marka` |
| Plansze odpowiadają aktywnemu kierunkowi | porównanie z `aplikacja/packages/brand/directions/aktywny.txt` |

---

*Koniec dokumentu. Marka: księga znaku i portfolio — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../aplikacja/LICENSE). Kontakt: support@danaco-group.pl*
