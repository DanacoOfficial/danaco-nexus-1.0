// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/sidebar.tsx
// Responsibility:   Implements sidebar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel boczny: nowa rozmowa, historia, chmura osobista, instalacja aplikacji, motyw, konto.

import { useEffect, useRef, useState, type RefObject } from "react";
import type { ConversationSummary } from "../api";
import { useConfirm } from "../modules/_office/ui";
import { Menu } from "../ui/menu";
import { useOknoModalne } from "../ui/use-window-modal";
import { usePwa } from "../pwa";
import { CardIcon, MoreIcon, PanelIcon, SearchIcon, SettingsIcon, SplitIcon, TerminalIcon } from "../shell/icons";
import { SKROT_PODZIALU_OKNA } from "../shell/commands";
import { PasekDostepu } from "../payments/bar-access";
import type { ThemeChoice } from "../theme";
import {
  ChevronIcon,
  CloseIcon,
  EditIcon,
  InstallIcon,
  LogoutIcon,
  Logo,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  RefreshIcon,
  ShareIcon,
  SunIcon,
  TrashIcon,
} from "./icons";

interface Props {
  conversations: ConversationSummary[];
  /** Są jeszcze starsze rozmowy niż wczytane; przycisk na końcu listy prosi o następną stronę. */
  maWiecejRozmow?: boolean;
  onWiecejRozmow?: () => void;
  currentId: string | null;
  username: string;
  cloudUrl: string;
  open: boolean;
  theme: ThemeChoice;
  /** Wybór motywu z menu konta; powłoka zapisuje go jedną funkcją zmiany motywu (`ustawMotyw`). */
  onTheme: (theme: ThemeChoice) => void;
  onSelect: (id: string) => void;
  /** Otwiera rozmowę w drugim panelu okna (menu rozmowy, Ctrl/⌘+kliknięcie); brak = pozycji nie ma. */
  onOtworzObok?: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onLogout: () => void;
  /** Zwija panel rozmów na komputerze — zostaje sam pasek modułów i okno rozmowy. */
  onZwin: () => void;
  /** Czy panel jest zwinięty (dotyczy wyłącznie układu na komputerze). */
  zwiniety: boolean;
  /** Otwiera moduł Ustawienia; brak = pozycja nie pojawia się w menu. */
  onUstawienia?: () => void;
  /** Otwiera plan i stan dostępu; brak = pozycja nie pojawia się w menu. */
  onDostep?: () => void;
  /** Dzieli okno na dwa panele (menu konta); brak = pozycja nie pojawia się w menu. */
  onPodzielOkno?: () => void;
  /** Otwiera terminal w drugim panelu (menu konta); brak = pozycja nie pojawia się w menu. */
  onTerminal?: () => void;
  onClose: () => void;
}

const OPCJE_MOTYWU: Array<{ wartosc: ThemeChoice; nazwa: string; Ikona: typeof MoonIcon }> = [
  { wartosc: "dark", nazwa: "Ciemny", Ikona: MoonIcon },
  { wartosc: "light", nazwa: "Jasny", Ikona: SunIcon },
  { wartosc: "system", nazwa: "Jak w systemie", Ikona: MonitorIcon },
];

function groupLabel(date: Date): string {
  const today = new Date();
  const days = Math.floor((today.setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return "Dzisiaj";
  if (days === 1) return "Wczoraj";
  if (days < 7) return "Ostatnie 7 dni";
  if (days < 30) return "Ostatnie 30 dni";
  return date.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
}

const navItem =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-hover";

/**
 * Klawiatura otwartej szuflady rozmów (telefon): pułapka fokusu, Esc i powrót fokusu do przycisku
 * historii. Montowana z krótkim opóźnieniem – w chwili otwarcia panel jest jeszcze
 * `invisible` i nie przyjąłby fokusu.
 */
function KlawiaturaSzuflady({ panel, onClose }: { panel: RefObject<HTMLElement | null>; onClose: () => void }) {
  const [gotowa, setGotowa] = useState(false);
  useEffect(() => {
    // Krótkie opóźnienie zamiast jednej klatki: przejście `visibility` zaczyna się dopiero po
    // przeliczeniu stylów, a panel jest ogniskowalny, gdy przestaje być `invisible`.
    const czas = window.setTimeout(() => setGotowa(true), 60);
    return () => window.clearTimeout(czas);
  }, []);
  return gotowa ? <Pulapka panel={panel} onClose={onClose} /> : null;
}

function Pulapka({ panel, onClose }: { panel: RefObject<HTMLElement | null>; onClose: () => void }) {
  useOknoModalne(panel, onClose);
  return null;
}

export function Sidebar(props: Props) {
  const panel = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [iosHelp, setIosHelp] = useState(false);
  const pwa = usePwa();
  const [szukane, setSzukane] = useState("");
  // Szukamy bez znaków diakrytycznych i wielkości liter: „umowa” ma znaleźć „Umowę”.
  const igla = szukane.trim().toLocaleLowerCase("pl-PL");
  const widoczne = igla
    ? props.conversations.filter((rozmowa) => rozmowa.title.toLocaleLowerCase("pl-PL").includes(igla))
    : props.conversations;
  const groups: [string, ConversationSummary[]][] = [];
  for (const conversation of widoczne) {
    const label = groupLabel(new Date(conversation.updated_at));
    const group = groups.find(([name]) => name === label);
    if (group) group[1].push(conversation);
    else groups.push([label, [conversation]]);
  }

  // Potwierdzenie w oknie aplikacji (jak w modułach), nie w oknie przeglądarki.
  const [potwierdz, oknoPotwierdzenia] = useConfirm();
  const usunRozmowe = async (conversation: ConversationSummary) => {
    // Usunięcie rozmowy z trwającym zadaniem kończy je razem z procesami
    // w tle (piaskownica agenta), więc pytanie mówi o tym wprost.
    const zgoda = await potwierdz(
      conversation.active
        ? {
            title: "Zakończyć zadanie i usunąć rozmowę?",
            message: (
              <>
                <p>Rozmowa „{conversation.title}” ma trwające zadanie.</p>
                <p className="mt-2">
                  Usunięcie zakończy je i wszystkie procesy uruchomione w tej rozmowie, także w tle, oraz skasuje
                  rozmowę wraz z plikami.
                </p>
              </>
            ),
            confirmLabel: "Zakończ i usuń",
            danger: true,
          }
        : {
            title: "Usunąć rozmowę?",
            message: <p>Rozmowa „{conversation.title}” zostanie usunięta wraz z jej plikami.</p>,
            confirmLabel: "Usuń",
            danger: true,
          },
    );
    if (zgoda) props.onDelete(conversation.id);
  };

  const commit = (id: string) => {
    if (draft.trim()) props.onRename(id, draft.trim());
    setEditing(null);
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] transition-opacity md:hidden ${
          props.open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={props.onClose}
      />
      <aside
        // Zwinięty panel znika z układu na komputerze (`md:hidden`), a na telefonie
        // zachowuje się jak dotąd — tam wysuwa się przyciskiem i nie ma czego zwijać.
        //
        // Schowany na telefonie panel dostaje `invisible`, a nie samo przesunięcie za
        // krawędź: przesunięty panel dalej stoi w kolejności tabulacji i w drzewie
        // dostępności. Pomiar na ekranie 390 px pokazał pięć takich kontrolek — „Zamknij
        // panel”, pole szukania, „Nowa rozmowa”, „Więcej działań” i przycisk konta —
        // czyli klawiatura i czytnik ekranu trafiały w coś, czego nie widać.
        // `visibility` zmienia się skokowo dopiero na koniec przejścia, więc wysuwanie
        // i chowanie wygląda tak samo jak dotąd; na komputerze (`md:visible`) panel jest
        // widoczny zawsze, bo tam nie ma go czym wysuwać.
        className={`safe-top fixed inset-y-0 left-0 z-40 flex w-[280px] max-w-[85vw] flex-col bg-side transition-[transform,visibility] duration-200 md:visible md:static md:z-auto md:translate-x-0 ${
          props.open ? "translate-x-0 shadow-2xl" : "invisible -translate-x-full"
        } ${props.zwiniety ? "md:hidden" : "md:flex"}`}
        aria-label="Panel boczny"
        ref={panel}
        tabIndex={-1}
        // Otwarta szuflada (telefon) jest oknem modalnym; na komputerze panel to zwykły obszar.
        role={props.open ? "dialog" : undefined}
        aria-modal={props.open ? true : undefined}
      >
        {props.open && <KlawiaturaSzuflady panel={panel} onClose={props.onClose} />}
        <div className="titlebar-drag flex items-center gap-2.5 px-4 pt-3 pb-2">
          {/* Na komputerze logo jest na pasku modułów obok. */}
          <Logo size={28} className="md:hidden" />
          <span className="flex-1 text-[15px] font-semibold tracking-tight">
            <span className="md:hidden">Danaco Nexus</span>
            <span className="hidden md:inline">Rozmowy</span>
          </span>
          <button type="button" className="icon-btn md:hidden" onClick={props.onClose} aria-label="Zamknij panel">
            <CloseIcon size={18} />
          </button>
          {/* Na komputerze panel się zwija, a nie zamyka: rozmowy zostają pod ręką
              w pasku, a okno rozmowy dostaje całą szerokość. */}
          <button
            type="button"
            className="icon-btn z-etykieta hidden md:inline-grid"
            data-etykieta="Zwiń panel rozmów"
            data-strona="lewo"
            onClick={props.onZwin}
            aria-label="Zwiń panel rozmów"
          >
            <PanelIcon size={18} />
          </button>
        </div>

        {/* Pasek narzędzi panelu: szukanie zajmuje miejsce, bo przy kilkudziesięciu
            rozmowach to ono jest codzienną czynnością; nowa rozmowa i menu są ikonami.
            Wcześniej „Nowa rozmowa” było szerokim polem i myliło się z wyszukiwarką. */}
        <div className="flex items-center gap-1.5 px-3 pb-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Szukaj w rozmowach</span>
            <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-subtle" />
            <input
              value={szukane}
              onChange={(zdarzenie) => setSzukane(zdarzenie.target.value)}
              // Krótsza podpowiedź i margines z prawej: pełne „Szukaj w rozmowach” zajmowało
              // pole co do piksela i przy wąskim panelu wyglądało na ucięte.
              placeholder="Szukaj rozmowy"
              className="h-9 w-full rounded-lg border border-line bg-app pr-2.5 pl-8 text-sm text-fg outline-none transition-colors focus:border-accent"
            />
          </label>
          <button
            type="button"
            onClick={props.onNew}
            className="icon-btn z-etykieta size-9 shrink-0 rounded-lg border border-line"
            data-etykieta="Nowa rozmowa"
            data-strona="lewo"
            aria-label="Nowa rozmowa"
          >
            <PlusIcon size={18} />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label="Historia rozmów">
          {groups.map(([label, items]) => (
            <div key={label} className="mt-3 first:mt-1">
              <div className="px-3 pb-1 text-xs font-medium text-muted">{label}</div>
              {items.map((conversation) => {
                const active = conversation.id === props.currentId;
                return (
                  <div
                    key={conversation.id}
                    className={`group relative flex items-center rounded-lg ${active ? "bg-hover" : "hover:bg-hover/70"}`}
                  >
                    {editing === conversation.id ? (
                      <input
                        autoFocus
                        aria-label="Nazwa rozmowy"
                        className="m-1 w-full rounded-md border border-accent bg-app px-2 py-1 text-sm outline-none"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={() => commit(conversation.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") commit(conversation.id);
                          if (event.key === "Escape") {
                            // Esc anuluje edycję i nie idzie dalej (nie zatrzymuje zadania w czacie).
                            event.preventDefault();
                            setEditing(null);
                          }
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm max-md:min-h-11 max-md:pr-12"
                        onClick={(zdarzenie) =>
                          props.onOtworzObok && (zdarzenie.ctrlKey || zdarzenie.metaKey)
                            ? props.onOtworzObok(conversation.id)
                            : props.onSelect(conversation.id)
                        }
                        title={conversation.title}
                      >
                        {conversation.active && <span className="spinner size-3 text-accent" />}
                        <span className="truncate">{conversation.title}</span>
                      </button>
                    )}
                    {editing !== conversation.id && (
                      // Na telefonie jedno menu „…” (cel 44 px) zamiast dwóch ikon, które
                      // nachodziły na tytuł; na komputerze ikony pokazują się po wskazaniu.
                      <div className="absolute top-1/2 right-0.5 z-10 -translate-y-1/2 md:hidden">
                        <Menu
                          label="Działania rozmowy"
                          align="end"
                          trigger={
                            <button type="button" className="icon-btn size-11" aria-label={`Działania rozmowy: ${conversation.title}`}>
                              <MoreIcon size={18} />
                            </button>
                          }
                          items={[
                            ...(props.onOtworzObok
                              ? [
                                  {
                                    id: "obok",
                                    label: "Otwórz obok",
                                    icon: <SplitIcon size={14} />,
                                    onSelect: () => props.onOtworzObok?.(conversation.id),
                                  },
                                ]
                              : []),
                            {
                              id: "nazwa",
                              label: "Zmień nazwę",
                              icon: <EditIcon size={14} />,
                              onSelect: () => {
                                setEditing(conversation.id);
                                setDraft(conversation.title);
                              },
                            },
                            {
                              id: "usun",
                              label: "Usuń rozmowę",
                              icon: <TrashIcon size={14} />,
                              destructive: true,
                              onSelect: () => void usunRozmowe(conversation),
                            },
                          ]}
                        />
                      </div>
                    )}
                    {editing !== conversation.id && (
                      <div
                        className={`absolute right-1 gap-0.5 rounded-md bg-hover pl-2 ${
                          active ? "hidden md:flex" : "hidden md:group-hover:flex md:group-focus-within:flex"
                        }`}
                      >
                        {props.onOtworzObok && (
                          <button
                            type="button"
                            className="icon-btn size-7"
                            aria-label="Otwórz obok"
                            title="Otwórz obok (Ctrl+kliknięcie)"
                            onClick={() => props.onOtworzObok?.(conversation.id)}
                          >
                            <SplitIcon size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn size-7"
                          aria-label="Zmień nazwę"
                          onClick={() => {
                            setEditing(conversation.id);
                            setDraft(conversation.title);
                          }}
                        >
                          <EditIcon size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn size-7 hover:text-danger"
                          aria-label="Usuń rozmowę"
                          onClick={() => void usunRozmowe(conversation)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {widoczne.length === 0 && (
            // Bez nagrania stanu: ujęcia z pakietu są pełnoklatkowe (1920 × 1080) i w pasku
            // szerokim na 112 px czytają się jak ciemny prostokąt — gorzej niż sam napis.
            <div className="px-3 py-6 text-center text-sm text-muted">
              {igla ? `Nic nie pasuje do „${szukane.trim()}”.` : "Brak rozmów"}
            </div>
          )}
          {props.maWiecejRozmow && !igla && (
            <button type="button" className={`${navItem} justify-center text-muted`} onClick={props.onWiecejRozmow}>
              Pokaż starsze rozmowy
            </button>
          )}
        </nav>

        <div className="safe-bottom space-y-0.5 border-t border-line px-2 pt-2">
          {pwa.updateReady && (
            <button type="button" className={`${navItem} text-accent`} onClick={pwa.update}>
              <RefreshIcon size={18} /> Nowa wersja – odśwież
            </button>
          )}
          {pwa.canInstall && (
            <button type="button" className={navItem} onClick={() => void pwa.install()}>
              <InstallIcon size={18} /> Zainstaluj aplikację
            </button>
          )}
          {pwa.iosHint && (
            <button type="button" className={navItem} onClick={() => setIosHelp(!iosHelp)}>
              <InstallIcon size={18} /> Dodaj do ekranu początkowego
            </button>
          )}
          {iosHelp && (
            <p className="mx-3 mb-1 rounded-lg bg-raised p-3 text-xs leading-relaxed text-muted">
              W Safari stuknij <ShareIcon size={14} className="inline align-[-2px]" /> <b>Udostępnij</b>, a potem{" "}
              <b>Do ekranu początkowego</b>. Nexus otworzy się jak zwykła aplikacja, na pełnym ekranie.
            </p>
          )}
          {/* Pasek dostępu stoi poza menu: to wskaźnik, nie pozycja menu (role=menu dopuszcza
            tylko pozycje), a przy okazji stan dostępu widać bez otwierania czegokolwiek. */}
          {props.onDostep && <PasekDostepu onOtworz={props.onDostep} />}
          {/* Konto jest wejściem do wszystkiego, co dotyczy „mnie”: ustawień, wyglądu,
            planu i wyjścia. Menu z `ui/menu`: strzałki, Home, End, Esc i fokus na pozycjach. */}
          <Menu
            label="Konto"
            side="top"
            align="start"
            className="flex w-full"
            trigger={
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-hover"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-fill text-sm font-semibold text-on-accent">
                  {props.username.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{props.username}</span>
                  <span className="block truncate text-xs text-muted">Konto, plan i ustawienia</span>
                </span>
                <ChevronIcon size={16} className="shrink-0 text-muted" />
              </button>
            }
            items={[
              ...(props.onUstawienia
                ? [{ id: "ustawienia", label: "Ustawienia", icon: <SettingsIcon size={16} />, onSelect: props.onUstawienia }]
                : []),
              ...(props.onDostep
                ? [{ id: "plan", label: "Plan i dostęp", icon: <CardIcon size={16} />, onSelect: props.onDostep }]
                : []),
              ...(props.onPodzielOkno || props.onTerminal
                ? [
                    { type: "separator" as const },
                    ...(props.onPodzielOkno
                      ? [
                          {
                            id: "podziel-okno",
                            label: "Podziel okno",
                            icon: <SplitIcon size={16} />,
                            shortcut: SKROT_PODZIALU_OKNA,
                            onSelect: props.onPodzielOkno,
                          },
                        ]
                      : []),
                    ...(props.onTerminal
                      ? [{ id: "terminal", label: "Terminal", icon: <TerminalIcon size={16} />, onSelect: props.onTerminal }]
                      : []),
                  ]
                : []),
              { type: "separator" as const },
              // Motyw: trzy nazwane opcje z zaznaczeniem zamiast przełącznika w cyklu –
              // widać, co jest ustawione, i można wybrać wprost.
              {
                type: "group" as const,
                label: "Motyw",
                items: OPCJE_MOTYWU.map(({ wartosc, nazwa, Ikona }) => ({
                  id: `motyw-${wartosc}`,
                  label: nazwa,
                  icon: <Ikona size={16} />,
                  checked: props.theme === wartosc,
                  onSelect: () => props.onTheme(wartosc),
                })),
              },
              { type: "separator" as const },
              { id: "wyloguj", label: "Wyloguj", icon: <LogoutIcon size={16} />, destructive: true, onSelect: props.onLogout },
            ]}
          />
        </div>
      </aside>
      {/* Poza `aside`: jego przesunięcie tworzy własny układ odniesienia dla `fixed`, a okno ma zakrywać cały ekran. */}
      {oknoPotwierdzenia}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
