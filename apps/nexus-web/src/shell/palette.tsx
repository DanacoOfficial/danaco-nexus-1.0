// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/palette.tsx
// Responsibility:   Implements palette.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Paleta poleceń (Ctrl K): moduły, rozmowy, pliki, projekty i działania powłoki w jednym polu.
// Zasada „klawiatura jest pierwszym wskaźnikiem” — design-system/design-system.md, sekcja „Zasady projektowe”.
// Polecenia opisuje tablica `POLECENIA_PALETY` (`./commands`); tryby (`>`, `@`, `#`, `?`) dają różne wyniki.

import { useEffect, useMemo, useRef, useState } from "react";
import type { ConversationSummary } from "../api";
import { FileIcon, SparkIcon } from "../components/icons";
import { kodApi } from "../modules/code/api";
import { plikiApi } from "../modules/files/api";
import { sitesApi } from "../modules/pages/api";
import { CommandPalette, useCommandPaletteShortcut, type CommandItem, type CommandMode } from "../ui";
import { CodeIcon } from "./icons";
import type { NavEntry } from "./module-nav";
import { POLECENIA_PALETY, filtrujWgRangi, nazwaPoPrzedrostku, type AkcjePalety } from "./commands";

interface Props {
  entries: NavEntry[];
  conversations: ConversationSummary[];
  onSelectEntry: (id: string) => void;
  onOpenConversation: (id: string) => void;
  /** Otwiera rozmowę w drugim panelu okna (Shift+Enter, Ctrl/⌘+kliknięcie); brak = pozycje bez tej możliwości. */
  onOtworzRozmoweObok?: (id: string) => void;
  onNewConversation: () => void;
  /** Podział okna i terminal w panelu; bez nich polecenia znikają z listy. */
  onPodzielOkno?: () => void;
  onOtworzTerminal?: () => void;
  onToggleTheme: () => void;
  /** Wylogowanie – to samo działanie co „Wyloguj” w menu konta. */
  onLogout: () => void;
  /** Komunikat o niepowodzeniu polecenia (na przykład nie udało się utworzyć katalogu). */
  onKomunikat?: (tekst: string) => void;
  /** Zapytanie, na które nie ma polecenia — trafia do pola wiadomości. */
  onAsk: (query: string) => void;
}

const OPOZNIENIE_SZUKANIA_MS = 200;
const LIMIT_WYNIKOW = 30;

/** Opis pustego wyniku zgodny z tym, co naprawdę robi „Zapytaj asystenta”: przekazuje tekst do pola wiadomości. */
const PUSTY_OPIS: Record<CommandMode, string> = {
  all: "Nie ma takiego polecenia, modułu ani rozmowy. Możesz przekazać zapytanie asystentowi – trafi do pola wiadomości.",
  commands: "Nie ma takiego polecenia ani modułu. Możesz przekazać zapytanie asystentowi – trafi do pola wiadomości.",
  files: "Nie znaleziono plików o tej nazwie w Twojej przestrzeni. Możesz przekazać zapytanie asystentowi.",
  projects: "Nie znaleziono projektu o tej nazwie. Możesz przekazać zapytanie asystentowi.",
  help: "",
};

const TRYBY_POMOCY: Array<{ tryb: CommandMode; znak: string; nazwa: string; opis: string }> = [
  { tryb: "commands", znak: ">", nazwa: "Polecenia", opis: "moduły i działania powłoki: motyw, nowy katalog, wylogowanie" },
  { tryb: "files", znak: "@", nazwa: "Pliki", opis: "wyszukiwanie po nazwie w plikach Twojej przestrzeni" },
  { tryb: "projects", znak: "#", nazwa: "Projekty", opis: "projekty z modułu Kod i katalogi-projekty z Plików" },
  { tryb: "all", znak: "", nazwa: "Wszystko", opis: "polecenia, moduły i rozmowy razem (Tab przełącza tryby)" },
];

export function Paleta({
  entries,
  conversations,
  onSelectEntry,
  onOpenConversation,
  onOtworzRozmoweObok,
  onNewConversation,
  onPodzielOkno,
  onOtworzTerminal,
  onToggleTheme,
  onLogout,
  onKomunikat,
  onAsk,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<CommandMode>("all");
  const [pliki, setPliki] = useState<CommandItem[]>([]);
  const [projekty, setProjekty] = useState<CommandItem[]>([]);
  const [laduje, setLaduje] = useState(false);
  // Pozycja podpowiadająca wpis (na przykład „Nowy katalog ”) nie zamyka palety – `CommandPalette` zamyka ją po każdym uruchomieniu.
  const zostanOtwarta = useRef(false);
  // Każde otwarcie zaczyna od czystego pola i trybu „Wszystko” – tryb i zapytanie z poprzedniego użycia nie zostają.
  useCommandPaletteShortcut(() => {
    setQuery("");
    setMode("all");
    setOpen(true);
  });

  const akcje = useMemo<AkcjePalety>(
    () => ({
      nowaRozmowa: onNewConversation,
      zmienMotyw: onToggleTheme,
      wyloguj: onLogout,
      podzielOkno: onPodzielOkno,
      otworzTerminal: onOtworzTerminal,
      otworzModul: onSelectEntry,
      nowyKatalog: (nazwa) => {
        plikiApi
          .utworzKatalog({ nazwa })
          .then(() => onSelectEntry("pliki"))
          .catch(() => onKomunikat?.("Nie udało się utworzyć katalogu. Spróbuj ponownie w module Pliki."));
      },
      nowaStrona: (nazwa) => {
        sitesApi
          .create(nazwa, `Strona: ${nazwa}.`)
          .then(() => onSelectEntry("strony"))
          .catch(() => onKomunikat?.("Nie udało się utworzyć strony. Spróbuj ponownie w module Strony."));
      },
    }),
    [onNewConversation, onToggleTheme, onLogout, onPodzielOkno, onOtworzTerminal, onSelectEntry, onKomunikat],
  );

  // Tryb „Pliki”: wyszukiwanie po nazwie w API (z krótkim opóźnieniem, żeby nie pytać przy każdym znaku).
  useEffect(() => {
    if (!open || mode !== "files") return;
    let aktualne = true;
    setLaduje(true);
    const czas = window.setTimeout(() => {
      plikiApi
        .zawartosc({ q: query.trim() })
        .then((wynik) => {
          if (!aktualne) return;
          setPliki(
            wynik.pliki.slice(0, LIMIT_WYNIKOW).map((plik) => ({
              id: `plik-${plik.id}`,
              group: "files" as const,
              label: plik.tytul || plik.name,
              description: plik.tytul && plik.tytul !== plik.name ? plik.name : undefined,
              icon: <FileIcon size={16} />,
              onRun: () => onSelectEntry("pliki"),
            })),
          );
        })
        .catch(() => aktualne && setPliki([]))
        .finally(() => aktualne && setLaduje(false));
    }, OPOZNIENIE_SZUKANIA_MS);
    return () => {
      aktualne = false;
      window.clearTimeout(czas);
    };
  }, [open, mode, query, onSelectEntry]);

  // Tryb „Projekty”: projekty modułu Kod i katalogi-projekty z Plików, pobrane raz przy wejściu w tryb.
  useEffect(() => {
    if (!open || mode !== "projects") return;
    let aktualne = true;
    setLaduje(true);
    Promise.all([kodApi.projects().catch(() => []), plikiApi.katalogi().catch(() => [])])
      .then(([kod, katalogi]) => {
        if (!aktualne) return;
        setProjekty([
          ...kod.map((projekt) => ({
            id: `projekt-kod-${projekt.name}`,
            group: "projects" as const,
            label: projekt.name,
            description: "Projekt w module Kod",
            icon: <CodeIcon size={16} />,
            onRun: () => onSelectEntry("kod"),
          })),
          ...katalogi
            .filter((katalog) => katalog.rodzaj === "projekt")
            .map((katalog) => ({
              id: `projekt-pliki-${katalog.id}`,
              group: "projects" as const,
              label: katalog.nazwa,
              description: "Projekt w module Pliki",
              icon: <FileIcon size={16} />,
              onRun: () => onSelectEntry("pliki"),
            })),
        ]);
      })
      .finally(() => aktualne && setLaduje(false));
    return () => {
      aktualne = false;
    };
  }, [open, mode, onSelectEntry]);

  const items = useMemo<CommandItem[]>(() => {
    const zamknij = (praca: () => void) => () => {
      setOpen(false);
      praca();
    };
    const dostepne = POLECENIA_PALETY.filter((polecenie) => !polecenie.wymaga || akcje[polecenie.wymaga] !== undefined);
    const polecenia: CommandItem[] = dostepne.map((polecenie) => ({
      id: polecenie.id,
      group: "commands" as const,
      label: polecenie.label,
      description: polecenie.description,
      shortcut: polecenie.skrot,
      icon: <polecenie.ikona size={16} />,
      onRun: polecenie.wpisz
        ? () => {
            zostanOtwarta.current = true;
            setQuery(polecenie.wpisz ?? "");
          }
        : zamknij(() => polecenie.uruchom?.(akcje)),
    }));
    const dynamiczne: CommandItem[] = dostepne.flatMap((polecenie) => {
      const nazwa = polecenie.zNazwa ? nazwaPoPrzedrostku(query, polecenie.zNazwa.przedrostek) : "";
      if (!polecenie.zNazwa || !nazwa) return [];
      const zNazwa = polecenie.zNazwa;
      return [
        {
          id: `${polecenie.id}-nazwa`,
          group: "commands" as const,
          label: zNazwa.etykieta(nazwa),
          icon: <polecenie.ikona size={16} />,
          onRun: zamknij(() => {
            setQuery("");
            zNazwa.uruchom(akcje, nazwa);
          }),
        },
      ];
    });
    const moduly: CommandItem[] = entries.map((entry) => ({
      id: `moduł-${entry.id}`,
      group: "commands" as const,
      label: entry.label,
      description: entry.description,
      icon: <entry.icon size={16} />,
      onRun: zamknij(() => onSelectEntry(entry.id)),
    }));
    const rozmowy: CommandItem[] = conversations.slice(0, 20).map((rozmowa) => ({
      id: `rozmowa-${rozmowa.id}`,
      group: "conversations" as const,
      label: rozmowa.title || "Rozmowa bez tytułu",
      meta: rozmowa.active ? "w toku" : undefined,
      icon: <SparkIcon size={16} />,
      obok: onOtworzRozmoweObok !== undefined,
      onRun: ({ obok }) => {
        setOpen(false);
        if (obok && onOtworzRozmoweObok) onOtworzRozmoweObok(rozmowa.id);
        else onOpenConversation(rozmowa.id);
      },
    }));
    const pomoc: CommandItem[] = TRYBY_POMOCY.map((wpis) => ({
      id: `pomoc-${wpis.tryb}`,
      group: "tools" as const,
      label: wpis.znak ? `${wpis.znak}  ${wpis.nazwa}` : wpis.nazwa,
      description: wpis.opis,
      onRun: () => {
        zostanOtwarta.current = true;
        setMode(wpis.tryb);
        setQuery("");
      },
    }));

    if (mode === "files") return pliki;
    if (mode === "projects") return filtrujWgRangi(projekty, query);
    if (mode === "help") return pomoc;
    // Zawężanie i ranga należą do tego, kto składa listę: etykieta przed opisem.
    const wspolne = mode === "commands" ? [...polecenia, ...moduly] : [...polecenia, ...moduly, ...rozmowy];
    return [...dynamiczne, ...filtrujWgRangi(wspolne, query)];
  }, [entries, conversations, akcje, onSelectEntry, onOpenConversation, onOtworzRozmoweObok, mode, pliki, projekty, query]);

  return (
    <CommandPalette
      open={open}
      onOpenChange={(otwarta) => {
        if (!otwarta && zostanOtwarta.current) {
          zostanOtwarta.current = false;
          return;
        }
        setOpen(otwarta);
      }}
      mode={mode}
      onModeChange={setMode}
      query={query}
      onQueryChange={setQuery}
      items={items}
      loading={laduje}
      opisPustegoWyniku={PUSTY_OPIS[mode]}
      onAskAssistant={(pytanie) => {
        setOpen(false);
        setQuery("");
        onAsk(pytanie);
      }}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
