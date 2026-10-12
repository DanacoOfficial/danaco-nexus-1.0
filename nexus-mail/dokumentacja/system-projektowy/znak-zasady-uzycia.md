# Nexus Mail — Zasady użycia znaku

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
| **Tytuł** | Zasady użycia znaku |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | projektant, deweloper aplikacji web, desktop i mobile, osoba przygotowująca materiały z logo |
| **Przeznaczenie** | Rozstrzyga wersje znaku, pole ochronne, rozmiary minimalne, tła, zakazy i miejsca użycia, a na tej podstawie powstaje księga znaku po wyborze kierunku przez właściciela. |
| **Zakres** | wersje znaku, pole ochronne, rozmiary minimalne, tło i kontrast, zakazy, zastosowania w produkcie, kroki po wyborze znaku |
| **Poza zakresem** | wybór kierunku znaku i jego pomiary ([Kierunki znaku](znak-kierunki.md)), wykaz plików zasobów (`aplikacja/packages/brand/dokumentacja/zasoby.md`), ikony interfejsu ([Ikonografia](ikonografia.md)) |
| **Dokument nadrzędny** | [Księga systemu projektowego](README.md) |
| **Dokumenty powiązane** | [Kierunki znaku](znak-kierunki.md) · [Ikonografia](ikonografia.md) · [Kolor, typografia i układ](kolor-typografia-uklad.md) · [Dostępność](dostepnosc.md) |
| **Źródła normatywne** | `aplikacja/packages/brand/` · `aplikacja/packages/design-system/src/web/logo.tsx` · [decyzja o logotypie](../adr/0013-logo.md) |
| **Zasada nadrzędna** | Wartości liczbowe tego dokumentu obowiązują do chwili potwierdzenia ich na wybranym znaku; potwierdzenie je zastępuje. |

## Spis treści

1. [Stan dokumentu](#1-stan-dokumentu)
2. [Wersje znaku](#2-wersje-znaku)
3. [Pole ochronne](#3-pole-ochronne)
4. [Rozmiary minimalne](#4-rozmiary-minimalne)
5. [Tło i kontrast](#5-tło-i-kontrast)
6. [Zakazy](#6-zakazy)
7. [Zastosowania w produkcie](#7-zastosowania-w-produkcie)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Stan dokumentu

Dokument jest szkieletem do zatwierdzenia po wyborze znaku ([Kierunki znaku](znak-kierunki.md)).
Wybór kierunku ma oznaczenie [DO DECYZJI OPERATORA]. Reguły niezależne od kierunku obowiązują od
razu. Wartości liczbowe są wyprowadzone z pola 84 × 84 j., w którym narysowano wszystkie kierunki,
i po wyborze zostaną potwierdzone na wybranym znaku (w szczególności rozmiar minimalny, który zależy
od rysunku 16 px).

---

## 2. Wersje znaku

| Wersja | Plik (`dist/<kierunek>/svg`) | Zastosowanie |
|---|---|---|
| znak jasny | `mark-jasny.svg` | jasne powierzchnie, ikona aplikacji, favicon |
| znak ciemny | `mark-ciemny.svg` | motywy Dark, AMOLED i Midnight |
| znak jednobarwny | `mark-mono-czarny.svg`, `mark-mono-bialy.svg` | druk jednokolorowy, tłoczenie, ikona powiadomień, wycinanki |
| logo poziome | `logo-horizontal-{light,dark,mono-black,mono-white}.svg` | nagłówek webmaila, stopka, strona logowania |
| logo pionowe | `logo-vertical-*.svg` | ekran startowy, plakat, okładka |
| ikona aplikacji | `app-icon.svg`, `ios/`, `android/`, `desktop/` | systemy operacyjne; kształt maski nadaje system |
| BIMI | `bimi/bimi.svg` | logo w kliencie poczty odbiorcy (SVG Tiny PS, białe tło) |

---

## 3. Pole ochronne

Wokół znaku i logo zostaje wolne pole równe **jednej czwartej wysokości znaku** (21 j. przy znaku
84 j.) z każdej strony. W polu nie ma tekstu, krawędzi ekranu ani innych znaków. W ikonie aplikacji
pole ochronne zapewnia margines pola 66 dp na Androidzie i skala znaku w generatorze.

---

## 4. Rozmiary minimalne

| Zastosowanie | Znak | Logo poziome |
|---|---|---|
| ekran | 16 px (rysunek 16 px osobny, gdy kierunek wymaga) | 20 px wysokości (około 103 px szerokości) |
| nagłówek aplikacji | 32 px | 32 px wysokości |
| stopka wiadomości | 52 px (PNG 1x, 2x, 3x) | 40 px wysokości |
| druk | 8 mm | 10 mm wysokości |

Poniżej 24 px znak stosuje się w wersji jednobarwnej albo z rysunkiem 16 px, jeśli kierunek tego
wymaga (jak perforacja znaczka w kierunku „Znaczek”).

---

## 5. Tło i kontrast

- Znak kolorowy leży na powierzchni o kontraście z kolorem znaku co najmniej 3:1 (WCAG 1.4.11);
  inaczej stosuje się wersję jednobarwną.
- Znaku nie umieszcza się na zdjęciu bez jednolitej podkładki.
- Jasny znak stoi na motywach ciemnych, ciemny na jasnych: przełącza go komponent `Logo` (web)
  i `Logo` z `ThemeProvider` (React Native).

---

## 6. Zakazy

1. Znaku nie rozciąga się, nie pochyla i nie obraca.
2. Nie zmienia się kolorów, kolejności ani proporcji elementów znaku i nie dodaje się cieni,
   obrysów, poświat.
3. Znaku nie ustawia się w nowym kroju i nie zmienia się napisu „nexus mail”.
4. Gradientu znaku nie używa się jako koloru interfejsu: w interfejsie obowiązuje jeden akcent
   (`accent.fill`).
5. Znaku Danaco Nexus ani Nexus One nie przenosi się na Nexus Mail i odwrotnie; rodzinę łączy
   gramatyka, nie kopiowanie.
6. Kierunku niezatwierdzonego przez właściciela nie stosuje się w aplikacjach ani w materiałach
   zewnętrznych.

---

## 7. Zastosowania w produkcie

| Miejsce | Komponent i rozmiar |
|---|---|
| nagłówek webmaila, Account Center, panel administratora | `Logo` z `variant="horizontal"`, 32 px; na wąskim ekranie `variant="signet"` |
| ekran logowania i wylogowania | `Logo` poziome 48 px nad formularzem |
| ekran startowy (mobile, desktop) | pliki z `splash/` i `expo/` |
| favicon i karta przeglądarki | `web/favicon.svg` i `favicon-dark.svg` wybierane przez `prefers-color-scheme` |
| stopka wiadomości | `email/signature-mark@*.png` lub `signature-logo@*.png` |

Stan do chwili wyboru: Account Center i panel administratora pokazują w nagłówku i na ekranie błędu
logowania poziome logo kierunku `neutralny` (komponent `Logo`, znak z `public/brand/logo-mark.json`)
oraz jego ikony karty, pobrane przez `pnpm sync-brand`. Zmiana znaku nie zmienia kodu aplikacji.

Kroki po wyborze znaku przez właściciela:

1. ustawić kierunek w `directions/aktywny.txt` (status `zatwierdzony`) i zbudować zasoby
   generatorem;
2. zbudować aplikacje ponownie (każda pobiera zasoby własnym skryptem synchronizacji);
3. potwierdzić wartości liczbowe tego dokumentu na wybranym znaku, w szczególności rozmiar minimalny
   i potrzebę rysunku 16 px;
4. zastąpić [decyzję o logotypie](../adr/0013-logo.md) nową decyzją i zatwierdzić księgę znaku;
5. dopiero wtedy publikować BIMI i grafiki sklepów.

Zatwierdzona księga znaku zastąpi ten dokument, a jej strony i plansze powstaną z kodu generatora.

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Znak ma kontrast co najmniej 3:1 z powierzchnią, na której stoi | pomiar kontrastu znaku względem tła w każdym motywie |
| Rozmiar minimalny z rozdz. 4 jest potwierdzony na wybranym znaku | podgląd znaku w rozmiarach 16, 24 i 32 px |
| Zasoby wybranego kierunku są zbudowane | `pnpm --filter @nexus-mail/brand build` i `dist/<kierunek>/index.json` |
| Aplikacje web pokazują znak wybranego kierunku | `pnpm sync-brand` w `aplikacja/apps/account-center` i `aplikacja/apps/admin`, następnie obejrzenie nagłówka |

---

*Koniec dokumentu. Zasady użycia znaku — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../aplikacja/LICENSE). Kontakt: support@danaco-group.pl*
