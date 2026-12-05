// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/directories-panel.tsx
// Responsibility:   Implements directories-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Katalogi i projekty: panel boczny (szeroki moduł) i przełącznik nad listą (wąski moduł,
// panel o połowie szerokości, telefon). Działania katalogu są w menu „…”, widocznym stale
// na ekranie dotykowym.

import { FolderIcon } from "../_office/icons";
import { formatSize } from "../../run-state";
import { Button, IconButton, Menu, Select, type MenuEntry } from "../../ui";
import { PlusIcon } from "../../components/icons";
import type { Katalog, Przestrzen } from "./api";
import { MoreIcon } from "../_office/icons";

export const WSZYSTKIE = "__wszystkie__";
export const NIEUPORZADKOWANE = "__bez_katalogu__";
const NOWY_KATALOG = "__nowy_katalog__";
const NOWY_PROJEKT = "__nowy_projekt__";

export interface KatalogiPanelProps {
  katalogi: Katalog[];
  wybrany: string;
  przestrzen: Przestrzen | null;
  naWybor: (id: string) => void;
  naNowy: (rodzaj: "katalog" | "projekt") => void;
  naZmianeNazwy: (katalog: Katalog) => void;
  naUsuniecie: (katalog: Katalog) => void;
}

export function PasekPrzestrzeni({ przestrzen }: { przestrzen: Przestrzen }) {
  const procent = przestrzen.limit > 0 ? Math.min(100, Math.round((przestrzen.zajete / przestrzen.limit) * 100)) : 0;
  return (
    <div className="px-3 pb-3">
      <div className="flex justify-between text-xs text-subtle">
        <span>{formatSize(przestrzen.zajete)}</span>
        <span>z {przestrzen.opis_limitu}</span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-hover"
        role="progressbar"
        aria-label="Zajęta przestrzeń"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={procent}
      >
        <div
          className={`h-full rounded-full ${procent >= 90 ? "bg-danger" : procent >= 70 ? "bg-warning" : "bg-accent-fill"}`}
          style={{ width: `${procent}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-subtle">Plan {przestrzen.plan}</p>
    </div>
  );
}

function menuKatalogu(katalog: Katalog, p: Pick<KatalogiPanelProps, "naZmianeNazwy" | "naUsuniecie">): MenuEntry[] {
  return [
    { id: "nazwa", label: "Zmień nazwę", onSelect: () => p.naZmianeNazwy(katalog) },
    { id: "usun", label: "Usuń katalog", destructive: true, onSelect: () => p.naUsuniecie(katalog) },
  ];
}

/** Panel boczny z listą katalogów – widoczny od szerokości `@3xl` kontenera modułu. */
export function KatalogiBoczne(p: KatalogiPanelProps) {
  const pozycja = (id: string, nazwa: string) => (
    <button
      key={id}
      type="button"
      onClick={() => p.naWybor(id)}
      aria-current={p.wybrany === id ? "true" : undefined}
      className={`ui-kontrolka flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm ${
        p.wybrany === id ? "bg-hover font-medium" : "hover:bg-hover"
      }`}
    >
      <FolderIcon size={18} className="text-muted" />
      <span className="flex-1 truncate">{nazwa}</span>
    </button>
  );
  return (
    <nav className="hidden w-60 shrink-0 flex-col border-r border-line bg-side @3xl:flex" aria-label="Katalogi">
      <div className="px-3 pt-4 pb-2">
        <h1 className="px-2 text-lg font-semibold">Pliki</h1>
        <div className="mt-3 flex gap-2">
          <Button variant="primary" className="flex-1" iconStart={<PlusIcon size={16} />} onClick={() => p.naNowy("katalog")}>
            Katalog
          </Button>
          <Button variant="secondary" onClick={() => p.naNowy("projekt")}>
            Projekt
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {pozycja(WSZYSTKIE, "Wszystkie pliki")}
        {pozycja(NIEUPORZADKOWANE, "Nieuporządkowane")}
        {p.katalogi.length > 0 && <p className="px-3 pt-4 pb-1 text-xs text-subtle uppercase">Twoje katalogi</p>}
        {p.katalogi.map((katalog) => (
          <div key={katalog.id} className="group flex items-center">
            <button
              type="button"
              title={katalog.nazwa}
              onClick={() => p.naWybor(katalog.id)}
              aria-current={p.wybrany === katalog.id ? "true" : undefined}
              className={`ui-kontrolka flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm ${
                p.wybrany === katalog.id ? "bg-hover font-medium" : "hover:bg-hover"
              }`}
            >
              <FolderIcon size={18} className={katalog.rodzaj === "projekt" ? "text-accent" : "text-muted"} />
              <span className="min-w-0 flex-1 truncate">{katalog.nazwa}</span>
              <span className="shrink-0 text-xs text-subtle tabular-nums">{katalog.plikow}</span>
            </button>
            {/* `opacity-0` nie wyjmuje przycisku z kolejności tabulacji, więc fokus i ekran
                dotykowy odsłaniają go tak samo jak najechanie myszą. */}
            <Menu
              align="end"
              label={`Działania katalogu „${katalog.nazwa}”`}
              className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
              trigger={<IconButton icon={<MoreIcon />} label={`Działania katalogu „${katalog.nazwa}”`} size="sm" hideTooltip />}
              items={menuKatalogu(katalog, p)}
            />
          </div>
        ))}
      </div>
      {p.przestrzen && <PasekPrzestrzeni przestrzen={p.przestrzen} />}
    </nav>
  );
}

/** Przełącznik katalogu nad listą – widoczny poniżej szerokości `@3xl` kontenera modułu. */
export function KatalogiPrzelacznik(p: KatalogiPanelProps) {
  const aktualny = p.katalogi.find((katalog) => katalog.id === p.wybrany);
  const nazwa =
    p.wybrany === WSZYSTKIE ? "Wszystkie pliki" : p.wybrany === NIEUPORZADKOWANE ? "Nieuporządkowane" : (aktualny?.nazwa ?? "Katalog");
  const opcje = [
    { value: WSZYSTKIE, label: "Wszystkie pliki" },
    { value: NIEUPORZADKOWANE, label: "Nieuporządkowane" },
    ...p.katalogi.map((katalog) => ({ value: katalog.id, label: `${katalog.nazwa} (${katalog.plikow})` })),
    { value: NOWY_KATALOG, label: "Nowy katalog" },
    { value: NOWY_PROJEKT, label: "Nowy projekt" },
  ];
  return (
    <div className="border-b border-line px-4 pt-3 pb-2 @3xl:hidden">
      <h1 className="sr-only">Pliki</h1>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1" title={nazwa}>
          <Select
            label="Katalog"
            size="lg"
            value={p.wybrany}
            options={opcje}
            onChange={(wartosc) => {
              if (wartosc === NOWY_KATALOG) p.naNowy("katalog");
              else if (wartosc === NOWY_PROJEKT) p.naNowy("projekt");
              else p.naWybor(wartosc);
            }}
          />
        </div>
        {aktualny && (
          <Menu
            align="end"
            label={`Działania katalogu „${aktualny.nazwa}”`}
            trigger={<IconButton icon={<MoreIcon />} label={`Działania katalogu „${aktualny.nazwa}”`} size="xl" hideTooltip />}
            items={menuKatalogu(aktualny, p)}
          />
        )}
      </div>
      {p.przestrzen && (
        <div className="-mx-3 mt-2">
          <PasekPrzestrzeni przestrzen={p.przestrzen} />
        </div>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
