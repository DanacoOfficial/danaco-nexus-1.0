// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/registry.ts
// Responsibility:   Implements registry.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rejestr modułów aplikacji (Czat, Cloud, Research, Kod…).
//
// Każdy moduł to katalog src/modules/<id>/ z plikiem index.tsx eksportującym
// `module: NexusModule`. Metadane (nazwa, opis, ikona, kolejność) są ładowane od razu
// z metadata.tsx, a strona modułu – kod, którego czat nie potrzebuje – dopiero przy
// wejściu do modułu (React.lazy + import.meta.glob bez `eager`). Nowy moduł: katalog
// z index.tsx oraz wpis w metadata.tsx; test registry-modules.test.tsx pilnuje, żeby
// jedno nie istniało bez drugiego i żeby metadane zgadzały się z eksportem modułu.

import { createElement, lazy, Suspense, type ComponentType, type SVGProps } from "react";
import { GranicaBledu } from "../ui/boundary-error";
import { Skeleton } from "../ui/skeleton";
import { METADANE_MODULOW } from "./metadata";

export interface ModulePageProps {
  /** Otwiera rozmowę na czacie (na przykład po zleceniu zadania z modułu). */
  openConversation: (id: string) => void;
  /** Przechodzi do innego modułu. */
  openModule: (id: string) => void;
  /** Otwiera nową rozmowę; podany tekst trafia do pola wiadomości gotowy do wysłania. */
  openChat: (prefill?: string) => void;
}

export interface NexusModule {
  /** Identyfikator w adresie: /m/<id>. */
  id: string;
  /** Inne identyfikatory prowadzące do tego modułu (adresy w obiegu, nazwa po polsku).
   *
   * Dwa moduły mają identyfikator po angielsku, a w nawigacji polską nazwę: `cloud`
   * („Chmura”) i `research` („Badania”). Kto przepisał adres z nazwy na pasku albo
   * dostał go od kogoś, trafiał pod `/m/chmura` na komunikat „Ten moduł nie jest
   * zainstalowany w tej wersji Nexusa” — moduł był na miejscu, tylko pod inną nazwą.
   */
  aliasy?: readonly string[];
  /** Krótka nazwa w nawigacji (1–2 słowa). */
  label: string;
  /** Opis w podpowiedzi i na stronie startowej. */
  description: string;
  /** Ikona 24×24 (obrys, currentColor). */
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
  /** Kolejność w nawigacji (mniejsza = wyżej). */
  order: number;
  /** Treść modułu (pełna szerokość obszaru roboczego). */
  Page: ComponentType<ModulePageProps>;
}

/** Katalog modułu, gdy nazwa katalogu różni się od identyfikatora (identyfikator jest częścią adresu `/m/<id>`). */
export const KATALOG_MODULU: Readonly<Record<string, string>> = {
  pliki: "files",
  mozliwosci: "capabilities",
  wiedza: "knowledge",
  poczta: "mail",
  kalendarz: "calendar",
  kod: "code",
  strony: "pages",
  obrazy: "images",
  wycinanie: "cutting",
  tlumacz: "translator",
  agenci: "agents",
  ustawienia: "settings",
  urzadzenia: "devices",
  platnosci: "payments",
};

/** Katalog modułu o podanym identyfikatorze. */
export function katalogModulu(id: string): string {
  return KATALOG_MODULU[id] ?? id;
}

/** Ładowarki kodu modułów: klucz `./<katalog>/index.tsx`, wynik – eksporty pliku modułu. */
const ladowarki = import.meta.glob<{ module: NexusModule }>("./*/index.tsx");

/** Szkielet widoczny do czasu pobrania kodu modułu. */
function SzkieletModulu() {
  return createElement(
    "div",
    { className: "flex h-full flex-col gap-4 p-6", role: "status", "aria-busy": true, "aria-label": "Wczytywanie modułu" },
    createElement(Skeleton, { shape: "rect", width: "40%", height: "var(--space-6)" }),
    createElement(Skeleton, { lines: 4 }),
    createElement(Skeleton, { shape: "rect", height: "var(--space-24)" }),
  );
}

function stronaNaZadanie(ladowarka: () => Promise<{ module: NexusModule }>): ComponentType<ModulePageProps> {
  const Strona = lazy(async () => ({ default: (await ladowarka()).module.Page }));
  return function StronaModulu(props: ModulePageProps) {
    return createElement(
      GranicaBledu,
      null,
      createElement(Suspense, { fallback: createElement(SzkieletModulu) }, createElement(Strona, props)),
    );
  };
}

export const MODULES: NexusModule[] = METADANE_MODULOW.flatMap((metadane) => {
  const ladowarka = ladowarki[`./${katalogModulu(metadane.id)}/index.tsx`];
  return ladowarka ? [{ ...metadane, Page: stronaNaZadanie(ladowarka) }] : [];
}).sort((a, b) => a.order - b.order);

export function findModule(id: string | null): NexusModule | undefined {
  if (!id) return undefined;
  return MODULES.find((item) => item.id === id || item.aliasy?.includes(id));
}

/** Klucze ładowarek – do testu zgodności z metadanymi. */
export const IDENTYFIKATORY_KATALOGOW: string[] = Object.keys(ladowarki).map((klucz) => {
  const katalog = klucz.split("/")[1] ?? "";
  return Object.entries(KATALOG_MODULU).find(([, nazwa]) => nazwa === katalog)?.[0] ?? katalog;
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
