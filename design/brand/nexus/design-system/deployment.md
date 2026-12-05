<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus/design-system/deployment.md -->
<!-- Responsibility:   Documents deployment.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Wdrożenie systemu projektowego w aplikacji

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI do pracy i rozrywki, działający na serwerze Danaco i otwierany jako aplikacja PWA we własnym oknie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 — wykonanie |
| **Status** | Deweloperski |
| **Data** | 2026-09-20 |

Odsyłacze do plansz, podglądów, zrzutów i plików źródłowych prowadzą do plików drzewa głównego na serwerze, poza gitem (wykaz: [brand/README.md](../README.md)).

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Wdrożenie systemu projektowego — droga tokenu od pliku JSON do piksela na ekranie |
| **Klasa dokumentu** | Opis stanu wykonania |
| **Odbiorcy** | deweloper warstwy klienckiej · projektant · osoba wdrażająca |
| **Przeznaczenie** | Opisuje, w jaki sposób system projektowy, pakiet marki i materiały ruchome są faktycznie użyte w aplikacji, powłoce Nexus Desktop, rozszerzeniu przeglądarki i aplikacji Android. |
| **Zakres** | Łańcuch tokenów, przeniesienie pakietów marki, role semantyczne w kodzie, reguły Aurory, kroje, ikony, materiały ruchome, kontrole |
| **Poza zakresem** | Znaczenie tokenów — [System projektowy](design-system.md); wartości — Tokeny projektowe; treść strony produktu — Specyfikacja strony |
| **Dokument nadrzędny** | [System projektowy](design-system.md) |
| **Źródła normatywne** | `packages/nexus-design-tokens/dist/tokens.css` · `apps/nexus-web/src/styles.css` · `apps/nexus-web/scripts/assets.py` |
| **Zasada nadrzędna** | W kodzie aplikacji nie ma wartości barwy, kroju ani czasu wpisanej wprost. Jest wyłącznie rola semantyczna albo token. |

## Spis treści

1. [Łańcuch tokenów](#1-łańcuch-tokenów)
2. [Przeniesienie pakietów marki](#2-przeniesienie-pakietów-marki)
3. [Role semantyczne w kodzie](#3-role-semantyczne-w-kodzie)
4. [Aurora: gdzie wolno i gdzie nie wolno](#4-aurora-gdzie-wolno-i-gdzie-nie-wolno)
5. [Kroje](#5-kroje)
6. [Znak i ikony aplikacji](#6-znak-i-ikony-aplikacji)
7. [Materiały ruchome i film](#7-materiały-ruchome-i-film)
8. [Powłoki poza przeglądarką](#8-powłoki-poza-przeglądarką)
9. [Stan wykonania w obrazach](#9-stan-wykonania-w-obrazach)
10. [Kontrole](#10-kontrole)
11. [Sprawy otwarte](#11-sprawy-otwarte)

---

## 1. Łańcuch tokenów

```
packages/nexus-design-tokens/*.json ──build.py──▶ packages/nexus-design-tokens/dist/tokens.css
                                            │
                                   zasoby.py │ kopia
                                            ▼
                              apps/nexus-web/src/tokens.css  (wynik, bez edycji)
                                            │ @import
                                            ▼
                              apps/nexus-web/src/styles.css  (@theme inline → Tailwind 4)
                                            │
                     klasy bg-app, text-muted, border-line, bg-accent-fill …
                                            ▼
                             komponenty aplikacji i strona produktu
```

`apps/nexus-web/src/tokens.css` jest wynikiem `apps/nexus-web/scripts/assets.py` i nie podlega
ręcznej edycji; plik jest pominięty w `.gitignore`. Zmiana wartości zaczyna się
w `packages/nexus-design-tokens/*.json`, po niej uruchamia się `python3 packages/nexus-design-tokens/build.py`.

## 2. Przeniesienie pakietów marki

Skrypt `apps/nexus-web/scripts/assets.py` przenosi gotowe pakiety do katalogu publicznego
aplikacji. Uruchamia się automatycznie przed `npm run dev` i `npm run build`
(`predev`, `prebuild`), można też wywołać go wprost: `npm run zasoby`.

| Źródło | Cel w aplikacji | Zawartość |
|---|---|---|
| `packages/nexus-design-tokens/dist/tokens.css` | `apps/nexus-web/src/tokens.css` | wszystkie wartości wizualne |
| `landing/page/typefaces/` | `public/typefaces/` | Figtree, Inter, Cascadia Code (WOFF2) |
| `logo/pwa/` | `public/icons/`, `public/favicon.*`, `public/apple-touch-icon.png` | ikony aplikacji, maskowalne, jednobarwna |
| `logo/svg/` | `public/znak/` | sygnet i logotyp poziomy w dwóch wariantach — tylko to, co aplikacja wczytuje |
| `landing/backgrounds/grafiki/` | `public/tla/` | tła sekcji (AVIF i WebP) oraz ziarno |
| `landing/loading/` | `public/loading/` | ekran ładowania (CSS i skrypt) |
| `motion/przyklady/` | `public/ruch/` | nagrania zachowań interfejsu |
| `promocja/film/wideo/` | `public/film/` | zajawka, film 60 s, napisy PL i EN (SRT prowadzi do VTT) |
| `prezentacja/makiety/` | `public/screenshots/` | zrzuty w oknie instalacji (skalowane) |

Katalogi docelowe są pominięte w `.gitignore` — źródłem prawdy pozostają pakiety.

## 3. Role semantyczne w kodzie

Komponenty odwołują się wyłącznie do warstwy semantycznej. Mapowanie na klasy
Tailwind CSS 4 powstaje w `@theme inline` w `apps/nexus-web/src/styles.css`.

| Rola | Klasa | Użycie |
|---|---|---|
| `--app` | `bg-app` | tło okna |
| `--side` | `bg-side` | pasek boczny, pasek tytułu |
| `--raised` | `bg-raised` | karta, panel |
| `--bubble` | `bg-bubble` | dymek wiadomości użytkownika |
| `--line`, `--line-strong`, `--line-control` | `border-line`, `border-line-strong`, `border-line-control` | obrysy: cichy, mocniejszy, pola formularza |
| `--fg`, `--muted`, `--subtle` | `text-fg`, `text-muted`, `text-subtle` | trzy stopnie tekstu |
| `--accent` | `text-accent` | tekst, odnośnik, ikona akcji |
| `--accent-fill`, `--accent-fill-hover` | `bg-accent-fill`, `hover:bg-accent-fill-hover` | wypełnienie przycisku głównego |
| `--accent-soft` | `bg-accent-soft` | zaznaczenie, tło ikony |
| `--focus-ring` | reguła globalna `:focus-visible` | jeden pierścień fokusu w całym produkcie |
| `--danger`, `--danger-soft`, `--success`, `--warning`, `--info` | `text-danger`, `bg-danger-soft`, … | stany |

**Świadome wyjątki od zakazu odwołań do skal bazowych** (poza wymienionymi w Systemie
projektowym, sekcja „Architektura tokenów”): podświetlanie składni w module Kod (`apps/nexus-web/src/modules/code/code.css`)
potrzebuje ośmiu rozróżnialnych odcieni, więc bierze stopnie 700/900 w motywie jasnym
i 200/300/400 w ciemnym; styl treści e-maila (`apps/nexus-web/src/modules/mail/sanitize.ts`)
wstrzykuje wartości wprost, bo działa w izolowanym drzewie bez zmiennych aplikacji.

**Rozróżnienie `accent` i `accent-fill` jest wiążące.** W motywie ciemnym `--accent`
to `primary-400` — barwa do tekstu na ciemnym tle; biały napis na niej nie spełnia AA.
Wypełnienie przycisku bierze `--accent-fill` (`primary-600`), na którym `--on-accent`
spełnia próg.

## 4. Aurora: gdzie wolno i gdzie nie wolno

Aurora pojawia się wyłącznie tam, gdzie przemawia marka albo pracuje agent
(DESIGN_SYSTEM, sekcja „Aurora i delikatny neon”).

| Miejsce | Klasa | Warunek |
|---|---|---|
| Sygnet, awatar asystenta | `aurora-tlo` | zawsze |
| Przycisk wysyłki | `aurora-tlo glow-ai` | stan gotowy do wysłania |
| Karta kroku narzędzia | `aurora-obrys glow-ai` | krok w toku |
| Karta podagenta | `aurora-obrys glow-ai` | podagent pracuje |
| Drugie zdanie nagłówka strony produktu | `aurora-tekst` | wyłącznie tam |

Poza tą listą Aurora nie występuje. Tekstu nie kładzie się na `aurora-cool`
(biel ma tam 2,57:1) — do wypełnienia z tekstem służy `aurora-chlodna`.

## 5. Kroje

Trzy kroje z pakietu strony produktu, okrojone do łaciny i Latin Extended-A,
serwowane z katalogu aplikacji (`/kroje/`), bez odwołań do usług zewnętrznych.
Figtree wstępnie pobierany w `index.html` razem z Interem, żeby pierwszy rysunek
nagłówka nie trafił na krój zastępczy.

| Krój | Token | Zastosowanie |
|---|---|---|
| Figtree | `--font-family-heading`, klasa `font-heading` | nagłówki `h1`–`h3`, liczby wyróżnione |
| Inter | `--font-family-ui`, klasa `font-sans` | cała reszta interfejsu |
| Cascadia Code | `--font-family-code`, klasa `font-mono` | kod, nazwy narzędzi, ścieżki |

## 6. Znak i ikony aplikacji

Komponent `Logo` podaje sygnet z pakietu (`/znak/symbol.svg`) — nie rysuje znaku
w kodzie. `Mark` daje sam łuk z punktem w kolorze tekstu, `Logotype` — logotyp poziomy
w wariancie dobranym do motywu. Manifest aplikacji wymienia pełny zestaw z `logo/pwa/`:
rozmiary 192–1024, warianty maskowalne i jednobarwny dla ikon motywowanych Androida.

## 7. Materiały ruchome i film

| Materiał | Miejsce | Zachowanie |
|---|---|---|
| Nagrania z `motion/przyklady/` | sekcja „Widać, co robi. I kiedy skończy.” na stronie produktu | `preload="none"`, bez dźwięku, odtwarzanie tylko w polu widzenia |
| Zajawka `nexus-6s` | okno filmu przed odtworzeniem | pętla bez dźwięku, plakat z okładki |
| Film `nexus-60s` | sekcja „Jeden dzień z Nexusem” | odtwarzany po kliknięciu, napisy PL i EN |
| Ekran ładowania | cała aplikacja | skrypt z `landing/loading/`, raz na sesję, tylko gdy start trwa dłużej niż 150 ms |

Tła sekcji i film nie trafiają do pamięci podręcznej aplikacji (`globIgnores`
w konfiguracji PWA) — powłoka offline zostaje lekka.

## 8. Powłoki poza przeglądarką

| Powłoka | Plik | Stan |
|---|---|---|
| Nexus Desktop | `desktop/src/ui/ui.css` | role semantyczne motywu ciemnego, kroje Inter i Cascadia Code dołączone w `desktop/assets/typefaces`, ikona i ikona zasobnika z pakietu marki |
| Rozszerzenie przeglądarki | `extension/src/style.css` | role semantyczne w motywie ciemnym i jasnym; ikony bierze z `apps/nexus-web/public/icons` przy budowie |
| Android | `android/.../res/values/colors.xml`, `drawable/ic_launcher_*.xml`, `drawable/splash_icon.xml`, `drawable/ic_stat_nexus.xml` | role semantyczne, ikona adaptacyjna z gradientem Aurory i warstwą jednobarwną, sygnet marki na ekranie startowym i w powiadomieniach |

## 9. Stan wykonania w obrazach

Zrzuty z budowy produkcyjnej, szerokość 1440 px, motyw ciemny (o ile nie zapisano inaczej).

| Zrzut | Co pokazuje |
|---|---|
| hero | nagłówek strony produktu, Aurora w drugim zdaniu, tło `aurora-mgla` |
| funkcje | siatka bento z kropką rodzaju i nazwami narzędzi |
| ruch | nagrania z `motion/przyklady/` odtwarzane w polu widzenia |
| prywatność | schemat drogi danych i cztery gwarancje na tle `noc-horyzont` |
| powłoka, motyw ciemny | ekran powitalny aplikacji z podpowiedzią palety poleceń |
| praca agenta | obrys Aurory i poświata na wykonywanym kroku, czasy po polsku |
| paleta poleceń | `Ctrl K`: moduły, rozmowy, skróty klawiszowe |
| powłoka, motyw jasny | te same role semantyczne w motywie jasnym |
| cennik | plan dostępny z obrysem akcentu i poświatą, plany „Wkrótce” bez ceny |
| wezwanie końcowe | wezwanie końcowe na tle `luk-okno` |
| portal · cennik portalu | witryna produktowa na tych samych rolach |
| stopka | spięcie strony produktu, portalu i piaskownicy |

## 10. Kontrole

```
cd frontend && npm run zasoby      # przeniesienie pakietów
cd frontend && npx tsc --noEmit    # typy
cd frontend && npx vitest run      # testy jednostkowe
cd frontend && npm run build       # budowa z kontrolą typów
```

Kontrola wizualna: `npx vite build`, serwer statyczny na katalogu `apps/nexus-web/dist`
i zrzuty ekranu w obu motywach oraz w szerokościach 390, 834 i 1440 px.

## 11. Sprawy otwarte

| Sprawa | Stan |
|---|---|
| Ruch sterowany przewijaniem w sekcji „Jedno zdanie. Cztery kroki.” | zrealizowany jako wejście kaskadowe; oś `view-timeline` z prototypu czeka na szerszą obsługę w przeglądarkach |
| Paleta poleceń | podłączona (`Ctrl K`, `apps/nexus-web/src/shell/palette.tsx`): moduły, rozmowy, motyw; pliki i projekty do dołożenia |
| Tła WebGL na żywo z `landing/backgrounds/` | w aplikacji użyte są klatki statyczne (AVIF i WebP); moduły WebGL pozostają w pakiecie |
| Scena produktu w oknie na stronie | statyczna; pętla trzech spraw z prototypu do podpięcia |

---

*Koniec dokumentu. Wdrożenie systemu projektowego — wersja 1.0, 2026-09-20.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
