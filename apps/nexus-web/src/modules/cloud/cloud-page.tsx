// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/cloud-page.tsx
// Responsibility:   Implements cloud-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Moduł Cloud: przeglądarka plików chmury osobistej (Nextcloud) – foldery, wgrywanie, wersje, linki, kosz.

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { CloseIcon, CloudIcon, DownloadIcon, EditIcon, EyeIcon, FileIcon, TrashIcon } from "../../components/icons";
import { formatSize } from "../../run-state";
import { ApiError } from "../../api";
import { Button, IconButton, Menu, SearchInput, type MenuItem } from "../../ui";
import type { ModulePageProps } from "../registry";
import { describe } from "../_office/http";
import {
  ChatIcon,
  FolderIcon,
  FolderPlusIcon,
  HistoryIcon,
  LinkIcon,
  MoveIcon,
  RestoreIcon,
  SearchIcon,
  StarIcon,
  SyncIcon,
  UploadIcon,
} from "../_office/icons";
import { buttonClass, EmptyState, ErrorBanner, Loading, useConfirm, useToast } from "../_office/ui";
import {
  breadcrumbs,
  cloudApi,
  downloadUrl,
  joinPath,
  uploadToCloud,
  zipCloud,
  type CloudEntry,
  type TrashEntry,
} from "./api";
import { formatDate, MoveDialog, NameDialog, SendToChatDialog, ShareDialog, VersionsDialog } from "./dialogs";
import { czyObrazEdytowalny } from "./editing-image-cloud";
import { ListaChmury, type Layout, type SortKey } from "./list-cloud";
import { maPodglad, PodgladChmury } from "./preview-cloud";
import { SyncPanel } from "./sync-panel";

type View = "pliki" | "ulubione" | "kosz" | "synchronizacja";

interface Upload {
  id: number;
  name: string;
  target: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
  controller: AbortController;
}

type Dialog =
  | { kind: "mkdir" }
  | { kind: "rename"; entry: CloudEntry }
  | { kind: "share"; entry: CloudEntry }
  | { kind: "versions"; entry: CloudEntry }
  | { kind: "move"; entries: CloudEntry[] }
  | { kind: "chat"; entries: CloudEntry[] }
  | { kind: "preview"; entry: CloudEntry; edit?: boolean };

const VIEWS: { id: View; label: string; icon: typeof FolderIcon }[] = [
  { id: "pliki", label: "Pliki", icon: FolderIcon },
  { id: "ulubione", label: "Ulubione", icon: StarIcon },
  { id: "kosz", label: "Kosz", icon: TrashIcon },
  { id: "synchronizacja", label: "Synchronizacja", icon: SyncIcon },
];

let uploadCounter = 0;

/** Na ekranie dotykowym przycisk tekstowy ma co najmniej 44 px wysokości (WCAG 2.5.8). */
const DOTYK = "pointer-coarse:min-h-11";

const KLUCZ_WIDOKU = "nexus.chmura.uklad";

function odczytajUklad(): Layout {
  try {
    return window.localStorage.getItem(KLUCZ_WIDOKU) === "siatka" ? "siatka" : "lista";
  } catch {
    return "lista";
  }
}

const SORTOWANIA: { key: SortKey; ascending: boolean; label: string }[] = [
  { key: "name", ascending: true, label: "Nazwa (A–Z)" },
  { key: "name", ascending: false, label: "Nazwa (Z–A)" },
  { key: "modified", ascending: false, label: "Najnowsze" },
  { key: "modified", ascending: true, label: "Najstarsze" },
  { key: "size", ascending: false, label: "Największe" },
  { key: "size", ascending: true, label: "Najmniejsze" },
];

export function sortEntries(entries: CloudEntry[], key: SortKey, ascending: boolean): CloudEntry[] {
  const direction = ascending ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    let result = 0;
    if (key === "size") result = (a.size ?? 0) - (b.size ?? 0);
    else if (key === "modified") result = new Date(a.modified ?? 0).getTime() - new Date(b.modified ?? 0).getTime();
    if (result === 0) result = a.name.localeCompare(b.name, "pl", { numeric: true, sensitivity: "base" });
    return result * direction;
  });
}

export function CloudPage({ openConversation, openModule }: ModulePageProps) {
  const [view, setView] = useState<View>("pliki");
  const [path, setPath] = useState("/");
  const [entries, setEntries] = useState<CloudEntry[] | null>(null);
  const [trash, setTrash] = useState<TrashEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CloudEntry[] | null>(null);
  const [error, setError] = useState("");
  /** Konto bez własnej przestrzeni w chmurze (plan bez synchronizacji). */
  const [niepodlaczona, setNiepodlaczona] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [layout, setLayout] = useState<Layout>(odczytajUklad);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: "name", ascending: true });
  const [quota, setQuota] = useState<{ used: number | null; available: number | null } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [toast, toastNode] = useToast();

  // Odpowiedź dla folderu, z którego już wyszliśmy, nie nadpisuje zawartości bieżącego.
  const ostatnie = useRef(0);
  const load = useCallback(async () => {
    const numer = ++ostatnie.current;
    const aktualne = () => numer === ostatnie.current;
    setError("");
    setSelected(new Set());
    try {
      if (view === "pliki") {
        setEntries(null);
        const listing = await cloudApi.list(path);
        if (aktualne()) setEntries(listing.entries);
      } else if (view === "ulubione") {
        setEntries(null);
        const ulubione = await cloudApi.favorites();
        if (aktualne()) setEntries(ulubione);
      } else if (view === "kosz") {
        setTrash(null);
        const kosz = await cloudApi.trash();
        if (aktualne()) setTrash(kosz);
      }
    } catch (failure) {
      if (!aktualne()) return;
      // 503 to nie awaria, tylko stan przed podłączeniem przestrzeni – komunikat
      // („brak adresu Nextcloud lub hasła aplikacji”) jest dla administratora, a moduł
      // stawiał go na czerwonym pasku alarmowym nad pustym folderem.
      if (failure instanceof ApiError && failure.status === 503) setNiepodlaczona(true);
      else setError(describe(failure));
      setEntries([]);
      setTrash([]);
    }
  }, [view, path]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    cloudApi
      .quota()
      .then(setQuota)
      .catch(() => setQuota(null));
  }, []);

  // Wyszukiwanie po nazwie w całej chmurze (z opóźnieniem przy pisaniu).
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setSearchResults(null);
      return;
    }
    let biezace = true;
    const timer = window.setTimeout(() => {
      cloudApi
        .search(term)
        .then((wyniki) => {
          if (biezace) setSearchResults(wyniki);
        })
        .catch((failure) => {
          if (biezace) setError(describe(failure));
        });
    }, 350);
    return () => {
      biezace = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const navigate = (target: string) => {
    setView("pliki");
    setQuery("");
    setPath(target);
  };

  const shown = useMemo(() => {
    const source = searchResults ?? entries ?? [];
    return searchResults ? source : sortEntries(source, sort.key, sort.ascending);
  }, [entries, searchResults, sort]);
  const selectedEntries = shown.filter((entry) => selected.has(entry.path));

  const toggle = (entry: CloudEntry) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(entry.path)) next.delete(entry.path);
      else next.add(entry.path);
      return next;
    });

  const open = (entry: CloudEntry) => {
    if (entry.type === "folder") navigate(entry.path);
    else if (maPodglad(entry)) setDialog({ kind: "preview", entry });
    else window.location.assign(downloadUrl(entry.path));
  };

  // --- wgrywanie ---

  const startUploads = async (files: File[]) => {
    if (!files.length) return;
    const folder = view === "pliki" ? path : "/";
    const existing = new Set((entries ?? []).map((entry) => entry.name.toLowerCase()));
    const duplicates = files.filter((file) => existing.has(file.name.toLowerCase()));
    if (duplicates.length) {
      const ok = await confirm({
        title: "Pliki już istnieją",
        message: (
          <>
            W folderze są już: <strong>{duplicates.map((file) => file.name).join(", ")}</strong>. Zastąpić je? Poprzednia
            zawartość zostanie zachowana w wersjach pliku.
          </>
        ),
        confirmLabel: "Zastąp",
      });
      if (!ok) files = files.filter((file) => !existing.has(file.name.toLowerCase()));
    }
    for (const file of files) {
      const upload: Upload = {
        id: ++uploadCounter,
        name: file.name,
        target: joinPath(folder, file.name),
        progress: 0,
        status: "uploading",
        controller: new AbortController(),
      };
      setUploads((items) => [...items, upload]);
      const update = (changes: Partial<Upload>) =>
        setUploads((items) => items.map((item) => (item.id === upload.id ? { ...item, ...changes } : item)));
      uploadToCloud(file, upload.target, {
        signal: upload.controller.signal,
        onProgress: (progress) => update({ progress }),
      })
        .then(() => {
          update({ status: "done", progress: 1 });
          if (view === "pliki") load();
        })
        .catch((failure) => update({ status: "error", error: describe(failure) }));
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (view !== "pliki") return;
    startUploads(Array.from(event.dataTransfer.files).filter((file) => file.size > 0 || file.type));
  };

  // --- działania ---

  const run = async (work: () => Promise<unknown>, message?: string) => {
    setError("");
    try {
      await work();
      if (message) toast(message);
      await load();
    } catch (failure) {
      setError(describe(failure));
    }
  };

  const removeEntries = async (items: CloudEntry[]) => {
    const ok = await confirm({
      title: "Przenieść do kosza?",
      message:
        items.length === 1 ? (
          <>
            <strong>{items[0].name}</strong> trafi do kosza chmury – można go stamtąd przywrócić.
          </>
        ) : (
          <>Wybrane elementy ({items.length}) trafią do kosza chmury – można je stamtąd przywrócić.</>
        ),
      confirmLabel: "Przenieś do kosza",
      danger: true,
    });
    if (ok) await run(() => cloudApi.remove(items.map((item) => item.path)), "Przeniesiono do kosza");
  };

  const zmienUklad = (next: Layout) => {
    setLayout(next);
    try {
      window.localStorage.setItem(KLUCZ_WIDOKU, next);
    } catch {
      /* pamięć przeglądarki bywa zablokowana – układ wraca do listy po odświeżeniu */
    }
  };

  const zipEntries = async (items: CloudEntry[]) => {
    setError("");
    try {
      await zipCloud(items.map((item) => item.path));
      toast("Archiwum ZIP zostało pobrane");
    } catch (failure) {
      setError(describe(failure));
    }
  };

  const actions = (entry: CloudEntry): MenuItem[] => {
    const isFile = entry.type === "file";
    return [
      ...(isFile && maPodglad(entry)
        ? [{ id: "podglad", label: "Podgląd", icon: <EyeIcon size={17} />, onSelect: () => setDialog({ kind: "preview", entry }) }]
        : []),
      ...(isFile && czyObrazEdytowalny(entry)
        ? [
            {
              id: "edytuj-obraz",
              label: "Edytuj obraz",
              icon: <EditIcon size={17} />,
              onSelect: () => setDialog({ kind: "preview", entry, edit: true }),
            },
          ]
        : []),
      ...(isFile
        ? [
            {
              id: "pobierz",
              label: "Pobierz",
              icon: <DownloadIcon size={17} />,
              onSelect: () => window.location.assign(downloadUrl(entry.path)),
            },
            {
              id: "do-rozmowy",
              label: "Wyślij do rozmowy",
              icon: <ChatIcon size={17} />,
              onSelect: () => setDialog({ kind: "chat", entries: [entry] }),
            },
          ]
        : [{ id: "zip", label: "Pobierz jako ZIP", icon: <DownloadIcon size={17} />, onSelect: () => void zipEntries([entry]) }]),
      { id: "udostepnij", label: "Udostępnij linkiem", icon: <LinkIcon size={17} />, onSelect: () => setDialog({ kind: "share", entry }) },
      ...(isFile
        ? [{ id: "wersje", label: "Wersje", icon: <HistoryIcon size={17} />, onSelect: () => setDialog({ kind: "versions", entry }) }]
        : []),
      {
        id: "ulubione",
        label: entry.favorite ? "Usuń z ulubionych" : "Dodaj do ulubionych",
        icon: <StarIcon size={17} />,
        onSelect: () => void run(() => cloudApi.setFavorite(entry.path, !entry.favorite)),
      },
      { id: "nazwa", label: "Zmień nazwę", icon: <EditIcon size={17} />, shortcut: ["F2"], onSelect: () => setDialog({ kind: "rename", entry }) },
      { id: "przenies", label: "Przenieś lub kopiuj", icon: <MoveIcon size={17} />, onSelect: () => setDialog({ kind: "move", entries: [entry] }) },
      { id: "usun", label: "Usuń", icon: <TrashIcon size={17} />, shortcut: ["Del"], destructive: true, onSelect: () => void removeEntries([entry]) },
    ];
  };

  const sortItems: MenuItem[] = SORTOWANIA.map((item) => ({
    id: `${item.key}-${item.ascending ? "rosnaco" : "malejaco"}`,
    label: item.label,
    checked: sort.key === item.key && sort.ascending === item.ascending,
    onSelect: () => setSort({ key: item.key, ascending: item.ascending }),
  }));

  const activeUploads = uploads.filter((upload) => upload.status === "uploading").length;

  if (niepodlaczona)
    return (
      <div className="@container flex h-full min-h-0 flex-col items-center justify-center bg-app">
        {/* Tytuł strony dla czytnika ekranu: na telefonie niesie go pasek kompaktowy
            powłoki, a w stanie „niepodłączone” moduł nie rysował na komputerze żadnego
            `h1`. */}
        <h1 className="sr-only">Chmura</h1>
        <EmptyState icon={<CloudIcon size={26} />} title="Chmura nie jest jeszcze podłączona" szerokosc="max-w-lg" poziom={2}>
          <p>
            Tu stanie Twoja przestrzeń na pliki: wszystko, co Nexus dla Ciebie przygotuje, i wszystko, co dodasz –
            z kopią, wersjami i dostępem z telefonu. Na tym serwerze przestrzeń w chmurze nie jest jeszcze gotowa.
          </p>
          <p className="mt-3">Pliki z rozmowy są w module „Pliki” i możesz z nich korzystać już teraz.</p>
          <button type="button" className={`mt-5 ${buttonClass.primary}`} onClick={() => openModule("pliki")}>
            Otwórz Pliki
          </button>
        </EmptyState>
      </div>
    );

  return (
    <div className="@container relative h-full min-h-0 bg-app">
      <div
        className="flex h-full min-h-0 flex-col @3xl:flex-row"
        onDragOver={(event) => {
          if (view !== "pliki" || !event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => event.currentTarget === event.target && setDragging(false)}
        onDrop={onDrop}
      >
        {/* Tytuł strony na telefonie: widoczny nagłówek modułu jest ukryty w wąskim kontenerze,
            a pasek powłoki niesie tylko etykietę. */}
        <h1 className="sr-only @3xl:hidden">Chmura</h1>
        {/* W wąskim kontenerze (telefon, panel) zakładki zawijają się nad listą; od `@3xl`
          wracają jako kolumna z boku. Szerokość kontenera, nie okna, bo moduł działa też w panelu. */}
        <nav
          aria-label="Widoki Chmury"
          className="flex shrink-0 flex-wrap gap-1 border-b border-line px-3 py-2 @3xl:w-56 @3xl:flex-col @3xl:flex-nowrap @3xl:border-r @3xl:border-b-0 @3xl:bg-side @3xl:px-2 @3xl:py-4"
        >
          {/* „Chmura”, nie „Cloud”: w pasku modułów, w menu konta i w treści produktu
            ta przestrzeń nazywa się po polsku. */}
          <h1 className="hidden px-3 pb-3 text-lg font-semibold @3xl:block">Chmura</h1>
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={view === item.id ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors @3xl:min-h-9 ${
                view === item.id ? "bg-hover font-medium text-fg" : "text-muted hover:bg-hover hover:text-fg"
              }`}
              onClick={() => {
                setQuery("");
                setView(item.id);
              }}
            >
              <item.icon size={18} /> {item.label}
            </button>
          ))}
          {quota?.used != null && (
            <div className="mt-auto hidden px-3 pt-4 text-xs text-muted @3xl:block">
              Zajęte: {formatSize(quota.used)}
              {quota.available != null && ` · wolne: ${formatSize(quota.available)}`}
            </div>
          )}
        </nav>

        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {view === "synchronizacja" ? (
            <SyncPanel onOpenCalendar={() => openModule("kalendarz")} />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 @3xl:px-5">
                {view === "pliki" && !searchResults ? (
                  <nav aria-label="Ścieżka" className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-sm">
                    {breadcrumbs(path).map((crumb, index, all) => (
                      <span key={crumb.path} className="flex min-w-0 items-center gap-0.5">
                        <button
                          type="button"
                          aria-current={index === all.length - 1 ? "location" : undefined}
                          className={`min-h-11 max-w-48 truncate rounded-md px-1.5 py-1 hover:bg-hover @3xl:min-h-9 ${
                            index === all.length - 1 ? "font-semibold" : "text-muted"
                          }`}
                          onClick={() => navigate(crumb.path)}
                        >
                          {crumb.name}
                        </button>
                        {index < all.length - 1 && (
                          <span className="text-muted" aria-hidden="true">
                            /
                          </span>
                        )}
                      </span>
                    ))}
                  </nav>
                ) : (
                  <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {searchResults ? `Wyniki wyszukiwania „${query.trim()}”` : VIEWS.find((item) => item.id === view)?.label}
                  </h2>
                )}
                {view !== "kosz" && (
                  <SearchInput
                    label="Szukaj w chmurze"
                    placeholder="Szukaj w chmurze"
                    value={query}
                    onChange={setQuery}
                    shortcut={[]}
                    className="w-full @xl:w-56"
                  />
                )}
                {view !== "kosz" && (
                  <div className="flex items-center gap-1">
                    {!searchResults && (
                      <Menu
                        align="end"
                        label="Sortowanie"
                        items={sortItems}
                        trigger={
                          <Button size="md" variant="secondary" aria-label="Sortowanie" className={DOTYK}>
                            Sortuj
                          </Button>
                        }
                        className="@2xl:hidden"
                      />
                    )}
                    <IconButton
                      icon={<ListIcon />}
                      label="Widok listy"
                      pressed={layout === "lista"}
                      variant="secondary"
                      onClick={() => zmienUklad("lista")}
                    />
                    <IconButton
                      icon={<GridIcon />}
                      label="Widok siatki"
                      pressed={layout === "siatka"}
                      variant="secondary"
                      onClick={() => zmienUklad("siatka")}
                    />
                  </div>
                )}
                {view === "pliki" && (
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      className={DOTYK}
                      aria-label="Nowy folder"
                      iconStart={<FolderPlusIcon size={18} />}
                      onClick={() => setDialog({ kind: "mkdir" })}
                    >
                      <span className="hidden @lg:inline">Nowy folder</span>
                    </Button>
                    <Button variant="primary" className={DOTYK} iconStart={<UploadIcon size={18} />} onClick={() => picker.current?.click()}>
                      Wgraj
                    </Button>
                    <input
                      ref={picker}
                      type="file"
                      multiple
                      hidden
                      aria-label="Wgraj pliki"
                      onChange={(event) => {
                        startUploads(Array.from(event.target.files ?? []));
                        event.target.value = "";
                      }}
                    />
                  </div>
                )}
              </div>

              {selectedEntries.length > 0 && (
                <div
                  role="toolbar"
                  aria-label="Działania na zaznaczonych"
                  className="flex flex-wrap items-center gap-1 border-b border-line bg-accent-soft/40 px-3 py-1.5 text-sm @3xl:px-5"
                >
                  <span className="mr-2 font-medium" aria-live="polite">
                    Zaznaczono: {selectedEntries.length}
                  </span>
                  <Button size="sm" variant="ghost" className={DOTYK} onClick={() => setDialog({ kind: "chat", entries: selectedEntries })}>
                    <ChatIcon size={16} /> Do rozmowy
                  </Button>
                  <Button size="sm" variant="ghost" className={DOTYK} onClick={() => setDialog({ kind: "move", entries: selectedEntries })}>
                    <MoveIcon size={16} /> Przenieś
                  </Button>
                  <Button size="sm" variant="ghost" className={DOTYK} onClick={() => void zipEntries(selectedEntries)}>
                    <DownloadIcon size={16} /> Pobierz ZIP
                  </Button>
                  <Button size="sm" variant="ghost" className={DOTYK} onClick={() => removeEntries(selectedEntries)}>
                    <TrashIcon size={16} /> Usuń
                  </Button>
                  <Button size="sm" variant="ghost" className={`${DOTYK} ml-auto`} onClick={() => setSelected(new Set())}>
                    Odznacz
                  </Button>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-24 @3xl:px-4">
                <div className="pt-3">
                  <ErrorBanner message={error} onClose={() => setError("")} />
                </div>
                {view === "kosz" ? (
                  <TrashList items={trash} onRestore={(item) => run(() => cloudApi.restoreTrash(item.id), `Przywrócono ${item.name}`)} />
                ) : entries === null && !searchResults ? (
                  <Loading />
                ) : shown.length === 0 ? (
                  searchResults ? (
                    <EmptyState icon={<SearchIcon size={26} />} title="Nic nie znaleziono">
                      Wyszukiwanie obejmuje nazwy plików i folderów w całej chmurze.
                    </EmptyState>
                  ) : view === "ulubione" ? (
                    <EmptyState icon={<StarIcon size={26} />} title="Brak ulubionych">
                      Oznacz gwiazdką pliki i foldery, do których często wracasz.
                    </EmptyState>
                  ) : (
                    <EmptyState icon={<UploadIcon size={26} />} title="Pusty folder">
                      Przeciągnij tu pliki albo użyj przycisku „Wgraj”. Duże pliki przesyłane są kawałkami, więc można wgrywać
                      nawet wielogigabajtowe nagrania.
                    </EmptyState>
                  )
                ) : (
                  <ListaChmury
                    entries={shown}
                    selected={selected}
                    layout={layout}
                    sort={sort}
                    pokazSciezke={searchResults !== null}
                    onSort={(key) => setSort((current) => ({ key, ascending: current.key === key ? !current.ascending : true }))}
                    onToggle={toggle}
                    onSelectAll={(all) => setSelected(all ? new Set(shown.map((entry) => entry.path)) : new Set())}
                    onOpen={open}
                    onRename={(entry) => setDialog({ kind: "rename", entry })}
                    onRemove={(items) => void removeEntries(items)}
                    actions={actions}
                  />
                )}
              </div>
            </>
          )}

          {uploads.length > 0 && (
            <div className="safe-bottom absolute right-3 bottom-3 left-3 z-20 max-h-72 overflow-hidden rounded-2xl border border-line bg-raised shadow-2xl @xl:left-auto @xl:w-96">
              <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-sm font-medium">
                <UploadIcon size={16} />
                <span className="flex-1" role="status">
                  {activeUploads ? `Wgrywanie (${activeUploads})` : "Wgrywanie zakończone"}
                </span>
                {!activeUploads && (
                  <IconButton icon={<CloseIcon size={16} />} label="Zamknij" size="sm" onClick={() => setUploads([])} />
                )}
              </div>
              <ul className="max-h-56 divide-y divide-line overflow-y-auto">
                {uploads.map((upload) => (
                  <li key={upload.id} className="px-3 py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate">{upload.name}</span>
                      {upload.status === "uploading" ? (
                        <>
                          <span className="text-xs text-muted tabular-nums">{Math.round(upload.progress * 100)}%</span>
                          <button
                            type="button"
                            className="min-h-11 px-2 text-xs text-muted hover:text-danger"
                            onClick={() => upload.controller.abort()}
                          >
                            Anuluj
                          </button>
                        </>
                      ) : upload.status === "done" ? (
                        <span className="text-xs text-success">Gotowe</span>
                      ) : (
                        <span className="text-xs text-danger" title={upload.error}>
                          Błąd
                        </span>
                      )}
                    </div>
                    {upload.status === "uploading" && (
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-accent-fill transition-[width]" style={{ width: `${upload.progress * 100}%` }} />
                      </div>
                    )}
                    {upload.status === "error" && <p className="mt-1 text-xs text-danger">{upload.error}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dragging && (
            <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-accent bg-accent-soft/90 text-lg font-medium text-accent">
              <UploadIcon size={32} />
              Upuść pliki, aby wgrać je do {path === "/" ? "chmury" : path}
            </div>
          )}
        </section>

        {dialog?.kind === "mkdir" && (
          <NameDialog
            title="Nowy folder"
            initial=""
            confirmLabel="Utwórz"
            onClose={() => setDialog(null)}
            onSubmit={async (name) => {
              await cloudApi.mkdir(joinPath(path, name));
              await load();
            }}
          />
        )}
        {dialog?.kind === "rename" && (
          <NameDialog
            title="Zmień nazwę"
            initial={dialog.entry.name}
            confirmLabel="Zmień"
            onClose={() => setDialog(null)}
            onSubmit={async (name) => {
              await cloudApi.rename(dialog.entry.path, name);
              await load();
            }}
          />
        )}
        {dialog?.kind === "share" && <ShareDialog entry={dialog.entry} onClose={() => setDialog(null)} onChanged={load} />}
        {dialog?.kind === "versions" && (
          <VersionsDialog
            entry={dialog.entry}
            onClose={() => setDialog(null)}
            onRestored={() => {
              toast("Przywrócono wersję");
              load();
            }}
          />
        )}
        {dialog?.kind === "move" && (
          <MoveDialog
            entries={dialog.entries}
            start={view === "pliki" ? path : "/"}
            onClose={() => setDialog(null)}
            onDone={(message) => {
              toast(message);
              load();
            }}
          />
        )}
        {dialog?.kind === "chat" && (
          <SendToChatDialog entries={dialog.entries} onClose={() => setDialog(null)} onSent={(id) => openConversation(id)} />
        )}
        {dialog?.kind === "preview" && (
          <PodgladChmury
            key={dialog.entry.path}
            entry={dialog.entry}
            startEdycja={dialog.edit}
            onClose={() => setDialog(null)}
            onChanged={() => void load()}
          />
        )}
        {confirmDialog}
        {toastNode}
      </div>
    </div>
  );
}

function ListIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function TrashList({ items, onRestore }: { items: TrashEntry[] | null; onRestore: (item: TrashEntry) => void }) {
  if (items === null) return <Loading />;
  if (items.length === 0)
    return (
      <EmptyState icon={<TrashIcon size={26} />} title="Kosz jest pusty">
        Usunięte pliki trafiają tutaj i można je przywrócić. Chmura automatycznie opróżnia stare elementy kosza.
      </EmptyState>
    );
  return (
    <ul className="divide-y divide-line text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 px-2 py-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-raised text-muted">
            {item.type === "folder" ? <FolderIcon size={22} /> : <FileIcon />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{item.name}</span>
            <span className="block truncate text-xs text-muted">
              z {item.original} · usunięto {formatDate(item.deleted)}
              {item.size !== null ? ` · ${formatSize(item.size)}` : ""}
            </span>
          </span>
          <Button variant="secondary" className={DOTYK} onClick={() => onRestore(item)}>
            <RestoreIcon size={16} /> Przywróć
          </Button>
        </li>
      ))}
    </ul>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
