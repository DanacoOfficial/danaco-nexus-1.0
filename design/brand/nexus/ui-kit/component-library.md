<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus/ui-kit/component-library.md -->
<!-- Responsibility:   Documents component-library.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Biblioteka komponentów

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI do pracy i rozrywki, działający na serwerze Danaco i otwierany jako aplikacja PWA we własnym oknie: czat z modelem Claude, analiza dokumentów, OCR, poprawa skanów, obróbka zdjęć, wyszukiwanie wiedzy, chmura plików. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 — projekt |
| **Status** | Deweloperski |
| **Data** | 2026-09-19 |

Odsyłacze do plansz, podglądów, zrzutów i plików źródłowych prowadzą do plików drzewa głównego na serwerze, poza gitem (wykaz: [brand/README.md](../README.md)).

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Biblioteka komponentów — przeznaczenie, anatomia, warianty, stany, tokeny, klawiatura, ARIA, treści i API React |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper warstwy klienckiej · projektant · zespół „Produkt i UX” |
| **Przeznaczenie** | Wiążąca specyfikacja każdego komponentu interfejsu Danaco Nexus; z niej powstają komponenty React i ekrany. |
| **Zakres** | Przyciski, pola, pole wiadomości, karty, tabela plików, okna dialogowe, menu, dymki, powiadomienia, znaczniki, awatary, zakładki, postęp, szkielet, pusty stan, nawigacja, paleta poleceń, komponenty czatu i pracy agenta |
| **Poza zakresem** | Wartości i reguły ogólne — [System projektowy](../design-system/design-system.md); tokeny — Tokeny projektowe; rysunek ikon — `ui-kit/icons/`; pełne ekrany i przepływy — zespół „Produkt i UX” |
| **Dokument nadrzędny** | [System projektowy](../design-system/design-system.md) |
| **Dokumenty powiązane** | Tokeny projektowe · Wytyczne ikon · [Wytyczne ruchu](../motion/motion-guidelines.md) |
| **Prototypy odniesienia** | `ui-kit/podglad/*.html` i rendery `*.png` (wykaz w sekcji „Makiety referencyjne”) |
| **Źródła normatywne** | `packages/nexus-design-tokens/dist/tokens.css` · `ui-kit/preview/preview.css` (realizacja referencyjna stanów) · `ui-kit/icons/manifest.json` · WAI-ARIA Authoring Practices 1.2 · WCAG 2.2 |
| **Zasada nadrzędna** | Komponent ma jedną nazwę kanoniczną (kolumna „Komponent” w sekcji „Wykaz komponentów”); ekran, kod i rozmowa używają tej nazwy, a nowy wariant rozszerza istniejący komponent, zamiast tworzyć nowy. |

## Spis treści

1. [Czym jest biblioteka](#1-czym-jest-biblioteka)
   - [1.1 Wzorzec opisu komponentu](#11-wzorzec-opisu-komponentu)
   - [1.2 Wykaz komponentów](#12-wykaz-komponentów)
   - [1.3 Makiety referencyjne](#13-makiety-referencyjne)
   - [1.4 Typy wspólne API](#14-typy-wspólne-api)
2. [Przyciski](#2-przyciski)
   - [2.1 Button](#21-button)
   - [2.2 IconButton](#22-iconbutton)
   - [2.3 ButtonGroup i SegmentedControl](#23-buttongroup-i-segmentedcontrol)
3. [Pola formularzy](#3-pola-formularzy)
   - [3.1 TextField](#31-textfield)
   - [3.2 TextArea](#32-textarea)
   - [3.3 SearchField](#33-searchfield)
   - [3.4 Select](#34-select)
   - [3.5 Checkbox](#35-checkbox)
   - [3.6 RadioGroup](#36-radiogroup)
   - [3.7 Switch](#37-switch)
4. [Pole wiadomości](#4-pole-wiadomości)
   - [4.1 Composer](#41-composer)
   - [4.2 ModelPicker](#42-modelpicker)
5. [Karty](#5-karty)
   - [5.1 FileCard](#51-filecard)
   - [5.2 UploadCard](#52-uploadcard)
   - [5.3 ConversationCard](#53-conversationcard)
   - [5.4 ProjectCard](#54-projectcard)
6. [Tabela plików](#6-tabela-plików)
   - [6.1 FileTable](#61-filetable)
   - [6.2 BulkActionBar](#62-bulkactionbar)
7. [Nakładki](#7-nakładki)
   - [7.1 Dialog](#71-dialog)
   - [7.2 DropdownMenu](#72-dropdownmenu)
   - [7.3 ContextMenu](#73-contextmenu)
   - [7.4 Tooltip](#74-tooltip)
8. [Powiadomienia](#8-powiadomienia)
   - [8.1 Toast](#81-toast)
   - [8.2 NotificationCenter](#82-notificationcenter)
9. [Elementy informacyjne](#9-elementy-informacyjne)
   - [9.1 Badge](#91-badge)
   - [9.2 Tag](#92-tag)
   - [9.3 Avatar](#93-avatar)
   - [9.4 Tabs](#94-tabs)
   - [9.5 Progress i Spinner](#95-progress-i-spinner)
   - [9.6 Skeleton](#96-skeleton)
   - [9.7 EmptyState](#97-emptystate)
   - [9.8 Kbd](#98-kbd)
10. [Nawigacja](#10-nawigacja)
    - [10.1 Sidebar](#101-sidebar)
    - [10.2 Topbar](#102-topbar)
    - [10.3 CommandPalette](#103-commandpalette)
11. [Czat](#11-czat)
    - [11.1 UserMessage](#111-usermessage)
    - [11.2 AssistantMessage](#112-assistantmessage)
    - [11.3 CodeBlock](#113-codeblock)
    - [11.4 SourceCitation i SourceList](#114-sourcecitation-i-sourcelist)
    - [11.5 AttachmentPreview](#115-attachmentpreview)
12. [Praca agenta i pliki](#12-praca-agenta-i-pliki)
    - [12.1 AgentStatus](#121-agentstatus)
    - [12.2 DropZone i DropOverlay](#122-dropzone-i-dropoverlay)
    - [12.3 ToolResult i BeforeAfterCompare](#123-toolresult-i-beforeaftercompare)
13. [Braki i decyzje otwarte](#13-braki-i-decyzje-otwarte)
14. [Kryteria odbioru](#14-kryteria-odbioru)

---

## 1. Czym jest biblioteka

Biblioteka opisuje komponenty, z których zespół „Produkt i UX” składa ekrany, a warstwa
kliencka buduje komponenty React (Radix UI jako podstawa zachowania, Tailwind CSS 4 jako
styl, tokeny z `dist/tokens.css`). Każda wartość w tabelach tokenów jest nazwą tokenu —
nie ma tu kolorów ani rozmiarów wpisanych wprost.

### 1.1 Wzorzec opisu komponentu

| Część | Treść |
|---|---|
| Przeznaczenie | kiedy stosować i kiedy nie (z alternatywą) |
| Anatomia | nazwane części; `?` oznacza część opcjonalną |
| Warianty i rozmiary | lista z kryterium wyboru |
| Stany i tokeny | tabela: stan × część × token |
| Klawiatura i ARIA | role, atrybuty, klawisze, fokus |
| Treści | wzory etykiet i komunikatów |
| Tak / nie | jedna para z realiów produktu |
| API | interfejs TypeScript propsów |

### 1.2 Wykaz komponentów

Nazwy kanoniczne. Ta sama nazwa obowiązuje w kodzie (`<FileCard>`), w dokumentach
i w makietach zespołu „Produkt i UX”.

| Komponent | Nazwa polska | Rozdział | Makieta |
|---|---|---|---|
| `Button` | przycisk | 2.1 | przyciski |
| `IconButton` | przycisk-ikona | 2.2 | przyciski |
| `ButtonGroup` | grupa przycisków | 2.3 | przyciski |
| `SegmentedControl` | przełącznik segmentowy | 2.3 | przyciski, elementy |
| `TextField` | pole tekstowe | 3.1 | pola |
| `TextArea` | obszar tekstu | 3.2 | pola |
| `SearchField` | pole wyszukiwania | 3.3 | pola, tabela |
| `Select` | lista wyboru | 3.4 | pola |
| `Checkbox` | pole wyboru | 3.5 | pola |
| `RadioGroup`, `Radio` | przyciski opcji | 3.6 | pola |
| `Switch` | przełącznik | 3.7 | pola |
| `Composer` | pole wiadomości | 4.1 | pola, nawigacja |
| `ModelPicker` | wybór modelu | 4.2 | pola, dialogi-menu |
| `FileCard` | karta pliku | 5.1 | karty |
| `UploadCard` | karta przesyłania | 5.2 | karty |
| `ConversationCard` | karta rozmowy | 5.3 | karty |
| `ProjectCard` | karta projektu | 5.4 | karty |
| `FileTable` | tabela plików | 6.1 | tabela |
| `BulkActionBar` | pasek działań zbiorczych | 6.2 | tabela |
| `Dialog` | okno dialogowe | 7.1 | dialogi-menu |
| `DropdownMenu` | menu rozwijane | 7.2 | dialogi-menu |
| `ContextMenu` | menu kontekstowe | 7.3 | dialogi-menu |
| `Tooltip` | dymek podpowiedzi | 7.4 | dialogi-menu, przyciski |
| `Toast` | dymek powiadomienia | 8.1 | powiadomienia |
| `NotificationCenter` | centrum powiadomień | 8.2 | powiadomienia |
| `Badge` | znacznik | 9.1 | elementy |
| `Tag` | etykieta | 9.2 | elementy |
| `Avatar` | awatar | 9.3 | elementy |
| `Tabs` | zakładki | 9.4 | elementy |
| `Progress`, `ProgressRing`, `Spinner` | postęp, pierścień postępu, wskaźnik obrotowy | 9.5 | elementy |
| `Skeleton` | szkielet | 9.6 | elementy, tabela |
| `EmptyState` | pusty stan | 9.7 | elementy, tabela |
| `Kbd` | klawisz skrótu | 9.8 | wszystkie |
| `Sidebar`, `SidebarItem` | pasek boczny, pozycja paska | 10.1 | nawigacja |
| `Topbar` | pasek górny | 10.2 | nawigacja |
| `CommandPalette` | paleta poleceń | 10.3 | paleta-polecen |
| `UserMessage` | wiadomość użytkownika | 11.1 | czat |
| `AssistantMessage` | odpowiedź asystenta | 11.2 | czat |
| `CodeBlock` | blok kodu | 11.3 | czat |
| `SourceCitation`, `SourceList` | cytowanie źródła, lista źródeł | 11.4 | czat |
| `AttachmentPreview` | podgląd załącznika | 11.5 | pola, czat |
| `AgentStatus`, `AgentStep` | stan pracy agenta, krok agenta | 12.1 | czat-agent |
| `DropZone`, `DropOverlay` | strefa upuszczania, nakładka upuszczania | 12.2 | czat-agent |
| `ToolResult`, `BeforeAfterCompare` | wynik narzędzia, porównanie przed i po | 12.3 | czat-agent |

### 1.3 Makiety referencyjne

Każda makieta pokazuje oba motywy (ciemny u góry lub po lewej). Źródło HTML leży obok
renderu PNG w `ui-kit/podglad/`; style — `preview.css`, ikony i powielenie motywów —
`podglad.js`. Makiety używają rysunków ikon z `ui-kit/icons/svg/` (wstawionych do `podglad.js`); aplikacja
używa symboli `icon-*` z `ui-kit/icons/sprite.svg`.

| Render | Źródło |
|---|---|
| przyciski.png | przyciski.html |
| pola.png | pola.html |
| karty.png | karty.html |
| tabela.png | tabela.html |
| dialogi-menu.png | dialogi-menu.html |
| elementy.png | elementy.html |
| powiadomienia.png | powiadomienia.html |
| paleta-polecen.png | paleta-polecen.html |
| nawigacja.png | nawigacja.html |
| czat.png | czat.html |
| czat-agent.png | czat-agent.html |

Render makiety:

```bash
node render.js ui-kit/podglad/czat-agent.html ui-kit/podglad/czat-agent.png 1860
# Playwright + $DANACO_NEXUS_1_PROGRAMS_DIR/bin/chrome, deviceScaleFactor 2, pełna wysokość strony
```

### 1.4 Typy wspólne API

```ts
/** Rozmiar kontrolki: xs 28 · sm 32 · md 36 · lg 40 · xl 44 px (layout.json → control.*). */
type ControlSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** Ton znaczeniowy — mapuje się na role semantyczne (accent, success, warning, danger, info). */
type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'ai';

/** Nazwa symbolu z ui-kit/icons/manifest.json bez przedrostka „icon-”, np. 'send', 'attachment'. */
type IconName = string;

/** Rodzaj pliku rozpoznany po typie MIME — decyduje o ikonie i kolorze kafla typu. */
type FileKind = 'pdf' | 'image' | 'document' | 'spreadsheet' | 'audio' | 'video' | 'archive' | 'other';

/** Stan przetwarzania pliku po stronie serwera. */
type ProcessingState =
  | { kind: 'idle' }
  | { kind: 'queued'; position?: number }
  | { kind: 'running'; label: string; progress?: number }   // progress 0–1, brak = nieokreślony
  | { kind: 'done'; label?: string }
  | { kind: 'error'; message: string; retry?: () => void };

/** Skrót klawiszowy zapisany jako lista klawiszy, np. ['Ctrl', 'K']. Na macOS 'Ctrl' → '⌘'. */
type Shortcut = string[];

interface BaseProps {
  className?: string;
  'data-testid'?: string;
}
```

---

## 2. Przyciski

### 2.1 Button

**Przeznaczenie.** Wywołuje działanie w bieżącym widoku. Do przejścia między widokami służy
odsyłacz (`<a>` / `Link`), nie `Button`. Jeden przycisk `primary` na widok lub okno.

**Anatomia.** kontener · ikona początkowa? · etykieta · skrót (`Kbd`)? · ikona końcowa? ·
wskaźnik obrotowy (tylko w stanie ładowania, zastępuje ikonę początkową).

| Wariant | Kryterium wyboru | Przykład |
|---|---|---|
| `primary` | główne działanie widoku lub okna | „Utwórz projekt”, „Zapisz” |
| `secondary` | działanie równorzędne lub wycofanie | „Anuluj”, „Ponów” |
| `ghost` | działanie pomocnicze w gęstym miejscu, paski narzędzi | „Kopiuj”, „Pomiń” |
| `destructive` | działanie nieodwracalne, **tylko w oknie potwierdzenia** | „Usuń 3 pliki” |
| `ai` | uruchomienie pracy asystenta na wskazanej treści | „Streść”, „Popraw jakość skanu” |

| Rozmiar | Wysokość | Odstęp poziomy | Promień | Tekst | Ikona |
|---|---|---|---|---|---|
| `xs` | `--control-xs` | `--space-2` | `--radius-sm` | `label`, `--font-size-xs` | `--icon-size-sm` |
| `sm` | `--control-sm` | `--space-3` | `--radius-sm` | `label` | `--icon-size-sm` |
| `md` (domyślny) | `--control-md` | `--space-4` | `--radius-md` | `label` | `--icon-size-sm` |
| `lg` | `--control-lg` | `--space-5` | `--radius-md` | `label` | `--icon-size-sm` |
| `xl` (dotyk) | `--control-xl` | `--space-6` | `--radius-md` | `label`, `--font-size-md` | `--icon-size-md` |

**Stany i tokeny:**

| Stan | `primary` | `secondary` | `ghost` | `destructive` | `ai` |
|---|---|---|---|---|---|
| spoczynek | tło `accent-fill`, tekst `on-accent`, `shadow-soft` | tło `raised`, obrys `line-strong`, tekst `fg`, `shadow-soft` | tło przezroczyste, tekst `muted` | tło `danger-fill`, tekst `on-accent`, `shadow-soft` | tło `aurora-cool-fill`, tekst `on-accent`, `shadow-glow-ai` |
| wskazanie | tło `accent-fill-hover` | tło `hover` | tło `hover`, tekst `fg` | tło `danger-fill-hover` | nakładka `white` × `--opacity-overlay-hover` |
| wciśnięcie | `accent-fill-hover`, skala `--scale-press`, bez cienia | `hover`, obrys `line-control`, skala `--scale-press` | `hover`, skala `--scale-press` | `danger-fill-hover`, skala `--scale-press` | nakładka × `--opacity-overlay-press`, skala `--scale-press` |
| fokus | obrys `focus-ring` `--border-width-focus`, odsunięcie `--border-width-focus-offset` (wszystkie warianty) | pochodzi z | pochodzi z | pochodzi z | pochodzi z |
| wyłączony | krycie `--opacity-disabled`, bez cienia, `cursor: not-allowed` (wszystkie) | pochodzi z | pochodzi z | pochodzi z | pochodzi z |
| ładowanie | `Spinner` w `currentColor` zamiast ikony, etykieta w formie ciągłej („Zapisuję”), szerokość zamrożona | pochodzi z | pochodzi z | pochodzi z | pochodzi z |

Przejście tła i skali: `--duration-instant`, `--easing-standard`.

**Klawiatura i ARIA.** Element `<button type="button">`. `Enter` i `Spacja` aktywują.
Stan wyłączony: `aria-disabled="true"` zamiast `disabled`, gdy przycisk ma dymek
wyjaśniający powód. Ładowanie: `aria-busy="true"`, nazwa dostępna bez zmian
(„Zapisz”), zmiana treści ogłaszana przez region `status` widoku. Skrót klawiszowy:
`aria-keyshortcuts="Control+Enter"`.

**Treści.** Czasownik, do trzech słów, z liczbą, gdy dotyczy wielu elementów: „Usuń 3 pliki”.
Etykieta w stanie ładowania — ta sama czynność w formie ciągłej: „Zapisuję”, „Streszczam”.

**Tak:** stopka okna: `ghost` „Pomiń” · `secondary` „Anuluj” · `primary` „Utwórz projekt”,
od lewej do prawej, przycisk główny najbliżej prawej krawędzi.
**Nie:** dwa przyciski `primary` obok siebie albo `destructive` bezpośrednio w wierszu tabeli.

```ts
interface ButtonProps extends BaseProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'ai';   // domyślnie 'secondary'
  size?: ControlSize;                                                    // domyślnie 'md'
  iconStart?: IconName;
  iconEnd?: IconName;
  shortcut?: Shortcut;              // pokazywany jako Kbd po etykiecie
  loading?: boolean;
  loadingLabel?: string;            // np. „Zapisuję”; domyślnie etykieta bez zmian
  disabled?: boolean;
  disabledReason?: string;          // treść Tooltip przy aria-disabled
  fullWidth?: boolean;
  type?: 'button' | 'submit';
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;        // etykieta
}
```

### 2.2 IconButton

**Przeznaczenie.** Działanie bez etykiety tekstowej w paskach narzędzi, kartach, wierszach
tabeli i polu wiadomości. Zawsze z `Tooltip` i nazwą dostępną. Gdy działanie jest rzadkie
lub niejednoznaczne — `Button` z etykietą.

**Anatomia.** kontener kwadratowy · ikona · obszar trafienia rozszerzony do
`--control-touch-target` przy `pointer: coarse` (pseudoelement).

| Rozmiar | Kontener | Ikona |
|---|---|---|
| `xs` | `--control-xs` | `--icon-size-sm` |
| `sm` | `--control-sm` | `--icon-size-sm` |
| `md` | `--control-md` | `--icon-size-md` |
| `lg` | `--control-lg` | `--icon-size-md` |

Warianty i stany jak w `Button` (najczęściej `ghost`). Dodatkowy stan **włączony**
(przełącznik narzędzia, na przykład „Pokaż panel”): tło `accent-soft`, ikona `accent`,
`aria-pressed="true"`.

**Klawiatura i ARIA.** `aria-label` obowiązkowy, po polsku, czasownik: „Załącz plik”,
„Więcej działań”. `Tooltip` powtarza nazwę i dokłada skrót.

**Tak:** `IconButton` „Kopiuj” pod odpowiedzią asystenta z dymkiem „Kopiuj · Ctrl C”.
**Nie:** ikona kosza bez nazwy dostępnej i bez dymka.

```ts
interface IconButtonProps extends Omit<ButtonProps, 'children' | 'iconStart' | 'iconEnd' | 'loadingLabel'> {
  icon: IconName;
  label: string;                    // aria-label i treść Tooltip
  pressed?: boolean;                // tryb przełącznika → aria-pressed
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
}
```

### 2.3 ButtonGroup i SegmentedControl

**Przeznaczenie.** `ButtonGroup` łączy powiązane działania (Kopiuj · Ponów · Udostępnij)
albo przełącza widok (Lista · Siatka). `SegmentedControl` wybiera jedną z 2–5 równorzędnych
opcji filtru lub trybu (Wszystkie · Dokumenty · Obrazy). Więcej niż pięć opcji — `Select`
albo `Tabs`.

**Anatomia.** `ButtonGroup`: obramowanie wspólne `line-strong`, `radius-md`, separatory
`line-strong` · przyciski. `SegmentedControl`: tor `side` z obrysem `line`, wypustka
`--space-0-5` · segmenty `control.xs` · wskaźnik wybranego segmentu.

| Stan | Część | Token |
|---|---|---|
| spoczynek | segment / przycisk | tło `raised` (grupa) lub przezroczyste (segment), tekst `muted` |
| wskazanie | segment | tekst `fg` |
| wybrany / wciśnięty | segment | tło `raised`, obrys `line`, `shadow-soft`, tekst `fg` · w grupie: tło `hover`, tekst `fg` |
| fokus | segment | `focus-ring` jak w `Button` |
| wyłączony | segment | `--opacity-disabled` |

**Klawiatura i ARIA.** `ButtonGroup` prowadzi do `role="group"` z `aria-label`; przyciski przełączające
z `aria-pressed`. `SegmentedControl` prowadzi do `role="radiogroup"`, segmenty `role="radio"`,
strzałki lewo/prawo przenoszą wybór, jeden przystanek tabulacji.

**Tak:** „Lista | Siatka” nad tabelą plików. **Nie:** `SegmentedControl` z ośmioma
typami plików, zawijany do dwóch wierszy.

```ts
interface ButtonGroupProps extends BaseProps {
  label: string;                    // aria-label grupy
  size?: Extract<ControlSize, 'xs' | 'sm' | 'md'>;
  children: React.ReactNode;        // Button | IconButton
}

interface SegmentedControlProps<V extends string> extends BaseProps {
  label: string;
  options: { value: V; label: string; icon?: IconName; disabled?: boolean }[];
  value: V;
  onChange: (value: V) => void;
  size?: 'xs' | 'sm';
}
```

---

## 3. Pola formularzy

Wspólne dla wszystkich pól: etykieta nad polem (`label`, `fg`), odstęp `--space-role-stack-tight`,
pomoc pod polem (`caption`, `muted`), komunikat błędu (`caption`, `danger`, ikona
`status-error` 14 px). Obrys pola w spoczynku: `line-control` (≥ 3:1). Tło pola: `app`
(w oknie i karcie — także `app`, co odcina pole od `raised`).

| Stan wspólny pól | Obrys | Tło | Tekst | Dodatki |
|---|---|---|---|---|
| spoczynek | `line-control` | `app` | `fg`; tekst podpowiedzi `subtle` | — |
| wskazanie | `muted` | `app` | `fg` | — |
| fokus | `accent` + cień 1 px `accent` | `app` | `fg`, kursor `accent` | — |
| błąd | `danger` (fokus: + cień 1 px `danger`) | `app` | `fg` | ikona `status-error` w `danger`, komunikat pod polem |
| wyłączony | `line-control` | `app` | `fg` | krycie `--opacity-disabled` |
| tylko do odczytu | `line` | `side` | `muted` | `aria-readonly="true"` |

### 3.1 TextField

**Przeznaczenie.** Jedna linia tekstu: nazwa projektu, adres, klucz. Tekst wielowierszowy —
`TextArea`; wiadomość do asystenta — `Composer`.

**Anatomia.** etykieta · znacznik „opcjonalne”? (`caption`, `subtle`, po prawej) · kontener ·
ikona początkowa? · wartość / tekst podpowiedzi · przycisk czyszczenia? · ikona stanu? · pomoc
lub błąd?

| Rozmiar | Wysokość | Odstęp poziomy | Tekst |
|---|---|---|---|
| `sm` | `--control-sm` | `--space-3` | `body` |
| `md` | `--control-md` | `--space-3` | `body` |
| `lg` | `--control-lg` | `--space-3` | `body` |

**Klawiatura i ARIA.** `<label for>` powiązany z polem; pomoc i błąd w `aria-describedby`;
błąd: `aria-invalid="true"`. Walidacja po opuszczeniu pola, nie przy każdym znaku; po
błędzie — przy każdym znaku, aż do poprawy.

**Treści.** Tekst podpowiedzi to przykład: „Np. Umowy 2026”. Błąd mówi, jak poprawić:
„Wpisz pełny adres, np. jan@firma.pl.”

**Tak:** etykieta „Adres e-mail” nad polem, błąd pod polem. **Nie:** etykieta tylko jako
tekst podpowiedzi — znika przy pisaniu.

```ts
interface TextFieldProps extends BaseProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  description?: string;             // pomoc pod polem
  error?: string;                   // ustawia aria-invalid
  optional?: boolean;               // znacznik „opcjonalne”
  iconStart?: IconName;
  clearable?: boolean;
  size?: 'sm' | 'md' | 'lg';
  type?: 'text' | 'email' | 'password' | 'url' | 'number';
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
}
```

### 3.2 TextArea

**Przeznaczenie.** Tekst wielowierszowy w formularzach: opis projektu, instrukcja dla
asystenta. Minimalna wysokość 96 px (trzy wiersze `body`), rośnie z treścią do 240 px.

**Anatomia.** jak `TextField` · licznik znaków? (`caption`, `subtle`, `--font-numeric-tabular`,
w wierszu etykiety po prawej: „214 / 2000”).

Stany jak w tabeli wspólnej. Licznik ≥ 90% limitu: `warning`; po przekroczeniu: `danger`
i błąd pola.

**Klawiatura i ARIA.** `Enter` — nowy wiersz; `Ctrl Enter` zatwierdza formularz. Licznik
w `aria-describedby`, ogłaszany dopiero przy 90% limitu.

**Tak:** „Instrukcja dla asystenta” z licznikiem 214 / 2000. **Nie:** `TextArea` jako pole
wiadomości czatu — to rola `Composer`.

```ts
interface TextAreaProps extends Omit<TextFieldProps, 'type' | 'iconStart' | 'clearable' | 'size'> {
  minRows?: number;                 // domyślnie 3
  maxRows?: number;                 // domyślnie 10
  maxLength?: number;               // pokazuje licznik
}
```

### 3.3 SearchField

**Przeznaczenie.** Filtrowanie listy lub tabeli w miejscu. Wyszukiwanie globalne — paleta
poleceń (`CommandPalette`).

**Anatomia.** kontener (tło `side`) · ikona `search` (`subtle`) · wartość · `Kbd` „/” w
spoczynku albo przycisk czyszczenia po wpisaniu · wskaźnik obrotowy w trakcie
wyszukiwania po znaczeniu.

**Klawiatura i ARIA.** `role="searchbox"`; `/` przenosi fokus do pola, `Esc` czyści, drugi
`Esc` opuszcza pole. Liczba wyników ogłaszana w regionie `status`: „12 wyników”.

**Tak:** „Szukaj w plikach” nad tabelą z podpowiedzią „Szuka po znaczeniu, nie tylko po
słowach.” **Nie:** pole wyszukiwania bez ikony i bez skrótu, nieodróżnialne od `TextField`.

```ts
interface SearchFieldProps extends BaseProps {
  label: string;                    // nazwa dostępna, np. „Szukaj w plikach”
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcut?: Shortcut;              // domyślnie ['/']
  semantic?: boolean;               // wyszukiwanie po znaczeniu → wskaźnik w trakcie
  searching?: boolean;
  resultCount?: number;
  size?: 'sm' | 'md' | 'lg';
}
```

### 3.4 Select

**Przeznaczenie.** Wybór jednej wartości z 5–30 opcji: język OCR, projekt docelowy. Do
2–5 opcji widocznych naraz — `SegmentedControl` albo `RadioGroup`; więcej niż 30 —
`Select` z polem wyszukiwania w liście (`searchable`).

**Anatomia.** wyzwalacz (wygląd `TextField`) · wartość · ikona `chevron-down` · lista
(`raised`, obrys `line`, `radius-lg`, `shadow-medium`, wypustka `--space-1`,
`--layout-menu-min`) · opcja (`control.sm`, `radius-sm`) · znacznik wyboru `check` w `accent`.

| Stan | Część | Token |
|---|---|---|
| otwarta | wyzwalacz | jak fokus pola, ikona `chevron-up` |
| opcja wskazana / aktywna z klawiatury | opcja | tło `hover` |
| opcja wybrana | opcja | ikona `check` `accent`, tekst `fg` |
| opcja wyłączona | opcja | `--opacity-disabled` |

**Klawiatura i ARIA.** Wzorzec WAI-ARIA „combobox” z listą `listbox`. `Spacja` / `Enter` /
`↓` otwierają; strzałki przenoszą aktywną opcję; wpisanie liter skacze do opcji; `Enter`
wybiera; `Esc` zamyka i przywraca fokus na wyzwalacz. Lista na warstwie `--z-dropdown`
(w oknie dialogowym: `--z-popover`).

**Tak:** „Język OCR: Polski” z pomocą „Wykrywany automatycznie, gdy puste.” **Nie:** natywna
lista systemowa w oknie Tauri/PWA z innym krojem i kolorami.

```ts
interface SelectProps<V extends string> extends BaseProps {
  label: string;
  value: V | null;
  onChange: (value: V) => void;
  options: { value: V; label: string; description?: string; icon?: IconName; disabled?: boolean }[];
  placeholder?: string;
  description?: string;
  error?: string;
  searchable?: boolean;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}
```

### 3.5 Checkbox

**Przeznaczenie.** Zaznaczenie niezależnych opcji i elementów listy (wiersz tabeli, karta
pliku). Natychmiastowe włączenie ustawienia — `Switch`.

**Anatomia.** pole 16 × 16 px (`radius-xs`) · znak `check` 12 px lub `minus` (stan
mieszany) · etykieta? · obszar trafienia min. `--control-sm` (dotyk: `--control-touch-target`).

| Stan | Pole | Znak | Etykieta |
|---|---|---|---|
| nieoznaczone | obrys `line-control`, tło `app` | — | `fg` |
| wskazanie | obrys `muted` | — | `fg` |
| oznaczone | tło i obrys `accent-fill` | `on-accent` | `fg` |
| mieszane | tło i obrys `accent-fill` | `minus`, `on-accent` | `fg` |
| fokus | + obrys `focus-ring` z odsunięciem | pochodzi z | pochodzi z |
| wyłączone | `--opacity-disabled` całości | pochodzi z | pochodzi z |
| błąd | obrys `danger` | — | komunikat `danger` pod grupą |

**Klawiatura i ARIA.** `<input type="checkbox">` albo `role="checkbox"` z `aria-checked`
(`true` / `false` / `mixed`); `Spacja` przełącza. Zaznaczenie wszystkich w nagłówku tabeli
jest `mixed`, gdy zaznaczono część.

**Tak:** „Częściowo (3 z 8)” w nagłówku tabeli jako stan mieszany. **Nie:** pole wyboru
uruchamiające natychmiast działanie serwera („Indeksuj teraz”).

```ts
interface CheckboxProps extends BaseProps {
  checked: boolean | 'mixed';
  onChange: (checked: boolean) => void;
  label?: string;                   // bez etykiety wymagany ariaLabel
  ariaLabel?: string;
  description?: string;
  disabled?: boolean;
  error?: string;
}
```

### 3.6 RadioGroup

**Przeznaczenie.** Jedna opcja z 2–6 wzajemnie wykluczających się, widocznych jednocześnie,
z opisem skutku („Zachowaj oryginał” / „Zastąp oryginał”). Wybór bez opisów i krótki —
`SegmentedControl`.

**Anatomia.** grupa z legendą · przycisk opcji 16 px (`radius-pill`) · kropka wewnętrzna
(obrys 5 px `accent-fill` na tle `on-accent`) · etykieta · opis?.

| Stan | Przycisk | Token |
|---|---|---|
| niewybrany | obrys `line-control`, tło `app` | — |
| wskazanie | obrys `muted` | — |
| wybrany | obrys 5 px `accent-fill`, środek `on-accent` | — |
| fokus | + `focus-ring` | — |
| wyłączony | `--opacity-disabled` | — |

**Klawiatura i ARIA.** `role="radiogroup"` z `aria-labelledby` legendy; jeden przystanek
tabulacji; strzałki zmieniają wybór.

**Tak:** „Wynik poprawy: Zachowaj oryginał · Zastąp oryginał · Zapisz jako kopię”.
**Nie:** przyciski opcji dla włączenia jednej funkcji (tak/nie) — to `Switch`.

```ts
interface RadioGroupProps<V extends string> extends BaseProps {
  legend: string;
  value: V;
  onChange: (value: V) => void;
  options: { value: V; label: string; description?: string; disabled?: boolean }[];
  orientation?: 'vertical' | 'horizontal';
}
```

### 3.7 Switch

**Przeznaczenie.** Włączenie ustawienia, które działa natychmiast (bez „Zapisz”): „Indeksuj
nowe pliki”, „Pamięć między rozmowami”, „Motyw ciemny”.

**Anatomia.** tor 32 × 18 px (`radius-pill`) · uchwyt 12 px · etykieta · opis?.

| Stan | Tor | Uchwyt |
|---|---|---|
| wyłączony (off) | tło `hover`, obrys `line-control` | `muted`, `shadow-soft` |
| włączony (on) | tło i obrys `accent-fill` | `on-accent` |
| fokus | + `focus-ring` | — |
| nieaktywny | `--opacity-disabled` | — |
| zapisywanie | uchwyt z `Spinner` 10 px, `aria-busy` | — |

Ruch uchwytu: `--duration-fast`, `--easing-standard`.

**Klawiatura i ARIA.** `role="switch"`, `aria-checked`; `Spacja` przełącza. Etykieta opisuje
stan włączony („Indeksuj nowe pliki”), nie pytanie.

**Tak:** „Pamięć między rozmowami” zmienia się od razu i pokazuje `Toast` „Pamięć
wyłączona”. **Nie:** przełącznik w formularzu, który wymaga „Zapisz” — to `Checkbox`.

```ts
interface SwitchProps extends BaseProps {
  checked: boolean;
  onChange: (checked: boolean) => void | Promise<void>;   // Promise → stan „zapisywanie”
  label: string;
  description?: string;
  disabled?: boolean;
}
```

---

## 4. Pole wiadomości

### 4.1 Composer

**Przeznaczenie.** Jedyne miejsce, w którym użytkownik pisze do asystenta, dołącza pliki,
wybiera model i narzędzia oraz zatrzymuje pracę agenta. Przyklejone do dołu kolumny
rozmowy (`--z-sticky`), szerokość `--layout-chat`; na ekranie powitalnym wyśrodkowane.

**Anatomia.**

```
┌─ Composer ─ raised · obrys line-strong · radius-xl · shadow-floating · wypustka space-3 ─┐
│ [AttachmentPreview] [AttachmentPreview] [AttachmentPreview …]        ← rząd załączników? │
│ Napisz wiadomość albo upuść plik                                     ← pole (body-lg)    │
│                                                                                           │
│ (+) (≡ Narzędzia) [OCR ×] [✦ Claude Opus ⌄]      ⏎ wyślij · ⇧⏎ nowy wiersz  68/32 000 (↑) │
│  załącz   narzędzia  Tag     ModelPicker          podpowiedź skrótu    licznik   wysyłka   │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

| Część | Tokeny |
|---|---|
| kontener | tło `raised`, obrys `line-strong` `--border-width-thin`, `--radius-xl`, `--shadow-floating`, wypustka `--space-3`, odstęp części `--space-2` |
| pole tekstu | `body-lg`, `fg`; tekst podpowiedzi `subtle`; min. 48 px, rośnie do 40% wysokości okna, potem przewija się |
| pasek narzędzi | `IconButton` `sm` `ghost`; `Tag` aktywnego narzędzia; `ModelPicker` |
| podpowiedź skrótu i licznik | `caption`, `subtle`, `--font-numeric-tabular`; licznik pokazywany od 50% limitu |
| przycisk wysyłki | `--control-md` × `--control-md`, `--radius-md`, ikona `send` `--icon-size-md` z obrysem `--icon-stroke-at-md`; wciśnięcie `--scale-press-strong` |

| Stan | Kontener | Przycisk wysyłki | Inne |
|---|---|---|---|
| pusty | obrys `line-strong` | tło `hover`, ikona `subtle`, `aria-disabled` | podpowiedź skrótu widoczna |
| fokus | obrys `line-control` | jak wyżej | kursor `accent` |
| gotowy do wysłania | obrys `line-control` | tło `aurora`, ikona biała, `shadow-glow-ai` | licznik |
| przesyłanie załączników | bez zmian | `aria-disabled` z dymkiem „Poczekaj na przesłanie plików” | `AttachmentPreview` z `ProgressRing` |
| agent pracuje | bez zmian; pole aktywne (można pisać kolejną wiadomość) | tło `fg`, ikona `stop` wypełniona w kolorze `app`, etykieta „Zatrzymaj” | podpowiedź „Esc zatrzymaj” |
| przeciąganie nad polem | obrys `accent` + cień 1 px `accent` + `shadow-glow-ai` | bez zmian | pole pokazuje „Upuść, aby dołączyć 2 pliki do wiadomości” w `accent` |
| limit znaków bliski (≥ 90%) | bez zmian | bez zmian | licznik `warning` |
| limit przekroczony | obrys `danger` | `aria-disabled` | licznik `danger`, komunikat pod polem |
| wyłączony (brak połączenia) | krycie `--opacity-disabled` | `aria-disabled` | pasek nad polem: „Brak połączenia z serwerem. Ponawiam…” |

**Klawiatura i ARIA.**

| Klawisz | Działanie |
|---|---|
| `Enter` | wysyła (gdy stan „gotowy”) |
| `Shift Enter` | nowy wiersz |
| `Esc` | zatrzymuje pracę agenta (gdy pracuje); w przeciwnym razie zdejmuje fokus |
| `Ctrl U` | otwiera wybór plików |
| `Ctrl V` z obrazem w schowku | dołącza obraz jako załącznik |
| `↑` w pustym polu | edytuje ostatnią własną wiadomość |
| `Ctrl /` | otwiera `ModelPicker` |

Pole: `<textarea aria-label="Wiadomość do asystenta">`, `aria-describedby` wskazuje
podpowiedź skrótu i licznik. Przycisk wysyłki: nazwa „Wyślij”, w trybie pracy „Zatrzymaj”
(`aria-keyshortcuts="Escape"`). Na telefonie (`pointer: coarse`) `Enter` wstawia nowy
wiersz, wysyła wyłącznie przycisk.

**Treści.** Tekst podpowiedzi: „Napisz wiadomość albo upuść plik”; w pracy agenta:
„Odpowiedz, gdy asystent skończy, albo zatrzymaj pracę”. Podpowiedź skrótu:
„⏎ wyślij · ⇧⏎ nowy wiersz”.

**Tak:** przycisk wysyłki w Aurorze dopiero wtedy, gdy jest co wysłać. **Nie:** Aurora na
przycisku wysyłki w pustym polu — gradient przestaje znaczyć „gotowe”.

```ts
interface ComposerProps extends BaseProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (message: { text: string; attachments: AttachmentItem[]; tools: string[]; model: string }) => void;
  onStop?: () => void;
  agentRunning?: boolean;                        // przełącza wysyłkę na „Zatrzymaj”
  attachments: AttachmentItem[];
  onAttach: (files: File[]) => void;
  onRemoveAttachment: (id: string) => void;
  acceptedTypes?: string[];                      // MIME albo rozszerzenia
  maxFileSize?: number;                          // bajty
  tools?: { id: string; label: string; icon: IconName }[];
  activeTools?: string[];
  onToggleTool?: (id: string) => void;
  model: string;
  models: ModelOption[];
  onModelChange: (id: string) => void;
  maxLength?: number;                            // domyślnie 32 000
  placeholder?: string;
  disabled?: boolean;
  disabledReason?: string;
  autoFocus?: boolean;
  variant?: 'docked' | 'hero';                   // przyklejony w rozmowie / wyśrodkowany na powitaniu
}
```

### 4.2 ModelPicker

**Przeznaczenie.** Wybór modelu asystenta w `Composer` i w `Topbar`. Pokazuje model z opisem
zastosowania; model niedostępny jest widoczny, ale wyłączony, z powodem.

**Anatomia.** wyzwalacz `ghost` `sm` (ikona `ai-sparkle` z obrysem `aurora-cool`, nazwa
modelu, `chevron-down` 14 px) · `DropdownMenu` z grupą „Model” · pozycja duża (ikona,
nazwa, opis `caption` `muted`, znacznik `check`) · separator · „Ustawienia modelu”.

Stany pozycji jak w `DropdownMenu`. **Klawiatura:** `Ctrl /` otwiera; wzorzec `menu`
z `menuitemradio` (`aria-checked`).

**Treści.** „Claude Opus — Najlepszy do analizy dokumentów i długich zadań” · „Claude
Sonnet — Szybki, do codziennej pracy” · „Model lokalny — Niedostępny na tym serwerze”.

**Tak:** nazwa modelu przy przycisku wysyłki, zmiana obowiązuje od następnej wiadomości.
**Nie:** identyfikator techniczny `claude-opus-5` jako etykieta.

```ts
interface ModelOption { id: string; label: string; description: string; icon?: IconName; available: boolean; unavailableReason?: string }

interface ModelPickerProps extends BaseProps {
  value: string;
  options: ModelOption[];
  onChange: (id: string) => void;
  placement?: 'composer' | 'topbar';
}
```

---

## 5. Karty

Wspólne dla kart: tło `raised`, obrys `line` `--border-width-thin`, `--radius-lg`,
`--shadow-soft`, przycięcie treści (`overflow: hidden`). Wskazanie kursorem: obrys
`line-strong`, `--shadow-medium`. Zaznaczenie: obrys `accent` + cień 1 px `accent`.
Fokus: `focus-ring` z odsunięciem. Cała karta jest jednym celem kliknięcia; działania
wewnątrz (menu, pole wyboru) są osobnymi przystankami tabulacji.

### 5.1 FileCard

**Przeznaczenie.** Plik w widoku siatki (Pliki, Projekt, wyniki wyszukiwania). W widoku
listy ten sam plik to wiersz `FileTable`.

**Anatomia.**

```
┌──────────────────────────────┐
│ [☐]              (◉)(⋯)     │ ← Checkbox? i działania — widoczne przy wskazaniu, zaznaczeniu, fokusie
│        miniatura 16:10       │ ← podgląd pierwszej strony / obrazu; brak podglądu → kafel typu 40 px
├──────────────────────────────┤
│ umowa-najmu-lokalu.pdf       │ ← nazwa, label 14, jedna linia z wielokropkiem
│ [pdf] PDF · 2,4 MB · 12 stron│ ← metadane caption muted, cyfry tabelaryczne
│ (✓ Zindeksowano)             │ ← Badge stanu przetwarzania albo Progress
└──────────────────────────────┘
```

| Stan przetwarzania | Element | Tokeny |
|---|---|---|
| bezczynny | brak znacznika albo `Badge` neutralny („Oryginał”) | `hover` / `muted` |
| w kolejce | `Badge` `info` z ikoną `schedule` „W kolejce” | `info-soft` / `info` |
| trwający | `Badge` `ai` ze `Spinner` („OCR · strona 3 z 8”) + `Progress` `ai` + procent | `accent-soft` / `accent`, `aurora-cool` |
| zakończony | `Badge` `success` („Zindeksowano”) | `success-soft` / `success` |
| błąd | `Badge` `danger` („Transkrypcja nieudana”) + działanie „Ponów” w menu | `danger-soft` / `danger` |
| ładowanie karty | `Skeleton` miniatury, nazwy, metadanych i znacznika | `hover` / `line` |

| Kafel typu (`FileKind`) | Tło / ikona | Ikona z `ui-kit/icons` |
|---|---|---|
| `pdf` | `danger-soft` / `danger` | `file-pdf` |
| `image` | `info-soft` / `info` | `image` |
| `document` | `accent-soft` / `accent` | `document` |
| `spreadsheet` | `success-soft` / `success` | `file-spreadsheet` |
| `archive` | `warning-soft` / `warning` | `file-archive` |
| `video` | `info-soft` / `info` | `file-video` |
| `audio` | `hover` / `muted` | `file-audio` |
| pozostałe | `hover` / `muted` | `file` |

**Klawiatura i ARIA.** Karta w siatce: `role="gridcell"` w `role="grid"` albo lista
`role="listbox"` z `aria-multiselectable`. Strzałki przenoszą fokus między kartami,
`Spacja` zaznacza, `Enter` otwiera podgląd, `Shift F10` / klawisz menu otwiera
`ContextMenu`. Nazwa dostępna: „umowa-najmu-lokalu.pdf, PDF, 2,4 MB, zindeksowano”.

**Tak:** miniatura skanu z procentem OCR i nazwą kroku. **Nie:** sam wskaźnik obrotowy
na miniaturze, bez nazwy kroku i procentu.

```ts
interface FileItem {
  id: string; name: string; kind: FileKind; mime: string; size: number;
  pages?: number; width?: number; height?: number; durationSec?: number;
  thumbnailUrl?: string; modifiedAt: string; processing: ProcessingState; projectId?: string;
}

interface FileCardProps extends BaseProps {
  file: FileItem;
  selected?: boolean;
  selectable?: boolean;
  onSelect?: (selected: boolean) => void;
  onOpen: (file: FileItem) => void;
  onPreview?: (file: FileItem) => void;
  menu?: ContextMenuItem[];                     // działania pliku (sekcja „ContextMenu”)
  loading?: boolean;                            // Skeleton
}
```

### 5.2 UploadCard

**Przeznaczenie.** Postęp przesyłania pojedynczego pliku na liście przesyłania (panel
„Przesyłanie”, strefa upuszczania, `Composer` w wersji rozwiniętej).

**Anatomia.** wiersz: kafel typu 32 px · nazwa (`label` 14) · metadane postępu
(„1,2 MB z 4,8 MB · 25% · ok. 6 s”, `caption`, cyfry tabelaryczne) · `Progress` · działanie
(„Anuluj przesyłanie” / „Ponów” / „Otwórz”).

| Stan | Obrys | Ikona / kafel | Postęp | Działanie |
|---|---|---|---|---|
| oczekuje | `line` | kafel typu | `Progress` pusty, „Oczekuje” | `IconButton` „Anuluj przesyłanie” |
| trwający | `line` | kafel typu | `Progress` `accent-fill`, procent i czas | „Anuluj przesyłanie” |
| przetwarzanie po przesłaniu | `line` | kafel typu | `Progress` `ai` nieokreślony, „Sprawdzam plik…” | — |
| zakończone | `line` | kafel typu | ikona `status-success` + „Przesłano · 860 KB” w `success` | `Button` `ghost` „Otwórz” |
| błąd | `danger` | kafel `danger-soft` z `status-warning` | komunikat `danger` z przyczyną i radą | `Button` `secondary` „Ponów” + `IconButton` „Usuń z listy” |
| anulowane | `line` | kafel typu, krycie `--opacity-pending` | „Anulowano” `muted` | „Ponów” |

**Klawiatura i ARIA.** Lista `role="list"`; `Progress` jako `role="progressbar"` z
`aria-valuenow` i `aria-valuetext="25%, pozostało około 6 sekund"`. Zakończenie i błąd
ogłaszane w regionie `status` / `alert`.

**Treści.** Błąd rozmiaru: „Plik ma 2,3 GB — limit wynosi 500 MB. Skróć nagranie albo
prześlij je przez chmurę plików.” Błąd typu: „Pliki wykonywalne (.exe) są blokowane.”

**Tak:** anulowanie jednym kliknięciem, bez okna potwierdzenia. **Nie:** błąd „Upload failed
(413)”.

```ts
interface UploadItem { id: string; file: File; loaded: number; total: number; etaSec?: number;
  state: 'pending' | 'uploading' | 'checking' | 'done' | 'error' | 'cancelled'; error?: string }

interface UploadCardProps extends BaseProps {
  item: UploadItem;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onOpen?: (id: string) => void;
}
```

### 5.3 ConversationCard

**Przeznaczenie.** Rozmowa w widoku „Historia”, w projekcie i w wynikach wyszukiwania.
W pasku bocznym rozmowa to `SidebarItem`, nie karta.

**Anatomia.** tytuł (`label` 14, z ikoną `pin` w `accent`, gdy przypięta) · czas (`caption`
`subtle`, po prawej) · wycinek ostatniej odpowiedzi (`body-sm`, `muted`, dwie linie) ·
metadane: liczba plików lub wiadomości, `Badge` projektu · wskaźnik pracy agenta (`puls`
Aurora 8 px), gdy rozmowa ma zadanie trwający.

Stany jak wspólne dla kart; aktywna (otwarta) rozmowa: tło `accent-soft`.

**Klawiatura i ARIA.** Karta jest odsyłaczem (`<a>`) do rozmowy; menu rozmowy
(`IconButton` „Więcej”) — osobny przystanek. Nazwa dostępna: tytuł + czas.

**Tak:** „Analiza umowy najmu lokalu · 14:32 · 2 pliki · Mieszkanie”. **Nie:** identyfikator
rozmowy albo pierwsze zdanie użytkownika jako tytuł, gdy asystent nadał tytuł rzeczowy.

```ts
interface ConversationSummary { id: string; title: string; excerpt: string; updatedAt: string;
  pinned: boolean; fileCount: number; messageCount: number; project?: { id: string; name: string }; agentRunning: boolean }

interface ConversationCardProps extends BaseProps {
  conversation: ConversationSummary;
  active?: boolean;
  href: string;
  menu?: ContextMenuItem[];
}
```

### 5.4 ProjectCard

**Przeznaczenie.** Projekt (zbiór plików, rozmów i instrukcji) w widoku „Projekty”.

**Anatomia.** kafel ikony 40 px (`accent-soft` / `accent`, ikona `folder` albo ikona
wybrana przez użytkownika) · `IconButton` „Więcej” · nazwa (`label`, `--font-size-base`) ·
opis (`body-sm`, `muted`, dwie linie) · metadane („12 plików · 8 rozmów · zmieniono
2 godz. temu”) · `Badge` `ai` „Indeksowanie 40%”, gdy trwa indeksowanie.

Stany jak wspólne dla kart. **Klawiatura i ARIA** jak `ConversationCard`.

**Tak:** opis projektu jako kontekst dla asystenta, widoczny na karcie. **Nie:** kolorowe
tło karty dla wyróżnienia projektu — kolor ma kafel ikony, nie cała karta.

```ts
interface ProjectSummary { id: string; name: string; description?: string; icon?: IconName;
  fileCount: number; conversationCount: number; updatedAt: string; indexing?: { progress: number } }

interface ProjectCardProps extends BaseProps {
  project: ProjectSummary;
  href: string;
  menu?: ContextMenuItem[];
}
```

---

## 6. Tabela plików

### 6.1 FileTable

**Przeznaczenie.** Lista plików z sortowaniem, zaznaczaniem i działaniami zbiorczymi
(widok „Pliki”, pliki projektu). Siatka kart — `FileCard`.

**Anatomia.**

```
[SearchField][Tag filtru]                                   [Lista|Siatka] [Prześlij]
┌──┬──────────────────────────┬──────┬─────────┬──────────────┬───────────────┬───┐
│☐ │ Nazwa ⇅                  │ Typ  │ Rozmiar⇅│ Zmieniono ↓  │ Stan          │   │ ← nagłówek side, 36 px
├──┼──────────────────────────┼──────┼─────────┼──────────────┼───────────────┼───┤
│☑ │ [pdf] umowa-najmu.pdf    │ PDF  │  2,4 MB │ dziś, 14:32  │ ✓ Zindeksowano│ ⋯ │ ← wiersz 44 px
└──┴──────────────────────────┴──────┴─────────┴──────────────┴───────────────┴───┘
                     [ 2 zaznaczone · Pobierz · Przenieś · Usuń · × ]            ← BulkActionBar
```

| Część | Tokeny |
|---|---|
| ramka | tło `raised`, obrys `line`, `--radius-lg` |
| nagłówek | tło `side`, `label` `--font-size-xs`, `muted`; kolumna sortowana `fg` z ikoną kierunku 14 px; przyklejony (`--z-raised`) |
| wiersz | wysokość 44 px (dotyk 48 px), linia `line`, `body` |
| kolumny liczbowe | wyrównanie do prawej, `--font-numeric-tabular` |
| kolumna stanu | `Badge` jak w `FileCard` |

| Stan | Tokeny |
|---|---|
| wiersz pod kursorem | tło `hover`; działania wiersza widoczne |
| wiersz zaznaczony | tło `accent-soft`, `Checkbox` oznaczony |
| wiersz z fokusem | `focus-ring` wewnątrz wiersza (odsunięcie −2 px) |
| sortowanie | nagłówek `fg`, ikona `arrow-down` / `arrow-up`; nagłówki niesortowane z ikoną `sort` w `muted` |
| ładowanie | 4–8 wierszy `Skeleton` w układzie kolumn |
| pusty (brak plików) | `EmptyState` „Brak plików” + „Prześlij pliki” |
| brak wyników | `EmptyState` „Nic nie pasuje do „…”” + „Wyczyść filtry” + `Button` `ai` „Zapytaj asystenta” |
| błąd wczytania | `EmptyState` z ikoną `status-error` w `danger` + „Spróbuj ponownie” |

**Klawiatura i ARIA.** `role="grid"` z `aria-rowcount`, `aria-multiselectable="true"`;
nagłówki sortowalne jako przyciski w `columnheader` z `aria-sort`. Strzałki przenoszą fokus
między wierszami, `Spacja` zaznacza, `Shift ↑/↓` rozszerza zaznaczenie, `Ctrl A` zaznacza
wszystko, `Enter` otwiera, `Delete` otwiera okno usunięcia, klawisz menu — `ContextMenu`.
Tabela ponad 200 wierszy renderuje się wirtualnie; `aria-rowindex` zachowuje numerację.

**Tak:** sortowanie domyślne „Zmieniono ↓”, rozmiar wyrównany do prawej. **Nie:** kolumna
„ID” albo pełna ścieżka na serwerze.

```ts
type FileSortKey = 'name' | 'kind' | 'size' | 'modifiedAt' | 'processing';

interface FileTableProps extends BaseProps {
  files: FileItem[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  sort: { key: FileSortKey; direction: 'asc' | 'desc' };
  onSortChange: (sort: { key: FileSortKey; direction: 'asc' | 'desc' }) => void;
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onOpen: (file: FileItem) => void;
  rowMenu?: (file: FileItem) => ContextMenuItem[];
  emptyState?: React.ReactNode;              // EmptyState dla braku plików lub wyników
  columns?: FileSortKey[];                   // kolejność i widoczność kolumn
  density?: 'default' | 'touch';
}
```

### 6.2 BulkActionBar

**Przeznaczenie.** Działania na zaznaczonych elementach. Pojawia się przy pierwszym
zaznaczeniu, pływa u dołu widoku (`--z-sticky`), znika po wyczyszczeniu.

**Anatomia.** kontener `raised`, obrys `line-strong`, `--radius-lg`, `--shadow-floating` ·
liczba („2 zaznaczone”, `label`) · `Button` `ghost` `sm` z ikonami · działanie destrukcyjne
jako `ghost` z tekstem `danger` (otwiera `Dialog` destrukcyjny) · `IconButton` „Wyczyść
zaznaczenie”.

Wejście: `--duration-base`, `--easing-enter`, przesunięcie `--distance-medium`.
**Klawiatura i ARIA.** `role="toolbar"` z `aria-label="Działania na zaznaczonych"`;
`Esc` czyści zaznaczenie.

**Tak:** „Usuń” otwiera okno „Usunąć 2 pliki na stałe?”. **Nie:** usunięcie natychmiast
z paska zbiorczego.

```ts
interface BulkActionBarProps extends BaseProps {
  count: number;
  actions: { id: string; label: string; icon: IconName; destructive?: boolean; onSelect: () => void }[];
  onClear: () => void;
}
```

---

## 7. Nakładki

### 7.1 Dialog

**Przeznaczenie.** Krótka, przerywalna decyzja w kontekście bieżącego widoku albo krótki
formularz (do pięciu pól). Zadanie wieloetapowe albo wymagające adresu URL — osobny
widok. Informacja bez decyzji — `Toast`.

**Anatomia.** `scrim` (`--z-scrim`) · okno (`--z-dialog`): tło `raised`, obrys `line`,
`--radius-xl`, `--shadow-floating` · głowa: ikona stanu 36 px? (`radius-md`), tytuł (Figtree,
`--font-size-lg`, 600), `IconButton` „Zamknij”? · ciało (`body`, `muted`, wypustka
`--space-6`) · stopka: linia `line`, przyciski do prawej, podpowiedź skrótu? po lewej.

| Wariant | Szerokość | Ikona | Przycisk główny | Zamknięcie `Esc` / kliknięcie w `scrim` |
|---|---|---|---|---|
| `confirm` | `--layout-dialog-sm` | `accent-soft` / `accent` (opcjonalna) | `primary` | tak / tak |
| `form` | `--layout-dialog-md` | brak | `primary`, `Ctrl Enter` | tak / nie, gdy formularz zmieniony (pyta „Odrzucić zmiany?”) |
| `destructive` | `--layout-dialog-sm` | `danger-soft` / `danger`, ikona `delete` | `destructive`; przy usuwaniu > 10 elementów albo projektu — pole potwierdzenia „Wpisz usuń” | tak / nie |
| `preview` | `--layout-dialog-lg` | brak | brak lub `secondary` | tak / tak |

| Stan | Tokeny / zachowanie |
|---|---|
| wejście | `scrim` krycie od 0 do 1 i okno skala `--scale-enter` prowadzi do 1, `--duration-moderate`, `--easing-enter` |
| wyjście | `--duration-base`, `--easing-exit` |
| wysyłanie | przycisk główny w stanie ładowania, pozostałe `aria-disabled` |
| błąd formularza | pola w stanie błędu, fokus na pierwszym błędnym polu |

**Klawiatura i ARIA.** `role="dialog"` (`alertdialog` dla `confirm` i `destructive`),
`aria-modal="true"`, `aria-labelledby` = tytuł, `aria-describedby` = ciało. Fokus przy
otwarciu: pierwsze pole (`form`), przycisk bezpieczny „Anuluj” (`destructive`), przycisk
główny (`confirm`). Pułapka fokusu; `Esc` zamyka; po zamknięciu fokus wraca na element
wywołujący.

**Treści.** Tytuł jako pytanie z liczbą i skutkiem: „Usunąć 3 pliki na stałe?”. Ciało mówi,
co przepadnie i czy da się cofnąć. Przycisk powtarza czasownik tytułu: „Usuń 3 pliki”, nie
„Tak”.

**Tak:** „Zatrzymać pracę agenta?” — „Wykonane kroki zostaną zachowane.” — „Kontynuuj
pracę” / „Zatrzymaj”. **Nie:** okno „Czy na pewno?” z przyciskami „OK” i „Anuluj”.

```ts
interface DialogProps extends BaseProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant?: 'confirm' | 'form' | 'destructive' | 'preview';
  title: string;
  description?: React.ReactNode;
  icon?: IconName;
  confirmLabel?: string;
  cancelLabel?: string;                 // domyślnie „Anuluj”
  onConfirm?: () => void | Promise<void>;
  confirmPhrase?: string;               // np. „usuń” — wymusza wpisanie przed potwierdzeniem
  dirty?: boolean;                      // form: pyta przed odrzuceniem zmian
  children?: React.ReactNode;           // treść formularza
  footerHint?: React.ReactNode;         // np. <Kbd keys={['Ctrl','⏎']} /> utwórz
}
```

### 7.2 DropdownMenu

**Przeznaczenie.** Lista działań albo wyboru otwierana przyciskiem („Więcej”, `ModelPicker`,
menu użytkownika). Wybór wartości formularza — `Select`.

**Anatomia.** kontener `raised`, obrys `line`, `--radius-lg`, `--shadow-medium`, wypustka
`--space-1`, min. `--layout-menu-min` · nagłówek grupy? (`overline`, `subtle`) · pozycja
(`control.sm`, `--radius-sm`, ikona 16 px `muted`, etykieta `body`, skrót `caption` `subtle`,
`chevron-right` dla podmenu, `check` `accent` dla wybranej) · pozycja duża (etykieta + opis
`caption` `muted`) · separator (`line`, pełna szerokość).

| Stan pozycji | Tokeny |
|---|---|
| spoczynek | tło przezroczyste, tekst `fg`, ikona `muted` |
| wskazanie / aktywna z klawiatury | tło `hover` |
| wybrana (`menuitemradio`, `menuitemcheckbox`) | ikona `check` w `accent` |
| destrukcyjna | tekst i ikona `danger`; wskazanie: tło `danger-soft` |
| wyłączona | `--opacity-disabled`, opis powodu w pozycji dużej |

Wejście: krycie i przesunięcie `--distance-small`, `--duration-base`, `--easing-enter`.

**Klawiatura i ARIA.** Wyzwalacz `aria-haspopup="menu"`, `aria-expanded`. `role="menu"`,
pozycje `menuitem` / `menuitemradio` / `menuitemcheckbox`. `↓`/`↑` przenoszą, `→` otwiera
podmenu, `←` zamyka, litera skacze, `Enter` wybiera, `Esc` zamyka i zwraca fokus.

**Tak:** menu „Więcej” rozmowy: Zmień nazwę · Przypnij · Przenieś do projektu · — ·
Usuń. **Nie:** menu z jedną pozycją — wtedy to `Button`.

```ts
interface MenuItem {
  id: string; label: string; description?: string; icon?: IconName; shortcut?: Shortcut;
  destructive?: boolean; disabled?: boolean; checked?: boolean; submenu?: MenuItem[];
  onSelect?: () => void;
}
type MenuEntry = MenuItem | { type: 'separator' } | { type: 'group'; label: string; items: MenuItem[] };

interface DropdownMenuProps extends BaseProps {
  trigger: React.ReactElement;
  items: MenuEntry[];
  align?: 'start' | 'end';
  side?: 'top' | 'bottom';
}
```

### 7.3 ContextMenu

**Przeznaczenie.** Działania na obiekcie pod kursorem (plik, rozmowa, wiadomość) otwierane
prawym przyciskiem, długim dotknięciem albo klawiszem menu. Każda pozycja menu kontekstowego
musi być dostępna także inną drogą (menu „Więcej”, paleta poleceń).

Anatomia, stany i tokeny jak `DropdownMenu`. Kolejność grup dla pliku: podgląd i AI („Podgląd”,
„Zapytaj o ten plik”, „Wykonaj OCR”, „Popraw jakość ›”) · zarządzanie („Zmień nazwę”,
„Pobierz”, „Przenieś do projektu ›”) · destrukcyjne („Usuń”).

**Klawiatura i ARIA.** `Shift F10` i klawisz menu otwierają na elemencie z fokusem; menu
pojawia się przy elemencie, nie w miejscu kursora.

**Tak:** „Zapytaj o ten plik · Ctrl J” z ikoną AI w obrysie `aurora-cool`. **Nie:** menu
kontekstowe przeglądarki zablokowane bez własnego zamiennika.

```ts
type ContextMenuItem = MenuEntry;

interface ContextMenuProps extends BaseProps {
  items: ContextMenuItem[];
  children: React.ReactElement;         // element, na którym otwiera się menu
}
```

### 7.4 Tooltip

**Przeznaczenie.** Krótka nazwa lub skrót dla elementu bez etykiety (`IconButton`) i powód
wyłączenia kontrolki. Treść istotna dla zadania nie trafia do dymka podpowiedzi.

**Anatomia.** kontener: tło `--color-neutral-800` (ciemny) / `--color-neutral-900` (jasny),
tekst `--color-neutral-50`, `caption`, wypustka `--space-1` `--space-2`, `--radius-sm`,
`--shadow-medium`, maks. `--layout-tooltip-max` · `Kbd` w wariancie odwróconym (obrys
`--color-neutral-600`). Wyjątek od zakazu odwołań do skali bazowej: dymek podpowiedzi jest
w obu motywach ciemny (kontrast 13,3:1 i 16,4:1), bo ma być czytelny na każdej powierzchni.

| Stan | Zachowanie |
|---|---|
| pojawienie | po `--delay-tooltip` wskazania albo natychmiast przy fokusie klawiatury; `--duration-fast`, `--easing-enter`, przesunięcie `--distance-nudge` |
| kolejny dymek w ciągu `--delay-tooltip-skip` | bez opóźnienia |
| zamknięcie | opuszczenie elementu i dymka, `Esc`, utrata fokusu |

**Klawiatura i ARIA.** `role="tooltip"`, element z `aria-describedby` (dla nazwy — `aria-label`
na elemencie, dymek jest wtedy wizualnym powtórzeniem). Na urządzeniach dotykowych dymków
podpowiedzi nie ma; nazwa musi wynikać z ikony lub etykiety.

**Tak:** „Załącz plik · Ctrl U”. **Nie:** dymek z akapitem instrukcji i odsyłaczem.

```ts
interface TooltipProps extends BaseProps {
  content: string;
  shortcut?: Shortcut;
  side?: 'top' | 'right' | 'bottom' | 'left';
  delayMs?: number;                     // domyślnie --delay-tooltip
  children: React.ReactElement;
}
```

---

## 8. Powiadomienia

### 8.1 Toast

**Przeznaczenie.** Krótka informacja o zakończonym zdarzeniu, które nie wymaga decyzji:
wynik narzędzia gotowy, błąd w tle, cofnięcie usunięcia, postęp długiej operacji w tle.
Decyzja — `Dialog`; błąd pola — komunikat pod polem.

**Anatomia.** kontener `raised`, obrys `line`, `--radius-lg`, `--shadow-floating`,
szerokość `--layout-toast` · ikona stanu 20 px? · tytuł (`label` 14) · opis? (`body-sm`,
`muted`) · działania? (`Button` `xs`) · `IconButton` „Zamknij”. Stos w prawym dolnym rogu
(telefon: górna krawędź), maks. 3 widoczne, `--z-toast`.

| Wariant | Ikona | Kolor ikony | Czas wyświetlania | Rola |
|---|---|---|---|---|
| `success` | `status-success` | `success` | `--delay-toast` | `status` |
| `error` | `status-error` | `danger` | do zamknięcia | `alert` |
| `warning` | `status-warning` | `warning` | `--delay-toast-long` | `status` |
| `info` | `status-info` | `info` | `--delay-toast` | `status` |
| `progress` | `Spinner` `ai` + `Progress` `ai` | `accent` | do zakończenia, potem przechodzi w `success` | `status` |
| `undo` | ikona działania | `muted` | `--delay-toast-long`; działanie „Cofnij” w `accent` | `status` |

Wskazanie kursorem albo fokus wstrzymuje odliczanie. Wejście: `--duration-moderate`,
`--easing-emphasized`, przesunięcie `--distance-medium`; wyjście `--duration-base`, `--easing-exit`.

**Klawiatura i ARIA.** Region `aria-live` (`polite` / `assertive` dla błędu) istnieje
w dokumencie przed pierwszym dymkiem. `F6` przenosi fokus do regionu dymków; `Esc` zamyka
dymek z fokusem. Dymek z działaniem nie znika, dopóki ma fokus.

**Treści.** Tytuł: co się stało, w czasie przeszłym („Skan poprawiony”). Opis: obiekt
i wynik („skan-faktury-0914.tiff · 4× większa rozdzielczość”).

**Tak:** „Usunięto rozmowę „Plan podróży do Lizbony” · Cofnij”. **Nie:** dymek sukcesu po
każdym zapisaniu przełącznika.

```ts
interface ToastOptions {
  id?: string;
  variant: 'success' | 'error' | 'warning' | 'info' | 'progress' | 'undo';
  title: string;
  description?: string;
  progress?: { value?: number; label?: string };     // variant 'progress'
  actions?: { label: string; onSelect: () => void; icon?: IconName }[];
  durationMs?: number | null;                        // null = do zamknięcia
}

interface ToastApi {
  show: (options: ToastOptions) => string;           // zwraca id
  update: (id: string, options: Partial<ToastOptions>) => void;
  dismiss: (id: string) => void;
}
```

### 8.2 NotificationCenter

**Przeznaczenie.** Trwała historia powiadomień: zakończone zadania agenta, błędy w tle,
automatyzacje, synchronizacja chmury. Otwierana z `Topbar` (`IconButton` „Powiadomienia”
z `Badge` licznika).

**Anatomia.** panel `raised`, obrys `line`, `--radius-xl`, `--shadow-floating`, szerokość
400 px (telefon: pełny ekran) · głowa: tytuł, „Oznacz wszystkie jako przeczytane”,
`IconButton` „Ustawienia powiadomień”, `Tabs` („Wszystkie”, „Nieprzeczytane” z licznikiem,
„Zadania agenta”) · nagłówki dni (`overline`) · pozycja: kafel ikony 32 px w tonie stanu,
tytuł (`label` 14), opis (`body-sm` `muted`), czas (`caption` `subtle`), działanie? ·
kropka nieprzeczytania 6 px `accent` przy lewej krawędzi.

| Stan pozycji | Tokeny |
|---|---|
| nieprzeczytana | kropka `accent`, tytuł `fg` |
| przeczytana | tytuł `muted` |
| wskazanie | tło `hover` |
| pusty | `EmptyState` „Nie masz nowych powiadomień” |

**Klawiatura i ARIA.** Panel `role="dialog"` z `aria-label="Powiadomienia"`; lista
`role="feed"`; strzałki między pozycjami; `Enter` otwiera źródło (rozmowę, plik).

**Tak:** „Agent zakończył pracę — Poprawa skanu i OCR faktury · 4 kroki · 38 s”.
**Nie:** kopia każdego dymka sukcesu z sesji (na przykład „Zapisano ustawienia”).

```ts
interface NotificationItem { id: string; kind: 'agent' | 'error' | 'automation' | 'sync' | 'info';
  tone: Tone; title: string; description?: string; createdAt: string; read: boolean; href?: string;
  action?: { label: string; onSelect: () => void } }

interface NotificationCenterProps extends BaseProps {
  items: NotificationItem[];
  filter: 'all' | 'unread' | 'agent';
  onFilterChange: (filter: 'all' | 'unread' | 'agent') => void;
  onMarkAllRead: () => void;
  onOpenItem: (item: NotificationItem) => void;
}
```

---

## 9. Elementy informacyjne

### 9.1 Badge

**Przeznaczenie.** Nieinteraktywny znacznik stanu lub kategorii: stan przetwarzania pliku,
„Nowe”, licznik. Znacznik, który można usunąć lub kliknąć — `Tag`.

**Anatomia.** kontener 20 px, `--radius-pill`, wypustka `--space-2` · ikona 12 px? albo
kropka 6 px? · tekst `caption` 500.

| Ton | Tło | Tekst i ikona | Przykład |
|---|---|---|---|
| `neutral` | `hover` | `muted` | „Szkic”, „Oryginał” |
| `accent` | `accent-soft` | `accent` | „Nowe” |
| `success` | `success-soft` | `success` | „Zindeksowano” |
| `warning` | `warning-soft` | `warning` | „Niska jakość skanu” |
| `danger` | `danger-soft` | `danger` | „Błąd” |
| `info` | `info-soft` | `info` | „W kolejce” |
| `ai` | `accent-soft`, obrys wewnętrzny 1 px `--color-brand-iris` | `accent`, ikona `ai-sparkle` | „Wygenerowane przez AI”, „OCR · 38%” |
| licznik | `accent-fill` | `on-accent`, cyfry tabelaryczne, min. 18 px | „3”, „99+” |

**Klawiatura i ARIA.** Brak fokusu. Licznik przy ikonie: nazwa dostępna elementu
nadrzędnego zawiera liczbę („Powiadomienia, 3 nieprzeczytane”).

**Tak:** „✓ Zindeksowano” — ikona i słowo. **Nie:** znacznik z samą kropką koloru bez tekstu.

```ts
interface BadgeProps extends BaseProps {
  tone?: Tone;                          // domyślnie 'neutral'
  icon?: IconName;
  dot?: boolean;
  count?: number;                       // wariant licznika; > 99 → „99+”
  loading?: boolean;                    // Spinner 10 px zamiast ikony
  children?: React.ReactNode;
}
```

### 9.2 Tag

**Przeznaczenie.** Interaktywna etykieta: filtr aktywny, narzędzie włączone w `Composer`,
przypisanie pliku do projektu, podpowiedź startowa na ekranie powitalnym.

**Anatomia.** kontener `--control-xs`, obrys `line-strong`, tło `raised`, `--radius-sm` ·
ikona 14 px `subtle`? · tekst `label` · przycisk usunięcia 20 px?.

| Stan | Tokeny |
|---|---|
| spoczynek | obrys `line-strong`, tekst `fg` |
| wskazanie | tło `hover`; przycisk usunięcia pod kursorem — tło `hover` |
| aktywny (filtr, narzędzie) | obrys `accent`, tło `accent-soft`, tekst i ikona `accent` |
| fokus | `focus-ring` |
| wyłączony | `--opacity-disabled` |

**Klawiatura i ARIA.** Etykieta klikalna — `<button>` (`aria-pressed` dla filtra); przycisk
usunięcia osobnym przyciskiem „Usuń filtr: Typ dokumenty”; `Backspace` na etykiecie
z fokusem usuwa ją.

**Tak:** `Tag` „OCR ×” w `Composer` pokazuje, że narzędzie zostanie użyte. **Nie:** `Tag`
jako stan pliku („Zindeksowano”) — to `Badge`.

```ts
interface TagProps extends BaseProps {
  label: string;
  icon?: IconName;
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  removeLabel?: string;                 // domyślnie „Usuń: {label}”
  disabled?: boolean;
}
```

### 9.3 Avatar

**Przeznaczenie.** Tożsamość użytkownika (inicjały lub zdjęcie) i asystenta (znak marki).

| Wariant | Kształt | Wypełnienie | Treść |
|---|---|---|---|
| `user` | koło `--radius-pill` | zdjęcie albo `--color-primary-700` | inicjały `label` 600, `--color-white` |
| `assistant` | superelipsa `--radius-icon` | `--color-brand-aurora` | znak (łuk i punkt), biały, 62% kafla |
| `assistant` w pracy | jak wyżej + `--shadow-glow-ai`, oddech `--duration-ambient` | pochodzi z | pochodzi z |

| Rozmiar | px | Użycie |
|---|---|---|
| `sm` | 24 | pasek boczny zwinięty, wzmianki |
| `md` | 28–32 | wiadomość, pasek boczny |
| `lg` | 40 | profil, karta |
| `xl` | 56 | ekran powitalny |

Kropka stanu 10 px (`success` = połączono) z pierścieniem 2 px w kolorze `app`.

**Klawiatura i ARIA.** Awatar dekoracyjny obok imienia: `aria-hidden="true"`. Samodzielny:
`role="img"` z `aria-label` („Dariusz N.”, „Asystent Nexus”).

**Tak:** znak marki jako awatar asystenta w każdej odpowiedzi. **Nie:** ikona robota
albo zdjęcie stockowe jako awatar asystenta.

```ts
interface AvatarProps extends BaseProps {
  variant?: 'user' | 'assistant';
  name?: string;                        // inicjały i aria-label
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  status?: 'online' | 'offline';
  working?: boolean;                    // assistant: poświata i oddech
}
```

### 9.4 Tabs

**Przeznaczenie.** Przełączanie równorzędnych widoków tej samej treści (typy plików,
filtry powiadomień, sekcje ustawień). Filtr w pasku narzędzi o 2–5 opcjach —
`SegmentedControl`.

**Anatomia.** lista zakładek z linią `line` u dołu · zakładka `--control-md`, `label`,
odstęp `--space-5` · licznik `Badge`? · wskaźnik wybranej: linia `--border-width-thick`
`accent`, `--radius-pill`, przesuwa się `--duration-base`, `--easing-standard`.

| Stan | Tokeny |
|---|---|
| niewybrana | tekst `muted` |
| wskazanie | tekst `fg` |
| wybrana | tekst `fg`, wskaźnik `accent` |
| fokus | `focus-ring` |
| wyłączona | `--opacity-disabled` |

**Klawiatura i ARIA.** Wzorzec `tablist` / `tab` / `tabpanel`; strzałki przenoszą fokus,
aktywacja automatyczna (treść lokalna) albo `Enter` (treść z serwera).

**Tak:** „Wszystkie · Dokumenty 128 · Obrazy · Nagrania”. **Nie:** zakładki jako główna
nawigacja aplikacji — do tego `Sidebar`.

```ts
interface TabsProps<V extends string> extends BaseProps {
  label: string;
  items: { value: V; label: string; count?: number; icon?: IconName; disabled?: boolean }[];
  value: V;
  onChange: (value: V) => void;
  activation?: 'automatic' | 'manual';
}
```

### 9.5 Progress i Spinner

**Przeznaczenie.** `Progress` — postęp określony (przesyłanie, OCR strona po stronie) lub
nieokreślony (sprawdzanie pliku). `ProgressRing` — postęp w małym miejscu (załącznik,
przycisk). `Spinner` — krótkie oczekiwanie bez miary (przycisk w stanie ładowania).

| Element | Wymiar | Tor | Wypełnienie |
|---|---|---|---|
| `Progress` `default` | wysokość 4 px, `--radius-pill` | `hover` | `accent-fill` |
| `Progress` `ai` | 4 px | `hover` | `--color-brand-aurora-cool` |
| `Progress` `success` / `danger` | 4 px | `hover` | `success` / `danger` |
| `Progress` nieokreślony | 4 px | `hover` | odcinek 35% `aurora-cool` w ruchu `--duration-ambient`, `--easing-linear` |
| `ProgressRing` | 20 px, obrys 3 | `hover` | `accent` |
| `Spinner` | 16 px (`sm`), 20 px (`md`), obrys `--border-width-thick` | — | `currentColor`; wariant `ai` — `--color-brand-iris` |

**Klawiatura i ARIA.** `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="100"`,
`aria-valuenow` (pomijane przy nieokreślonym), `aria-valuetext` po polsku („Strona 3 z 8”).
Ograniczenie ruchu: nieokreślony pasek staje się statycznym odcinkiem z pulsowaniem krycia.

**Tak:** „Przesyłanie 3 plików · 62%” nad paskiem. **Nie:** pasek nieokreślony dla
przesyłania, którego postęp jest znany.

```ts
interface ProgressProps extends BaseProps {
  value?: number;                       // 0–1; brak = nieokreślony
  tone?: 'default' | 'ai' | 'success' | 'danger';
  label?: string;                       // widoczna etykieta nad paskiem
  valueText?: string;                   // aria-valuetext
}
interface ProgressRingProps extends BaseProps { value: number; size?: 16 | 20 | 24; label: string }
interface SpinnerProps extends BaseProps { size?: 'sm' | 'md'; tone?: 'current' | 'ai'; label?: string }
```

### 9.6 Skeleton

**Przeznaczenie.** Kształt treści w czasie pierwszego wczytania (lista rozmów, tabela,
karty, odpowiedź przed pierwszym tokenem). Odświeżenie istniejącej treści — krycie
`--opacity-pending`, nie szkielet.

**Anatomia.** prostokąty `--radius-sm` o wysokości wiersza tekstu (12–14 px) i szerokościach
60–92%; koło dla awatara; gradient przesuwu `hover` prowadzi do `line` prowadzi do `hover` (ciemny) /
`hover` prowadzi do `side` prowadzi do `hover` (jasny), `--duration-ambient`, `--easing-linear`.

**Klawiatura i ARIA.** Kontener `aria-busy="true"`, szkielet `aria-hidden="true"`; region
ogłasza „Wczytywanie plików”. Po `--delay-load-timeout` bez danych — komunikat z przyciskiem „Spróbuj ponownie”.

**Tak:** cztery wiersze szkieletu w układzie kolumn tabeli. **Nie:** szkielet dłużej niż
treść się wczytuje — pokazywany dopiero po `--delay-skeleton`.

```ts
interface SkeletonProps extends BaseProps {
  shape?: 'text' | 'circle' | 'rect';
  width?: string;                       // np. '60%'
  height?: string;
  lines?: number;                       // shape 'text'
}
```

### 9.7 EmptyState

**Przeznaczenie.** Pusta lista, brak wyników, brak dostępu, błąd wczytania — zawsze
z następnym krokiem.

**Anatomia.** kafel ikony 56 px (`side`, obrys `line`, `--radius-lg`, ikona `muted`) · tytuł
(`title` w rozmiarze `base`) · opis (`body`, `muted`, maks. 360 px) · działanie główne? ·
działanie AI? (`Button` `ai` „Zapytaj asystenta”).

| Wariant | Ikona | Tytuł | Działanie |
|---|---|---|---|
| `empty` | `folder` | „Brak plików w projekcie” | „Prześlij pliki” (`primary`) |
| `no-results` | `search` | „Nic nie pasuje do „aneks 2025”” | „Wyczyść filtry” + „Zapytaj asystenta” |
| `error` | `status-error` w `danger` | „Nie udało się wczytać plików” | „Spróbuj ponownie” |
| `first-run` | znak marki (`Avatar` `assistant` `xl`) | „Dzień dobry, Dariuszu.” | `Composer` `hero` |

**Klawiatura i ARIA.** Tytuł jako nagłówek poziomu właściwego dla widoku; działanie
otrzymuje fokus, gdy stan pusty zastępuje całą treść widoku.

**Tak:** „Sprawdź pisownię albo szukaj po znaczeniu — asystent przeszuka też treść
dokumentów.” **Nie:** „Brak danych” bez działania.

```ts
interface EmptyStateProps extends BaseProps {
  variant?: 'empty' | 'no-results' | 'error' | 'first-run';
  icon?: IconName;
  title: string;
  description?: string;
  primaryAction?: { label: string; icon?: IconName; onSelect: () => void };
  secondaryAction?: { label: string; onSelect: () => void };
  aiAction?: { label: string; onSelect: () => void };
}
```

### 9.8 Kbd

**Przeznaczenie.** Pokazanie skrótu klawiszowego w menu, dymkach, palecie poleceń,
podpowiedziach `Composer`.

**Anatomia.** klawisz 20 px (w dymku 18 px), min. szerokość 20 px, `--radius-xs`, obrys
`line-strong`, tło `app`, tekst `caption` `muted`, cyfry tabelaryczne · odstęp klawiszy
`--space-0-5`. Wariant `inverse` (w dymku podpowiedzi) — obrys `--color-neutral-600`,
tekst `--color-neutral-300`. Wariant na `primary` — obrys `currentColor`.

Nazwy klawiszy: `Ctrl`, `Shift` (w podpowiedziach `⇧`), `Alt`, `Esc`, `Tab`, `⏎`, `↑`, `↓`,
`Spacja`, `Del`. Na macOS `Ctrl` wyświetla się jako `⌘`, `Alt` jako `⌥`.

**Klawiatura i ARIA.** Element `<kbd>`; element wywoływany skrótem ma `aria-keyshortcuts`.

```ts
interface KbdProps extends BaseProps { keys: Shortcut; variant?: 'default' | 'inverse' | 'on-accent' }
```

---

## 10. Nawigacja

### 10.1 Sidebar

**Przeznaczenie.** Główna nawigacja: marka, nowa rozmowa, wyszukiwanie, sekcje (Czat,
Pliki, Projekty, Wiedza, Automatyzacje, Chmura plików), rozmowy przypięte i ostatnie,
profil i ustawienia.

**Anatomia.**

```
┌ Sidebar 272 px · side · obrys prawy line ┐
│ [znak] danaco nexus                  (⧉) │ ← marka + „Zwiń pasek boczny”
│ [+ Nowa rozmowa           Ctrl N]        │ ← Button secondary sm, pełna szerokość
│  ⌕ Szukaj                  Ctrl K        │ ← otwiera CommandPalette
│ ▌◌ Czat                                  │ ← SidebarItem aktywna: accent-soft, ikona accent
│  ▭ Pliki                   [1 trwający]    │
│  ◇ Projekty · Wiedza · Automatyzacje     │
│  ◇ Chmura plików               ↗         │ ← odsyłacz zewnętrzny (cloud.danaco-nexus.pl)
│ PRZYPIĘTE                                │ ← overline subtle
│  ◆ Plan podróży do Lizbony               │
│ DZISIAJ                                  │
│  Analiza umowy najmu lokalu          •   │ ← puls Aurora: agent pracuje w tej rozmowie
│ ──────────────────────────────────────── │
│ (DN) Dariusz N.                     (≡)  │ ← Avatar, nazwa, ustawienia
└──────────────────────────────────────────┘
```

| Stan `SidebarItem` | Tokeny |
|---|---|
| spoczynek | wysokość `--control-sm`, `--radius-sm`, tekst `muted`, ikona 16 px |
| wskazanie | tło `hover`, tekst `fg` |
| aktywna (`aria-current="page"`) | tło `accent-soft`, tekst `fg`, ikona `accent` |
| rozmowa z pracą agenta | kropka `puls` 8 px Aurora na końcu |
| fokus | `focus-ring` z odsunięciem −2 px |

| Tryb | Szerokość | Próg |
|---|---|---|
| rozwinięty | `--layout-sidebar` | ≥ `lg` |
| kolumna ikon | `--layout-sidebar-rail` (ikony z `Tooltip`) | `md` albo zwinięty ręcznie |
| szuflada | `--layout-sidebar` nad treścią, `scrim`, `--z-sidebar`, wejście `--duration-moderate` | < `md` |

**Klawiatura i ARIA.** `<nav aria-label="Nawigacja główna">`; lista rozmów jako `<ul>`;
`Ctrl B` zwija i rozwija; `Ctrl N` — nowa rozmowa; `Ctrl K` — paleta. Szuflada: pułapka
fokusu, `Esc` zamyka.

**Tak:** ostatnie rozmowy pogrupowane: Dzisiaj · Wczoraj · Ostatnie 7 dni. **Nie:** gradient
Aurora jako tło paska bocznego.

```ts
interface SidebarItemData { id: string; label: string; icon?: IconName; href: string;
  badge?: React.ReactNode; external?: boolean; agentRunning?: boolean; pinned?: boolean }

interface SidebarProps extends BaseProps {
  mode: 'expanded' | 'rail' | 'drawer';
  open?: boolean;                               // drawer
  onModeChange: (mode: 'expanded' | 'rail') => void;
  onOpenChange?: (open: boolean) => void;
  sections: SidebarItemData[];
  pinned: SidebarItemData[];
  recent: { group: string; items: SidebarItemData[] }[];
  activeId?: string;
  user: { name: string; avatarUrl?: string; subtitle?: string };
  onNewConversation: () => void;
  onSearch: () => void;
}
```

### 10.2 Topbar

**Przeznaczenie.** Kontekst bieżącego widoku (tytuł rozmowy i projekt) i działania
widoku (model, powiadomienia, udostępnianie, panel podglądu, więcej).

**Anatomia.** wysokość `--layout-topbar`, tło `glass` + `backdrop-filter: blur(--blur-md)
saturate(140%)`, obrys dolny `line`, `--z-sticky` · przycisk paska bocznego? (w trybie
szuflady) · tytuł (`label` 14, z `chevron-down` otwierającym menu rozmowy) · `Badge`
projektu? · odstęp · `ModelPicker` · `IconButton`: „Powiadomienia” (z licznikiem),
„Udostępnij”, „Pokaż panel” (`pressed`), „Więcej”. W instalacji PWA z nakładką przycisków
okna pasek jest obszarem przeciągania okna (`app-region: drag`, przyciski `no-drag`).

| Stan | Tokeny |
|---|---|
| treść pod paskiem | `glass` przepuszcza rozmyte tło |
| tytuł pod kursorem | tło `hover`, `--radius-sm` |
| edycja tytułu | tytuł zamienia się w `TextField` `sm`; `Enter` zapisuje, `Esc` anuluje |

**Klawiatura i ARIA.** `<header>`; tytuł jako przycisk menu (`aria-haspopup="menu"`);
`F2` — zmiana nazwy rozmowy.

**Tak:** „Analiza umowy najmu lokalu ⌄ · Mieszkanie”. **Nie:** logo marki powtórzone
w pasku górnym, gdy pasek boczny jest widoczny.

```ts
interface TopbarProps extends BaseProps {
  title: string;
  onRename?: (title: string) => void;
  titleMenu?: MenuEntry[];
  project?: { id: string; name: string; href: string };
  model?: ModelPickerProps;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  onShare?: () => void;
  panelOpen?: boolean;
  onTogglePanel?: () => void;
  moreMenu?: MenuEntry[];
  showSidebarToggle?: boolean;
  onToggleSidebar?: () => void;
}
```

### 10.3 CommandPalette

**Przeznaczenie.** Jedno miejsce do wszystkiego z klawiatury: przejście do pliku, rozmowy,
projektu, wywołanie narzędzia, polecenie aplikacji, pytanie do asystenta. Inspiracja:
Raycast (tryby, podgląd), Linear (grupy, skróty).

**Anatomia.**

```
┌ CommandPalette · raised · obrys line-strong · radius-xl · shadow-floating · 640 (+280) ┐
│ ⌕ umowa|                               Szukaj po znaczeniu (●)   ← wejście 56 px, body-lg 18 │
├───────────────────────────────────────────────┬─────────────────────────────────────────┤
│ PLIKI                                          │ [miniatura]                              │
│ ▌[pdf] umowa-najmu-lokalu.pdf · Mieszkanie  ⏎ │ umowa-najmu-lokalu.pdf                   │
│  [doc] aneks-do-umowy-2026.docx  ✦ po znacz.  │ PDF · 2,4 MB · 12 stron                  │
│ ROZMOWY                                        │ „…Najemca może wypowiedzieć umowę…” s. 4 │
│  ◌ Analiza umowy najmu lokalu          dziś   │ ✓ Zindeksowano  Mieszkanie               │
│ POLECENIA                                      │                                          │
│  ✦ Zapytaj asystenta o „umowa”    Ctrl ⏎      │  ← podgląd pozycji aktywnej               │
├───────────────────────────────────────────────┴─────────────────────────────────────────┤
│ ↑↓ wybór   ⏎ otwórz   Ctrl ⏎ zapytaj asystenta   Tab tryb                    Esc zamknij │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

| Tryb | Wyzwalacz | Zawartość |
|---|---|---|
| domyślny | `Ctrl K` | wszystko: pliki, rozmowy, projekty, polecenia; wyszukiwanie po znaczeniu włączane przełącznikiem |
| polecenia | `>` na początku albo `Tab` | polecenia aplikacji i narzędzia (Popraw jakość skanu · Real-ESRGAN, Usuń tło, Wyostrz twarze, Transkrybuj nagranie, Przełącz motyw) |
| pliki | `@` | tylko pliki |
| projekty | `#` | tylko projekty |
| pomoc | `?` | skróty i opis trybów |

| Stan | Tokeny |
|---|---|
| pozycja aktywna | tło `hover`, `--radius-md`, wysokość 40 px |
| trafienie w tekście | pogrubienie 600 fragmentu zgodnego z zapytaniem |
| trafienie po znaczeniu | `Badge` `ai` „trafienie po znaczeniu” |
| tryb aktywny | żeton trybu w wejściu: tło `accent-soft`, tekst `accent`, ikona |
| wyszukiwanie | `Spinner` `ai` w miejscu ikony `search` |
| brak wyników | `EmptyState` `no-results` z `Button` `ai` „Zapytaj asystenta”; stopka z listą trybów |

Otwarcie: `scrim`, `--z-dialog`, wejście `--duration-base`, skala `--scale-enter` prowadzi do 1, `--easing-enter`.
Paleta pojawia się w górnej jednej trzeciej okna, nie w środku.

**Klawiatura i ARIA.** Wzorzec `combobox` + `listbox` z grupami (`role="group"`,
`aria-label`); `aria-activedescendant` wskazuje pozycję aktywną; `↑`/`↓` wybór, `Enter`
otwiera, `Ctrl Enter` przekazuje zapytanie asystentowi, `Tab` zmienia tryb, `Backspace`
w pustym polu wychodzi z trybu, `Esc` zamyka. Wyniki ogłaszane: „8 wyników w 3 grupach”.

**Tak:** „Wykonaj OCR na wybranym pliku · Ctrl ⇧ O” w grupie Polecenia. **Nie:** paleta
bez podglądu i bez skrótów — zwykła lista wyszukiwania.

```ts
interface CommandItem {
  id: string; group: 'files' | 'conversations' | 'projects' | 'commands' | 'tools';
  label: string; description?: string; icon?: IconName; kind?: FileKind; shortcut?: Shortcut;
  meta?: string;                          // „dziś”, „Mieszkanie”
  semanticMatch?: boolean;
  preview?: () => React.ReactNode;        // treść panelu podglądu
  onRun: (options: { newTab?: boolean }) => void;
}

interface CommandPaletteProps extends BaseProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'all' | 'commands' | 'files' | 'projects' | 'help';
  onModeChange: (mode: CommandPaletteProps['mode']) => void;
  query: string;
  onQueryChange: (query: string) => void;
  semantic: boolean;
  onSemanticChange: (semantic: boolean) => void;
  items: CommandItem[];
  loading?: boolean;
  onAskAssistant: (query: string) => void;
  showPreview?: boolean;                  // ≥ lg; na telefonie brak podglądu
}
```

---

## 11. Czat

Kolumna rozmowy: szerokość `--layout-chat`, odstęp wiadomości `--space-role-gap-message`,
treść `body-lg`. Nowa wiadomość wchodzi z przesunięciem `--distance-small`, `--duration-base`,
`--easing-enter` — ruch nie opóźnia czytania. Kolumna przewija się do dołu tylko wtedy, gdy użytkownik był na dole;
w przeciwnym razie pojawia się przycisk „Przejdź do najnowszej”.

### 11.1 UserMessage

**Przeznaczenie.** Wiadomość użytkownika: tekst i załączniki.

**Anatomia.** wyrównanie do prawej, maks. 80% kolumny · `AttachmentPreview` (`chip`) nad
dymkiem? · dymek: tło `bubble`, `--radius-xl` z narożnikiem prawym dolnym `--radius-sm`,
wypustka `--space-3` `--space-4`, `body-lg` · czas (`caption` `subtle`) · działania przy
wskazaniu: „Edytuj”, „Kopiuj”.

| Stan | Zachowanie |
|---|---|
| wysyłanie | krycie `--opacity-pending`, czas zastąpiony „Wysyłanie…” |
| błąd wysłania | ikona `status-error` `danger` + „Nie wysłano. Ponów” pod dymkiem |
| edycja | dymek zamienia się w `TextArea` z „Anuluj” / „Wyślij ponownie” |

**Klawiatura i ARIA.** Wiadomość jako `<article aria-label="Twoja wiadomość, 14:31">`;
działania osiągalne tabulacją po fokusie wiadomości.

**Tak:** załącznik nad dymkiem, tekst w dymku. **Nie:** dymek w `accent-fill` — akcent
jest zarezerwowany dla działań.

```ts
interface UserMessageProps extends BaseProps {
  id: string;
  text: string;
  attachments?: AttachmentItem[];
  createdAt: string;
  state?: 'sent' | 'sending' | 'error';
  onRetry?: () => void;
  onEdit?: (text: string) => void;
}
```

### 11.2 AssistantMessage

**Przeznaczenie.** Odpowiedź asystenta: tekst Markdown, tabele, kod, cytowania źródeł,
wyniki narzędzi, stan pracy agenta.

**Anatomia.** siatka `28 px | treść`, odstęp `--space-3` · `Avatar` `assistant` `md` ·
autor „Nexus” (`label`) + model i czas (`caption` `subtle`) · treść Markdown · `AgentStatus`?
(nad treścią, gdy odpowiedź wymagała narzędzi) · `ToolResult`? · `SourceList`? · działania:
„Kopiuj”, „Wygeneruj ponownie”, „Udostępnij”, „Więcej” (`IconButton` `ghost` `sm`, widoczne
zawsze przy ostatniej odpowiedzi, przy starszych — przy wskazaniu).

| Element Markdown | Tokeny |
|---|---|
| akapit | `body-lg`, `fg`, odstęp `--space-3` |
| nagłówek (h3 w odpowiedzi) | `title` w rozmiarze `base` |
| pogrubienie | `--font-weight-semibold` |
| lista | wcięcie `--space-5`, znacznik `subtle` |
| kod w tekście | `--font-family-code` 0,87 em, tło `code`, obrys `line`, `--radius-xs` |
| odsyłacz | `accent`, podkreślenie `line-strong`, przesunięcie 3 px; wskazanie — `accent-hover` |
| tabela | ramka `line`, `--radius-lg`, nagłówek `side` 600, komórki `body`, liczby cyframi tabelarycznymi |
| cytat blokowy | linia lewa `--border-width-thick` `line-strong`, tekst `muted` |
| blok kodu | `CodeBlock` |

| Stan | Zachowanie |
|---|---|
| oczekiwanie na pierwszy token | `Skeleton` trzech wierszy + `Avatar` `working` |
| strumień | kursor 1,5 px `--color-brand-iris` na końcu tekstu, „pisze…” przy autorze, `Avatar` `working` |
| zakończona | kursor znika, działania widoczne |
| zatrzymana | dopisek `caption` `muted` „Zatrzymano na Twoją prośbę” + „Kontynuuj” |
| błąd | `Toast` nie wystarcza — w miejscu odpowiedzi ramka `danger` z opisem i „Ponów” |

**Klawiatura i ARIA.** `<article aria-label="Odpowiedź asystenta, 14:32">`; strumień
w regionie `aria-live="polite"` ogłasza tylko zakończone akapity, nie każdy token;
`aria-busy="true"` w trakcie.

**Tak:** tabela porównania warunków umowy z cytowaniami [1] [2]. **Nie:** odpowiedź bez
źródeł, gdy asystent korzystał z plików użytkownika.

```ts
interface AssistantMessageProps extends BaseProps {
  id: string;
  markdown: string;
  model: string;
  createdAt: string;
  state: 'waiting' | 'streaming' | 'done' | 'stopped' | 'error';
  error?: string;
  agentRun?: AgentRun;                    // sekcja „AgentStatus”
  toolResults?: ToolResultData[];         // sekcja „ToolResult i BeforeAfterCompare”
  sources?: Source[];                     // sekcja „SourceCitation i SourceList”
  onCopy: () => void;
  onRegenerate: () => void;
  onContinue?: () => void;
  onShare?: () => void;
  menu?: MenuEntry[];
}
```

### 11.3 CodeBlock

**Przeznaczenie.** Kod, polecenie, wynik tekstowy narzędzia w odpowiedzi asystenta.

**Anatomia.** ramka `line`, tło `code`, `--radius-lg` · głowa `--control-md`: język i opis
(`caption` `muted`), `Button` `ghost` `xs` „Kopiuj” (po skopiowaniu „Skopiowano” z ikoną
`check` przez `--delay-copied`), „Pobierz”? · treść `code` (`--font-family-code` 13/1,5), wypustka
`--space-3` `--space-4`, przewijanie poziome, numery wierszy? (`subtle`).

| Rola składni | Token |
|---|---|
| słowo kluczowe | `accent` |
| łańcuch | `success` |
| liczba | `warning` |
| komentarz | `subtle` |
| pozostałe | `fg` |

**Klawiatura i ARIA.** `<pre><code>` z `tabindex="0"` przy przewijaniu; przycisk „Kopiuj”
ogłasza „Skopiowano do schowka” w regionie `status`.

**Tak:** nagłówek „python · obliczenie zwrotu kaucji”. **Nie:** kolorowanie składni pełną
paletą barw spoza ról semantycznych.

```ts
interface CodeBlockProps extends BaseProps {
  code: string;
  language?: string;
  title?: string;
  showLineNumbers?: boolean;
  onCopy?: () => void;
  downloadName?: string;
}
```

### 11.4 SourceCitation i SourceList

**Przeznaczenie.** Wskazanie, skąd asystent wziął informację: plik i strona, fragment
indeksu wiedzy, adres internetowy.

**Anatomia.** `SourceCitation` — znacznik w tekście: min. 18 × 18 px, `--radius-xs`, tło
`accent-soft`, numer `accent` 11 px 600, cyfry tabelaryczne. `SourceList` — pod odpowiedzią:
żetony `--control-sm`, obrys `line`, tło `raised`, `--radius-md`: numer, ikona typu, nazwa,
strona (`subtle`).

| Stan | Tokeny |
|---|---|
| spoczynek | znacznik `accent-soft` / `accent` |
| wskazanie / fokus znacznika | tło `accent-fill`, numer `on-accent`; podświetlenie żetonu o tym numerze (tło `hover`, obrys `line-strong`); dymek z fragmentem źródła |
| źródło niedostępne (plik usunięty) | żeton z krycia `--opacity-disabled`, dymek „Plik został usunięty” |

**Klawiatura i ARIA.** Znacznik to `<a href="#zrodlo-1" aria-label="Źródło 1: umowa-najmu-lokalu.pdf, strona 4">`;
`Enter` otwiera podgląd pliku na wskazanej stronie w panelu bocznym.

**Tak:** „[1] umowa-najmu-lokalu.pdf s. 4” otwiera podgląd na stronie 4 z podświetlonym
fragmentem. **Nie:** przypisy w formie „(źródło: dokument)” bez możliwości otwarcia.

```ts
interface Source { index: number; kind: 'file' | 'knowledge' | 'web'; title: string;
  fileId?: string; page?: number; url?: string; excerpt?: string; available: boolean }

interface SourceCitationProps extends BaseProps { source: Source; onOpen: (source: Source) => void }
interface SourceListProps extends BaseProps { sources: Source[]; onOpen: (source: Source) => void }
```

### 11.5 AttachmentPreview

**Przeznaczenie.** Załącznik w `Composer` przed wysłaniem i w `UserMessage` po wysłaniu;
w wariancie `card` — większy podgląd w panelu bocznym.

**Anatomia.** wariant `chip`: wysokość 48 px, obrys `line`, tło `app`, `--radius-md`, maks.
240 px · miniatura 38 px (`--radius-sm`: obraz albo kafel typu) · nazwa (`label`,
wielokropek) · metadane (`caption` `subtle`: „PDF · 12 stron”, „JPG · 3,1 MB”) ·
`IconButton` `xs` „Usuń załącznik” (tylko w `Composer`).

| Stan | Miniatura | Metadane | Obrys / tło |
|---|---|---|---|
| przesyłanie | `ProgressRing` | „Przesyłanie · 64%” | `line` / `app` |
| gotowy | obraz / kafel typu | typ · rozmiar lub strony | `line` / `app` |
| przetwarzany po wysłaniu | kafel + `Spinner` `ai` | „Odczytuję…” | `line` / `app` |
| błąd | kafel `danger` | przyczyna w `danger` | `danger` / `danger-soft` |
| wskazanie | — | — | obrys `line-strong` |

**Klawiatura i ARIA.** Lista załączników `role="list"`; każdy załącznik z nazwą dostępną
„umowa-najmu.pdf, PDF, 12 stron”; `Delete` na załączniku z fokusem usuwa go (w `Composer`);
`Enter` otwiera podgląd.

**Tak:** miniatura zdjęcia w załączniku zamiast ogólnej ikony obrazu. **Nie:** ukrycie
błędu przesyłania do chwili kliknięcia „Wyślij”.

```ts
interface AttachmentItem { id: string; name: string; kind: FileKind; size: number; pages?: number;
  thumbnailUrl?: string; state: 'uploading' | 'ready' | 'processing' | 'error'; progress?: number; error?: string }

interface AttachmentPreviewProps extends BaseProps {
  item: AttachmentItem;
  variant?: 'chip' | 'card';
  removable?: boolean;
  onRemove?: (id: string) => void;
  onOpen?: (id: string) => void;
}
```

---

## 12. Praca agenta i pliki

### 12.1 AgentStatus

**Przeznaczenie.** Jawny obraz pracy agenta w rozmowie: plan kroków, krok bieżący, czasy,
dziennik techniczny, zatrzymanie, ponowienie i pominięcie kroku. Realizuje filary „zaufanie
jako materiał projektowy” i „wspólne planowanie” agentic UX: użytkownik widzi, co agent
robi, i może to przerwać lub skorygować.

**Anatomia.**

```
┌ AgentStatus · raised · obrys aurora-cool (trwający) · radius-lg · glow-ai ────────────────┐
│ ● Wykonuję OCR…  krok 2 z 4                      00:14  [■ Zatrzymaj]  (⌃)             │ ← głowa 48 px
├───────────────────────────────────────────────────────────────────────────────────────┤
│ ✓  Analizuję dokument                                                           1,2 s │ ← AgentStep zakończony
│ │  skan-faktury-0914.tiff · 1 strona · 150 dpi                                        │
│ ✓  Uruchamiam Real-ESRGAN                                                       9,8 s │
│ │  powiększenie 4× · 1240 × 1754 → 4960 × 7016 px                                     │
│ ◠  Wykonuję OCR…                                                                3,1 s │ ← AgentStep trwający
│ │  Tesseract · język polski · 62%                                                     │
│ │  ████████████░░░░░░                                                                 │ ← Progress ai
│ │  ┌ 14:35:21  tesseract skan-faktury-4x.png -l pol --dpi 600 ┐                       │ ← AgentLog (dziennik)
│ │  └ 14:35:26  znaleziono NIP: 526-10-40-828                  ┘                       │
│ ◌  Odczytuję NIP i kwotę brutto                                                        │ ← AgentStep w kolejce
│    w kolejce                                                                           │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

| Stan całości | Głowa | Ramka | Działania |
|---|---|---|---|
| w kolejce | kropka `subtle` z pierścieniem `hover`, „W kolejce · przed tym zadaniem 1 inne” w `muted` | `line` | „Anuluj” |
| trwający | kropka Aurora z pierścieniem `accent-soft` i `glow-ai`, oddech `--duration-ambient`; nazwa kroku bieżącego; licznik czasu | obrys `--color-brand-aurora-cool`, `--shadow-glow-ai` | „Zatrzymaj” (`secondary` `xs`), „Zwiń kroki” |
| zakończony | ikona `status-success` `success`, „Zakończono 4 kroki · Analiza, Real-ESRGAN, OCR, odczyt danych”, czas łączny | `line` | „Rozwiń kroki”; domyślnie zwinięty |
| błąd | ikona `status-error` `danger`, „Krok nie powiódł się” | `danger` | w kroku: „Ponów z …” (`secondary`), „Pomiń krok” (`ghost`) |
| zatrzymany | ikona `stop` / pauza w `warning`, „Zatrzymano na kroku 3 z 4 · wykonane kroki zachowano” | `line` | „Wznów” |
| czeka na decyzję | ikona `status-info` `info`, pytanie agenta („Zastąpić oryginał?”) | `info` | przyciski decyzji |

| Stan `AgentStep` | Ikona 20 px | Tekst | Czas |
|---|---|---|---|
| w kolejce | `circle-dashed` `subtle` | nazwa `subtle`, opis „w kolejce” | — |
| trwający | `Spinner` `ai` 20 px | nazwa `fg` 500 z wielokropkiem, opis `muted` z postępem, `Progress` `ai` | narasta, cyfry tabelaryczne |
| zakończony | `status-success` `success` | nazwa `muted`, opis `muted` | stały, `subtle` |
| błąd | `status-error` `danger` | nazwa `fg`, opis błędu `danger`, działania | do chwili błędu |
| pominięty | `circle-dashed` `subtle`, przekreślenie nazwy | „pominięto” | — |

Linia łącząca kroki: `--border-width-thin` `line`. Dziennik (`AgentLog`): tło `code`,
obrys `line`, `--radius-md`, `--font-family-code` 12/1,65, znaczniki czasu `fg`, treść
`muted`; zwinięty domyślnie, rozwijany przy kroku trwający i przy błędzie.

**Nazwy kroków** (pierwsza osoba, czas teraźniejszy, narzędzie po nazwie własnej):
„Analizuję dokument…”, „Wykonuję OCR…”, „Uruchamiam Real-ESRGAN…”, „Prostuję skan
(unpaper)…”, „Usuwam tło…”, „Wyostrzam twarze…”, „Transkrybuję nagranie…”, „Indeksuję
treść…”, „Szukam w wiedzy…”, „Odczytuję NIP i kwotę brutto…”.

**Klawiatura i ARIA.** Kontener `role="status"` `aria-live="polite"` — ogłasza zmianę kroku
(„Krok 2 z 4: Wykonuję OCR”), nie każdy postęp; błąd — `role="alert"`. Lista kroków
`<ol>`; przycisk zwijania `aria-expanded`, `aria-controls`. `Esc` w rozmowie zatrzymuje
agenta (to samo co przycisk „Zatrzymaj” i przycisk w `Composer`). Ograniczenie ruchu:
oddech wyłączony, kropka statyczna.

**Tak:** błąd „Za mało pamięci dla obrazu 12 000 × 16 000 px.” z „Ponów z powiększeniem 2×”
i „Pomiń krok”. **Nie:** agent milczy przez minutę, a potem pokazuje wynik; albo błąd
„Process exited with code 137”.

```ts
type AgentStepState = 'queued' | 'running' | 'done' | 'error' | 'skipped';

interface AgentStepData {
  id: string;
  label: string;                          // „Wykonuję OCR…”
  tool?: string;                          // „tesseract”, „realesrgan”
  detail?: string;                        // „Tesseract · język polski · 62%”
  state: AgentStepState;
  progress?: number;                      // 0–1
  startedAt?: string;
  durationMs?: number;
  error?: { message: string; actions?: { label: string; onSelect: () => void; primary?: boolean }[] };
  log?: { at: string; text: string }[];
}

interface AgentRun {
  id: string;
  state: 'queued' | 'running' | 'done' | 'error' | 'stopped' | 'awaiting-input';
  queuePosition?: number;
  steps: AgentStepData[];
  startedAt?: string;
  durationMs?: number;
  question?: { text: string; options: { label: string; value: string }[] };
}

interface AgentStatusProps extends BaseProps {
  run: AgentRun;
  expanded?: boolean;                     // domyślnie: true trwający i przy błędzie, false po zakończeniu
  onExpandedChange?: (expanded: boolean) => void;
  onStop: () => void;
  onResume?: () => void;
  onCancel?: () => void;                  // w kolejce
  onRetryStep?: (stepId: string, variant?: string) => void;
  onSkipStep?: (stepId: string) => void;
  onAnswer?: (value: string) => void;     // awaiting-input
}
```

### 12.2 DropZone i DropOverlay

**Przeznaczenie.** `DropZone` — wyznaczone miejsce przesłania plików (pusty projekt, widok
Pliki, okno „Prześlij”). `DropOverlay` — nakładka na cały obszar rozmowy, gdy plik jest
przeciągany nad oknem aplikacji; upuszczenie dołącza pliki do `Composer`.

**Anatomia `DropZone`.** obrys `--border-width-thick` `--border-style-drop` `line-strong`,
`--radius-xl`, wypustka `--space-8` `--space-6`, tło `app` · kafel ikony 48 px (`side`,
obrys `line`, ikona `upload` `muted`) · tytuł (`label` 14) · opis (`caption` `muted`) ze
słowami „wybierz z dysku” jako przycisk w `accent` · lista dozwolonych typów i limit.

| Stan | Obrys | Tło | Kafel ikony | Tytuł |
|---|---|---|---|---|
| bezczynna | przerywany `line-strong` | `app` | `side`, ikona `muted` | „Przeciągnij pliki tutaj” |
| przeciąganie nad oknem | przerywany `accent` | `app` | bez zmian | bez zmian (strefa podświetlona jako cel) |
| nad strefą | ciągły `accent` + `shadow-glow-ai` | `accent-soft` | `aurora-cool-fill`, ikona `on-accent` | „Upuść, aby dodać 3 pliki” + cel („Trafią do projektu „Mieszkanie””) |
| odrzucenie typu | ciągły `danger` | `app` | `danger-fill`, ikona `close` `on-accent` | „Tego typu nie obsługujemy” w `danger` + „instalator.exe — pliki wykonywalne są blokowane” |
| fokus | `focus-ring` | — | — | — |
| wyłączona | `--opacity-disabled` | — | — | „Przesyłanie niedostępne — brak miejsca w chmurze” |

**Anatomia `DropOverlay`.** warstwa `--z-drop-overlay` nad obszarem rozmowy, wcięta
o `--space-3`: tło `glass` + `backdrop-filter: blur(--blur-sm)`, obrys przerywany
`--border-width-thick` `accent`, `--radius-xl`; w środku kafel `aurora-cool-fill` 48 px
z `glow-ai`, tytuł „Upuść pliki w dowolnym miejscu”, opis „Dołączymy je do bieżącej
rozmowy”. Pojawia się `--duration-fast` po wejściu pliku nad okno, znika po opuszczeniu
okna lub upuszczeniu. Typ odrzucony: obrys `danger`, kafel `danger-fill`, tytuł z nazwą typu.

**Klawiatura i ARIA.** `DropZone` jest przyciskiem (`role="button"`, `tabindex="0"`)
otwierającym wybór plików (`Enter`, `Spacja`) — przeciąganie nie jest jedyną drogą
(WCAG 2.5.7). Zmiana stanu ogłaszana w regionie `status`: „Upuść, aby dodać 3 pliki”,
„Typ pliku niedozwolony”. `DropOverlay` jest `aria-hidden`, a ogłoszenie trafia do
regionu rozmowy.

**Tak:** podczas przeciągania nad oknem cała rozmowa staje się celem. **Nie:** cel
upuszczenia 40 × 40 px na ikonie spinacza.

```ts
interface DropZoneProps extends BaseProps {
  onFiles: (files: File[]) => void;
  accept?: string[];                       // MIME albo rozszerzenia
  maxFileSize?: number;
  maxFiles?: number;
  targetLabel?: string;                    // „projektu „Mieszkanie””
  disabled?: boolean;
  disabledReason?: string;
  size?: 'compact' | 'default' | 'large';
}

interface DropOverlayProps extends BaseProps {
  active: boolean;                         // plik nad oknem
  rejected?: { reason: string } | null;
  title?: string;
  description?: string;
  onDrop: (files: File[]) => void;
}
```

### 12.3 ToolResult i BeforeAfterCompare

**Przeznaczenie.** `ToolResult` — wynik działania narzędzia w odpowiedzi asystenta: plik
wynikowy, parametry, czas, działania (pobierz, zastąp oryginał, kolejne narzędzie).
`BeforeAfterCompare` — porównanie obrazu przed i po (poprawa skanu, Real-ESRGAN, usunięcie
tła, retusz twarzy).

**Anatomia `ToolResult`.** ramka `raised`, obrys `line`, `--radius-lg` · głowa: kafel
narzędzia 32 px (`accent-soft` / `accent`), nazwa działania (`label` 14), plik źródłowy
(`caption` `subtle`), `SegmentedControl` „Porównanie · Tylko wynik” · treść (podgląd /
`BeforeAfterCompare` / tekst / tabela) · pasek metadanych (`caption` `muted`, wartości `fg`
500, cyfry tabelaryczne): narzędzie, rozdzielczość przed prowadzi do po, czas · stopka działań:
„Pobierz” (`primary` `sm`), „Zastąp oryginał” (`secondary`), kolejne narzędzie (`ghost`,
na przykład „Wykonaj OCR”).

**Anatomia `BeforeAfterCompare`.** obszar 280 px (w panelu bocznym — pełna wysokość)
na tle `side` · połowa „Przed” z lewej, „Po” z prawej · uchwyt: linia 2 px
`--color-white` z `--shadow-medium`, koło 32 px z ikoną `compare` · etykiety `Badge`:
„Przed” (tło `glass`), „Po” (`ai`).

| Stan | Zachowanie |
|---|---|
| wczytywanie wyniku | `Skeleton` obszaru porównania, metadane `Skeleton` |
| gotowy | uchwyt na 50% |
| przeciąganie uchwytu | kursor `ew-resize`, bez przejścia (natychmiast) |
| powiększenie | kółko myszy / gest rozsunięcia powiększa obie połowy synchronicznie |
| tylko wynik | uchwyt ukryty, pełny obraz „Po” |
| błąd wczytania | `EmptyState` `error` w obszarze |

**Klawiatura i ARIA.** Uchwyt `role="slider"`, `aria-label="Podział porównania"`,
`aria-valuenow` 0–100, `aria-valuetext="50% — połowa przed, połowa po"`; `←`/`→` o 5%,
`Home`/`End` do krańców. Obrazy z `alt` („Skan faktury przed poprawą”, „… po poprawie
Real-ESRGAN 4×”).

**Tak:** „Real-ESRGAN 4× + unpaper · 1240 × 1754 → 4960 × 7016 · 12,4 s” z przyciskiem
„Wykonaj OCR” jako następnym krokiem. **Nie:** sam odsyłacz „wynik.png” bez podglądu.

```ts
interface ToolResultData {
  id: string;
  tool: { id: string; label: string; icon: IconName };   // „Poprawa jakości skanu”
  source?: { fileId: string; name: string };
  output: { fileId: string; name: string; kind: FileKind; url: string; thumbnailUrl?: string };
  compare?: { beforeUrl: string; afterUrl: string; beforeAlt: string; afterAlt: string };
  meta: { label: string; value: string }[];              // Narzędzie · Rozdzielczość · Czas
  nextActions?: { id: string; label: string; icon?: IconName; onSelect: () => void }[];
}

interface ToolResultProps extends BaseProps {
  result: ToolResultData;
  view?: 'compare' | 'result';
  onViewChange?: (view: 'compare' | 'result') => void;
  onDownload: () => void;
  onReplaceOriginal?: () => void;
  loading?: boolean;
}

interface BeforeAfterCompareProps extends BaseProps {
  beforeUrl: string; afterUrl: string; beforeAlt: string; afterAlt: string;
  position?: number;                       // 0–1, domyślnie 0,5
  onPositionChange?: (position: number) => void;
  height?: number;
}
```

---

## 13. Braki i decyzje otwarte

| Pozycja | Stan | Rozstrzygnięcie w etapie 1 |
|---|---|---|
| Opóźnienia i czasy życia (dymek podpowiedzi, dymek powiadomienia, szkielet) | brakowało w tokenach; dodane jako `delay.*` w `animation.json` | `delay.tooltip` 500 ms, `delay.tooltip-skip` 300 ms, `delay.skeleton` 300 ms, `delay.copied` 2000 ms, `delay.toast` 5000 ms, `delay.toast-long` 8000 ms, `delay.load-timeout` 10 000 ms |
| Skala, kaskada, progi gestu, sprężyna w CSS | brakowało w tokenach (zgłoszenie zespołu „Ruch”) | dodane: `scale.*`, `stagger.*`, `gesture.*`; sprężyna emitowana jako `--spring-default-*` |
| Zwłoka dymka podpowiedzi w makietach ruchu | [Wytyczne ruchu](../motion/motion-guidelines.md) użyły `--duration-slow` (420 ms) | właściwy token: `--delay-tooltip` (500 ms), kolejny dymek `--delay-tooltip-skip` |
| Ikony typów pliku i stanów | zestaw `ui-kit/icons/` (80 ikon) zawiera `file-spreadsheet`, `file-archive`, `file-video`, `file-audio`, `minus`, `sort`, `circle-dashed`, `compare` | brak braków; makiety używają symboli zestawu |
| Licencja produktu w stopce | decyzja właściciela | plik `LICENSE`: © 2025–2026 Danaco Holding Group Sp. z o.o., wszelkie prawa zastrzeżone |

---

## 14. Kryteria odbioru

| Kryterium | Sposób sprawdzenia |
|---|---|
| Każdy komponent ma przeznaczenie, anatomię, warianty, stany z tokenami, ARIA, treści, parę tak/nie i API | przegląd sekcji od „Przyciski” do „Praca agenta i pliki” według wzorca z sekcji „Wzorzec opisu komponentu” |
| Nazwy komponentów zgodne z sekcją „Wykaz komponentów” w kodzie i makietach zespołu „Produkt i UX” | przegląd nazw plików `.tsx` i makiet |
| Każdy stan pokazany na makiecie w obu motywach | rendery `ui-kit/podglad/*.png` |
| Tokeny w tabelach istnieją w `dist/tokens.css` | wyszukanie każdej nazwy `--…` w `tokens.css` |
| Cele dotykowe ≥ 44 px przy `pointer: coarse` | przegląd `Button`, `IconButton`, `Checkbox`, `SidebarItem` na telefonie |
| Każda funkcja przeciągania i menu kontekstowego ma drogę alternatywną | przegląd `DropZone`, `ContextMenu`, `BeforeAfterCompare` |

---

*Koniec dokumentu. Biblioteka komponentów — Specyfikacja docelowa, wersja 1.0, 2026-09-19.*

---
*Danaco Nexus — Personal AI Workspace · wersja 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: plik LICENSE. Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
