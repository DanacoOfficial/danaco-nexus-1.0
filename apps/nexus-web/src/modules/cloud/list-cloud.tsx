// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/list-cloud.tsx
// Responsibility:   Implements list-cloud.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista i siatka plików Chmury: zaznaczanie, sortowanie, klawiatura (strzałki, Enter, F2, Delete, Spacja,
// Ctrl+A), przeciąganie wierszy do rozmowy i menu działań wiersza.
// Układ zależy od szerokości kontenera (`@container` w CloudPage), więc działa też w wąskim panelu.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FileIcon } from "../../components/icons";
import { formatSize } from "../../run-state";
import { Checkbox, IconButton, Menu, type MenuItem } from "../../ui";
import { FolderIcon, ImageIcon, LinkIcon, MoreIcon, StarIcon } from "../_office/icons";
import { thumbnailUrl, TYP_PRZECIAGANIA_CHMURY, type CloudEntry } from "./api";
import { formatDate } from "./dialogs";

export type SortKey = "name" | "size" | "modified";
export type Layout = "lista" | "siatka";

function Miniatura({ entry, rozmiar = 128 }: { entry: CloudEntry; rozmiar?: number }) {
  const [failed, setFailed] = useState(false);
  const thumb = thumbnailUrl(entry, rozmiar);
  if (entry.type === "folder") return <FolderIcon className="text-accent" size={22} />;
  if (thumb && !failed)
    return <img src={thumb} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />;
  if ((entry.mime ?? "").startsWith("image/")) return <ImageIcon className="text-muted" />;
  return <FileIcon className="text-muted" />;
}

export interface ListaChmuryProps {
  entries: CloudEntry[];
  selected: Set<string>;
  layout: Layout;
  sort: { key: SortKey; ascending: boolean };
  /** Wyniki wyszukiwania: pod nazwą pokazuje pełną ścieżkę i nie sortuje. */
  pokazSciezke: boolean;
  onSort: (key: SortKey) => void;
  onToggle: (entry: CloudEntry) => void;
  onSelectAll: (all: boolean) => void;
  onOpen: (entry: CloudEntry) => void;
  onRename: (entry: CloudEntry) => void;
  onRemove: (entries: CloudEntry[]) => void;
  actions: (entry: CloudEntry) => MenuItem[];
}

const SIATKA_WSZYSTKO = "grid gap-3 pt-1 grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5";
const KOLUMNY_LISTY = "grid-cols-[2.75rem_2.75rem_1fr_2.75rem] @2xl:grid-cols-[2.75rem_2.75rem_1fr_6rem_10rem_2.75rem]";

export function ListaChmury({
  entries,
  selected,
  layout,
  sort,
  pokazSciezke,
  onSort,
  onToggle,
  onSelectAll,
  onOpen,
  onRename,
  onRemove,
  actions,
}: ListaChmuryProps) {
  const [cursor, setCursor] = useState(0);
  const wiersze = useRef<Array<HTMLDivElement | null>>([]);
  const wszystkie = entries.length > 0 && entries.every((entry) => selected.has(entry.path));
  const niektore = !wszystkie && entries.some((entry) => selected.has(entry.path));

  useEffect(() => {
    setCursor((current) => Math.min(current, Math.max(0, entries.length - 1)));
  }, [entries.length]);

  const przejdz = (index: number) => {
    const docelowy = Math.max(0, Math.min(entries.length - 1, index));
    setCursor(docelowy);
    wiersze.current[docelowy]?.focus();
  };

  /** Ile kart mieści się w rzędzie siatki (z położenia elementów). */
  const kolumny = () => {
    if (layout !== "siatka") return 1;
    const pierwszy = wiersze.current[0];
    if (!pierwszy) return 1;
    return Math.max(1, wiersze.current.filter((el) => el && el.offsetTop === pierwszy.offsetTop).length);
  };

  const naKlawisz = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    // Klawisze wiersza obsługujemy tylko na samym wierszu: pola i przyciski w środku mają własne.
    if (event.target !== event.currentTarget) return;
    const entry = entries[index];
    if (!entry) return;
    const w = layout === "siatka";
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        przejdz(index + kolumny());
        break;
      case "ArrowUp":
        event.preventDefault();
        przejdz(index - kolumny());
        break;
      case "ArrowRight":
        if (!w) return;
        event.preventDefault();
        przejdz(index + 1);
        break;
      case "ArrowLeft":
        if (!w) return;
        event.preventDefault();
        przejdz(index - 1);
        break;
      case "Home":
        event.preventDefault();
        przejdz(0);
        break;
      case "End":
        event.preventDefault();
        przejdz(entries.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        onOpen(entry);
        break;
      case " ":
        event.preventDefault();
        onToggle(entry);
        break;
      case "F2":
        event.preventDefault();
        onRename(entry);
        break;
      case "Delete": {
        event.preventDefault();
        const zaznaczone = entries.filter((item) => selected.has(item.path));
        onRemove(selected.has(entry.path) && zaznaczone.length > 1 ? zaznaczone : [entry]);
        break;
      }
      case "a":
      case "A":
        if (!(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        onSelectAll(true);
        break;
      default:
    }
  };

  const przeciagnij = (event: React.DragEvent, entry: CloudEntry) => {
    const paths = selected.has(entry.path) ? entries.filter((item) => selected.has(item.path)).map((item) => item.path) : [entry.path];
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData(TYP_PRZECIAGANIA_CHMURY, JSON.stringify({ paths }));
    event.dataTransfer.setData("text/plain", paths.join("\n"));
  };

  const naglowek = (key: SortKey, label: string, className = "") => (
    <div role="columnheader" aria-sort={sort.key === key ? (sort.ascending ? "ascending" : "descending") : "none"} className={className}>
      <button
        type="button"
        className="flex min-h-9 items-center gap-1 text-left hover:text-fg pointer-coarse:min-h-11"
        onClick={() => onSort(key)}
      >
        {label}
        {sort.key === key && <span aria-hidden="true">{sort.ascending ? "↑" : "↓"}</span>}
      </button>
    </div>
  );

  return (
    <div role="grid" aria-label="Pliki w chmurze" aria-rowcount={entries.length + 1} className="text-sm">
      {layout === "lista" && !pokazSciezke && (
        <div role="row" className={`hidden items-center gap-2 px-2 py-1 text-xs text-muted @2xl:grid ${KOLUMNY_LISTY}`}>
          <div role="columnheader" className="grid place-items-center">
            <Checkbox
              checked={wszystkie ? true : niektore ? "mixed" : false}
              onChange={(value) => onSelectAll(value)}
              ariaLabel="Zaznacz wszystkie"
            />
          </div>
          <div role="columnheader">
            <span className="sr-only">Podgląd</span>
          </div>
          {naglowek("name", "Nazwa")}
          {naglowek("size", "Rozmiar", "justify-self-end")}
          {naglowek("modified", "Zmieniono")}
          <div role="columnheader">
            <span className="sr-only">Działania</span>
          </div>
        </div>
      )}
      <div role="rowgroup" className={layout === "siatka" ? SIATKA_WSZYSTKO : undefined}>
        {entries.map((entry, index) => {
          const zaznaczony = selected.has(entry.path);
          const dolne = entries.length > 4 && index >= entries.length - 3;
          const menu = (
            <Menu
              align="end"
              side={dolne ? "top" : "bottom"}
              label={`Działania: ${entry.name}`}
              items={actions(entry)}
              trigger={<IconButton icon={<MoreIcon />} label={`Działania: ${entry.name}`} hideTooltip />}
            />
          );
          const znaczniki = (
            <>
              {entry.favorite && <StarIcon filled size={14} className="shrink-0 text-accent" aria-label="Ulubiony" role="img" />}
              {entry.shared_link && <LinkIcon size={14} className="shrink-0 text-accent" aria-label="Udostępniony linkiem" role="img" />}
            </>
          );
          const wspolne = {
            ref: (element: HTMLDivElement | null) => {
              wiersze.current[index] = element;
            },
            role: "row",
            tabIndex: index === cursor ? 0 : -1,
            "aria-selected": zaznaczony,
            "aria-rowindex": index + 2,
            draggable: true,
            onDragStart: (event: React.DragEvent) => przeciagnij(event, entry),
            onFocus: (event: React.FocusEvent) => event.target === event.currentTarget && setCursor(index),
            onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => naKlawisz(event, index),
          } as const;

          if (layout === "siatka") {
            return (
              <div
                key={entry.path}
                {...wspolne}
                className={`group relative flex flex-col overflow-hidden rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  zaznaczony ? "border-accent bg-accent-soft/50" : "border-line bg-raised hover:bg-hover"
                }`}
              >
                <div role="gridcell" className="aspect-4/3 w-full">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Otwórz ${entry.name}`}
                    className="grid size-full place-items-center overflow-hidden bg-side"
                    onClick={() => onOpen(entry)}
                  >
                    <Miniatura entry={entry} rozmiar={256} />
                  </button>
                </div>
                <div role="gridcell" className="absolute top-1 left-1 rounded-md bg-app/80 backdrop-blur">
                  <Checkbox checked={zaznaczony} onChange={() => onToggle(entry)} ariaLabel={`Zaznacz ${entry.name}`} className="p-2" />
                </div>
                <div role="gridcell" className="absolute top-1 right-1 rounded-md bg-app/80 backdrop-blur">
                  {menu}
                </div>
                <div role="gridcell" className="min-w-0 px-3 py-2">
                  <button type="button" className="block min-h-11 w-full min-w-0 text-left" onClick={() => onOpen(entry)}>
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium">{entry.name}</span>
                      {znaczniki}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {entry.type === "file" && entry.size !== null ? `${formatSize(entry.size)} · ` : ""}
                      {formatDate(entry.modified)}
                    </span>
                    {pokazSciezke && <span className="block truncate text-xs text-muted">{entry.path}</span>}
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={entry.path}
              {...wspolne}
              className={`group relative grid min-h-14 items-center gap-2 rounded-xl px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${KOLUMNY_LISTY} ${
                zaznaczony ? "bg-accent-soft/50" : "hover:bg-raised"
              }`}
            >
              <div role="gridcell" className="grid place-items-center">
                <Checkbox checked={zaznaczony} onChange={() => onToggle(entry)} ariaLabel={`Zaznacz ${entry.name}`} />
              </div>
              <div role="gridcell">
                <button
                  type="button"
                  className="grid size-11 place-items-center overflow-hidden rounded-lg bg-raised"
                  onClick={() => onOpen(entry)}
                  tabIndex={-1}
                  aria-label={`Otwórz ${entry.name}`}
                >
                  <Miniatura entry={entry} />
                </button>
              </div>
              <div role="gridcell" className="min-w-0">
                <button type="button" className="block min-h-11 w-full min-w-0 text-left" onClick={() => onOpen(entry)}>
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{entry.name}</span>
                    {znaczniki}
                  </span>
                  <span className="block truncate text-xs text-muted @2xl:hidden">
                    {entry.type === "file" && entry.size !== null ? `${formatSize(entry.size)} · ` : ""}
                    {formatDate(entry.modified)}
                  </span>
                  {pokazSciezke && <span className="block truncate text-xs text-muted">{entry.path}</span>}
                </button>
              </div>
              <div role="gridcell" className="hidden text-right text-muted tabular-nums @2xl:block">
                {entry.size !== null ? formatSize(entry.size) : "–"}
              </div>
              <div role="gridcell" className="hidden text-muted @2xl:block">
                {formatDate(entry.modified)}
              </div>
              <div role="gridcell" className="grid place-items-center">
                {menu}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
