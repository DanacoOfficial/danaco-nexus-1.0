<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/portfolio/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Portfolio makiet użycia znaku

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
| **Tytuł** | Portfolio makiet użycia znaku |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | projektant, deweloper aplikacji, osoba przygotowująca materiały z logo, właściciel produktu |
| **Przeznaczenie** | Opisuje plansze portfolio: gdzie i jak znak Nexus Mail występuje na ekranach, w sklepach i na materiałach firmowych. |
| **Zakres** | siedem plansz PNG z makietami użycia znaku |
| **Poza zakresem** | zasady użycia znaku ([Księga znaku](../../../../design/brand/nexus-mail/design-system/brand-book.md)), zrzuty prawdziwych ekranów aplikacji |
| **Dokument nadrzędny** | [Marka: księga znaku i portfolio](../README.md) |
| **Dokumenty powiązane** | [Księga znaku](../../../../design/brand/nexus-mail/design-system/brand-book.md) · [Plansze księgi znaku](../brand-book/README.md) · [Pakiet brand](../../../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `packages/nexus-mail-brand/scripts/build-portfolio.py` · `packages/nexus-mail-brand/assets/dispatch-depth/` |
| **Zasada nadrzędna** | Plansze są rysunkami z treścią przykładową, a nie zrzutami aplikacji; o wyglądzie ekranów rozstrzyga kod aplikacji. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Opisy plansz](#4-opisy-plansz)
5. [Odtworzenie](#5-odtworzenie)
6. [Sprzątanie](#6-sprzątanie)
7. [Kryteria odbioru](#7-kryteria-odbioru)

---

## 1. Cel

Pokazać znak „Wysyłka” w palecie „Głębia” w miejscach, w których użytkownik go zobaczy: na pulpicie
i telefonie, na ekranach logowania, w poczcie, na stronie produktu, w sklepach i na materiałach firmowych.

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści, projektanci i agenci), właściciel produktu oraz osoby przygotowujące
materiały z logo.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `00-review.png` | przegląd: znak, napis, hasło i przystanki gradientu | `build-portfolio.py` | tak |
| `01-icon-desktop-phone.png` | ikona aplikacji na pasku komputera i na ekranie głównym telefonu | `build-portfolio.py` | tak |
| `02-screen-login.png` | ekran logowania Account Center w przeglądarce i w aplikacji mobilnej | `build-portfolio.py` | tak |
| `03-message-email.png` | webmail: lista, czytnik i stopka z podpisem | `build-portfolio.py` | tak |
| `04-page-product.png` | strona główna produktu z nagłówkiem, hasłem i podglądem poczty | `build-portfolio.py` | tak |
| `05-stores.png` | karta aplikacji w App Store i Google Play, grafika funkcji | `build-portfolio.py` | tak |
| `06-materials-letterhead.png` | wizytówki, papier firmowy i koperty | `build-portfolio.py` | tak |

---

## 4. Opisy plansz

| Plansza | Co pokazuje | Wersja znaku | Zasób źródłowy |
|---|---|---|---|
| 00 przegląd | znak, logo poziome, hasło „Poczta z Twojej przestrzeni Nexus”, cztery przystanki gradientu | ciemna na tle Głębia | `svg/` |
| 01 pulpit i telefon | ikona na dokującym pasku z kropką uruchomienia, ikona z licznikiem na ekranie głównym | ikona aplikacji | `desktop/`, `ios/` |
| 02 logowanie | panel z gradientem i znakiem, formularz z logo poziomym; ekran mobilny z logo pionowym | jasna, ciemna, pionowa | `svg/`, `web/` |
| 03 wiadomość | nagłówek z logo poziomym, lista wiadomości, czytnik, podpis ze znakiem 64 px | jasna | `email/`, `svg/` |
| 04 strona produktu | nagłówek z logo, hasło, przyciski w akcencie, makieta poczty na gradiencie, ikona 150 px | jasna | `svg/`, `web/` |
| 05 sklepy | ikona 180 px i 160 px, trzy ekrany promocyjne, grafika funkcji 1024 × 500 px | ikona aplikacji, ciemna | `store/` |
| 06 materiały firmowe | wizytówka w gradiencie, wizytówka biała, papier firmowy, koperty | ciemna, jasna | `svg/` |

Treść na planszach (nazwiska, adresy, tytuły wiadomości, firma) jest przykładowa. Barwa przycisków i akcentów
to `#0B7378` (skala `teal` tokenów interfejsu).

---

## 5. Odtworzenie

```bash
python3 packages/nexus-mail-brand/scripts/build-portfolio.py docs/architecture/nexus/marka/portfolio
```

Polecenie wymaga `rsvg-convert` i tworzy katalog roboczy `.robocze/`, którego nie dodaje się do repozytorium.

---

## 6. Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plansze są generowane,
więc ręcznie ich nie poprawia się. Plików roboczych i kopii tu się nie zostawia.

---

## 7. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Wykaz zawiera siedem plansz PNG | `ls docs/architecture/nexus/marka/portfolio` |
| Każda plansza używa znaku aktywnego kierunku | obejrzenie plansz i porównanie z `packages/nexus-mail-brand/directions/active.txt` |
| Opisy w rozdziale „Opisy plansz” odpowiadają planszom | obejrzenie plansz |

---

*Koniec dokumentu. Portfolio makiet użycia znaku — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
