# Zasady użycia znaku

Stan: **szkielet do zatwierdzenia po wyborze znaku** (`znak-kierunki.md`). Reguły niezależne od kierunku obowiązują od razu;
wartości liczbowe są wyprowadzone z pola 84 × 84 j., w którym narysowano wszystkie kierunki, i po wyborze zostaną potwierdzone na wybranym znaku
(w szczególności rozmiar minimalny, który zależy od rysunku 16 px).

## Wersje znaku

| Wersja | Plik (`dist/<kierunek>/svg`) | Zastosowanie |
|---|---|---|
| znak jasny | `mark-jasny.svg` | jasne powierzchnie, ikona aplikacji, favicon |
| znak ciemny | `mark-ciemny.svg` | motywy Dark, AMOLED i Midnight |
| znak jednobarwny | `mark-mono-czarny.svg`, `mark-mono-bialy.svg` | druk jednokolorowy, tłoczenie, ikona powiadomień, wycinanki |
| logo poziome | `logo-horizontal-{light,dark,mono-black,mono-white}.svg` | nagłówek webmaila, stopka, strona logowania |
| logo pionowe | `logo-vertical-*.svg` | ekran startowy, plakat, okładka |
| ikona aplikacji | `app-icon.svg`, `ios/`, `android/`, `desktop/` | systemy operacyjne; kształt maski nadaje system |
| BIMI | `bimi/bimi.svg` | logo w kliencie poczty odbiorcy (SVG Tiny PS, białe tło) |

## Pole ochronne

Wokół znaku i logo zostaje wolne pole równe **jednej czwartej wysokości znaku** (21 j. przy znaku 84 j.) z każdej strony. W polu nie ma tekstu,
krawędzi ekranu ani innych znaków. W ikonie aplikacji pole ochronne zapewnia margines pola 66 dp na Androidzie i skala znaku w generatorze.

## Rozmiary minimalne

| Zastosowanie | Znak | Logo poziome |
|---|---|---|
| ekran | 16 px (rysunek 16 px osobny, gdy kierunek wymaga) | 20 px wysokości (około 103 px szerokości) |
| nagłówek aplikacji | 32 px | 32 px wysokości |
| stopka wiadomości | 52 px (PNG 1x, 2x, 3x) | 40 px wysokości |
| druk | 8 mm | 10 mm wysokości |

Poniżej 24 px znak stosuje się w wersji jednobarwnej lub z rysunkiem 16 px, jeśli kierunek tego wymaga (np. perforacja znaczka).

## Tło i kontrast

- Znak kolorowy leży na powierzchni o kontraście z kolorem znaku co najmniej 3:1 (WCAG 1.4.11); inaczej wersja jednobarwna.
- Nie umieszcza się znaku na zdjęciu bez jednolitej podkładki.
- Jasny znak na motywach ciemnych, ciemny na jasnych: przełącza go komponent `Logo` (web) i `Logo` z `ThemeProvider` (React Native).

## Zakazy

1. Nie rozciągać, nie pochylać, nie obracać znaku.
2. Nie zmieniać kolorów, kolejności ani proporcji elementów znaku i nie dodawać cieni, obrysów, poświat.
3. Nie ustawiać znaku w nowym kroju i nie zmieniać napisu „nexus mail”.
4. Nie używać gradientu znaku jako koloru interfejsu: w interfejsie obowiązuje jeden akcent (`accent.fill`).
5. Nie przenosić znaku Danaco Nexus ani Nexus One na Nexus Mail i odwrotnie; rodzina łączy gramatyka, nie kopiowanie.
6. Nie stosować kierunku niezatwierdzonego przez właściciela w aplikacjach ani materiałach zewnętrznych.

## Zastosowania w produkcie

| Miejsce | Komponent i rozmiar |
|---|---|
| nagłówek webmaila, Account Center, panel administratora | `Logo` z `variant="horizontal"`, 32 px; na wąskim ekranie `variant="signet"` |
| ekran logowania i wylogowania | `Logo` poziome 48 px nad formularzem |
| ekran startowy (mobile, desktop) | pliki z `splash/` i `expo/` |
| favicon i karta przeglądarki | `web/favicon.svg` i `favicon-dark.svg` wybierane przez `prefers-color-scheme` |
| stopka wiadomości | `email/signature-mark@*.png` lub `signature-logo@*.png` |

Stan do chwili wyboru: Account Center i panel administratora pokazują w nagłówku i na ekranie błędu logowania poziome logo kierunku `neutralny` (komponent `Logo`, znak z `public/brand/logo-mark.json`) oraz jego ikony karty, pobrane przez `pnpm sync-brand`. Zmiana znaku
nie zmienia kodu aplikacji.

Po wyborze znaku przez właściciela:

1. ustawić kierunek w `directions/aktywny.txt` (status `zatwierdzony`) i zbudować zasoby generatorem;
2. zbudować aplikacje ponownie (każda pobiera zasoby własnym skryptem synchronizacji);
3. potwierdzić wartości liczbowe tego dokumentu na wybranym znaku, w szczególności rozmiar minimalny i potrzebę rysunku 16 px;
4. zastąpić ADR-0013 nowym ADR i zatwierdzić księgę znaku;
5. dopiero wtedy publikować BIMI i grafiki sklepów.

Zatwierdzona księga znaku (po wyborze) zastąpi ten dokument, a jej strony i plansze powstaną z kodu generatora.
