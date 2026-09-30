// Moduł Kod: przestrzenie projektów, drzewo plików z podglądem, zmiany i historia git,
// sesja programistyczna nad repozytorium (rozmowa w trybie „code”).

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type SVGProps } from "react";
import { ChevronIcon, DownloadIcon, FileIcon, PlusIcon, RefreshIcon, TrashIcon } from "../../components/icons";
import { MoreIcon } from "../../shell/icons";
import { Button, Input, Menu, Sheet } from "../../ui";
import { PodgladPliku } from "../../components/podglad/PodgladPliku";
import { mimeDlaNazwy } from "../../components/podglad/zrodla";
import { useOtwieraniePaneli } from "../../shell/panele/kontekstPaneli";
import type { ModulePageProps, NexusModule } from "../registry";
import {
  bladNazwyProjektu,
  changeLabel,
  diffLineClass,
  kodApi,
  PODPOWIEDZ_NAZWY,
  zipUrl,
  type Commit,
  type GitChange,
  type Project,
  type TreeEntry,
} from "./api";
import "./kod.css";
import { OknoPotwierdzenia } from "./Potwierdzenie";
import { SesjaKodu } from "./SesjaKodu";
import { SesjeProjektu } from "./SesjeProjektu";
import { Terminal } from "./Terminal";
import { usunUklad, wczytajUklad, zapiszUklad } from "./ukladProjektu";

type Tab = "pliki" | "zmiany" | "historia" | "terminal" | "sesja";
const ZAKLADKI: readonly string[] = ["pliki", "zmiany", "historia", "terminal", "sesja"];

function CodeIcon({ size = 20, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />
    </svg>
  );
}

function FolderIcon({ size = 16, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

const nazwaPliku = (sciezka: string) => sciezka.split("/").pop() ?? sciezka;
const errorText = (reason: unknown) => (reason instanceof Error ? reason.message : String(reason));
/** Szerokość okna roboczego modułu, w którym mieszczą się kolumny (nie okna przeglądarki). */
const SZEROKO = 896; // 56 rem: projekty + podgląd + panel sesji obok siebie
const PODZIAL_MIN = 1088; // 68 rem: dwie połówki sesji po co najmniej 320 px

/** Szerokość elementu (ResizeObserver); bez obserwatora przyjmuje szeroki układ. */
function useSzerokosc(): [(element: HTMLElement | null) => void, number] {
  const [szerokosc, setSzerokosc] = useState(1280);
  const [element, setElement] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!element || typeof ResizeObserver === "undefined") return;
    const zmierz = () => setSzerokosc(element.getBoundingClientRect().width || 1280);
    zmierz();
    const obserwator = new ResizeObserver(zmierz);
    obserwator.observe(element);
    return () => obserwator.disconnect();
  }, [element]);
  return [setElement, szerokosc];
}

// --- podgląd różnic ----------------------------------------------------------------------------

export function DiffView({ diff, empty }: { diff: string; empty: string }) {
  if (!diff.trim()) return <p className="p-4 text-sm text-muted">{empty}</p>;
  return (
    <pre className="kod-code min-h-0 flex-1 overflow-auto py-2" tabIndex={0} role="region" aria-label="Różnice w plikach">
      {diff.split("\n").map((line, index) => (
        <div key={index} className={`px-3 whitespace-pre ${diffLineClass(line)}`}>
          {line || " "}
        </div>
      ))}
    </pre>
  );
}

// --- drzewo plików -----------------------------------------------------------------------------

function Tree({
  project,
  version,
  selected,
  onSelect,
}: {
  project: string;
  version: number;
  selected: string;
  onSelect: (path: string) => void;
}) {
  const [entries, setEntries] = useState<Record<string, TreeEntry[]>>({});
  const [open, setOpen] = useState<Set<string>>(() => new Set([""]));
  const [error, setError] = useState("");

  const loadDir = useCallback(
    async (path: string) => {
      try {
        const listing = await kodApi.tree(project, path);
        setEntries((current) => ({ ...current, [path]: listing.entries }));
      } catch (reason) {
        setError(errorText(reason));
      }
    },
    [project],
  );

  useEffect(() => {
    // Odświeżenie (np. po zakończeniu zadania) wczytuje ponownie otwarte katalogi;
    // rozwinięcie katalogu wczytuje go samodzielnie, więc zbiór otwartych nie jest zależnością.
    for (const path of open) void loadDir(path);
  }, [loadDir, version]);

  const toggle = (path: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
        if (!entries[path]) void loadDir(path);
      }
      return next;
    });
  };

  const render = (path: string, depth: number) =>
    (entries[path] ?? []).map((entry) => (
      <li key={entry.path}>
        <button
          type="button"
          onClick={() => (entry.type === "dir" ? toggle(entry.path) : onSelect(entry.path))}
          className={`flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-sm hover:bg-hover ${
            selected === entry.path ? "bg-hover text-fg" : "text-fg/90"
          }`}
          style={{ paddingLeft: 8 + depth * 14 }}
          aria-expanded={entry.type === "dir" ? open.has(entry.path) : undefined}
        >
          {entry.type === "dir" ? (
            <>
              <ChevronIcon size={13} className={`shrink-0 text-muted transition-transform ${open.has(entry.path) ? "rotate-90" : ""}`} />
              <FolderIcon size={15} className="shrink-0 text-accent" />
            </>
          ) : (
            <FileIcon size={15} className="ml-[19px] shrink-0 text-muted" />
          )}
          <span className="truncate">{entry.name}</span>
        </button>
        {entry.type === "dir" && open.has(entry.path) && <ul>{render(entry.path, depth + 1)}</ul>}
      </li>
    ));

  return (
    <nav className="min-h-0 overflow-y-auto p-2" aria-label="Pliki projektu">
      {error && <p className="px-2 text-xs text-danger">{error}</p>}
      <ul>{render("", 0)}</ul>
      {entries[""]?.length === 0 && <p className="px-2 text-sm text-muted">Pusty projekt.</p>}
    </nav>
  );
}

// --- zakładki git ------------------------------------------------------------------------------

function Changes({ project, version }: { project: string; version: number }) {
  const [changes, setChanges] = useState<GitChange[]>([]);
  const [branch, setBranch] = useState("");
  const [selected, setSelected] = useState("");
  const [diff, setDiff] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    kodApi
      .status(project)
      .then((status) => {
        setChanges(status.changes);
        setBranch(status.branch);
      })
      .catch((reason) => setError(errorText(reason)));
  }, [project, version]);

  useEffect(() => {
    kodApi
      .diff(project, selected)
      .then((result) => setDiff(result.diff + (result.truncated ? "\n… (skrócono)" : "")))
      .catch((reason) => setError(errorText(reason)));
  }, [project, selected, version]);

  return (
    <div className="flex min-h-0 flex-1 flex-col @[38rem]/glowna:flex-row">
      <div className="max-h-48 shrink-0 overflow-y-auto border-b border-line p-2 @[38rem]/glowna:max-h-none @[38rem]/glowna:w-64 @[38rem]/glowna:border-r @[38rem]/glowna:border-b-0">
        <p className="px-2 pb-2 text-xs text-muted">
          Gałąź: <span className="font-mono">{branch || "–"}</span> · zmian: {changes.length}
        </p>
        <button
          type="button"
          onClick={() => setSelected("")}
          className={`w-full rounded-md px-2 py-1 text-left text-sm hover:bg-hover ${selected === "" ? "bg-hover" : ""}`}
        >
          Wszystkie zmiany
        </button>
        {changes.map((change) => {
          const { label, tone } = changeLabel(change);
          return (
            <button
              key={change.path}
              type="button"
              onClick={() => setSelected(change.path)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-hover ${
                selected === change.path ? "bg-hover" : ""
              }`}
            >
              <span className="min-w-0 flex-1 truncate font-mono text-xs">{change.path}</span>
              <span
                className={`shrink-0 text-xs ${tone === "add" ? "text-success" : tone === "del" ? "text-danger" : "text-accent"}`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {error && <p className="px-3 py-2 text-sm text-danger">{error}</p>}
        <DiffView diff={diff} empty="Brak zmian względem ostatniego commitu." />
      </div>
    </div>
  );
}

function History({ project, version }: { project: string; version: number }) {
  const [commits, setCommits] = useState<Commit[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [diff, setDiff] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    kodApi
      .log(project)
      .then(setCommits)
      .catch((reason) => setError(errorText(reason)));
  }, [project, version]);

  useEffect(() => {
    if (!selected) return;
    kodApi
      .commit(project, selected)
      .then((result) => setDiff(result.diff))
      .catch((reason) => setError(errorText(reason)));
  }, [project, selected]);

  return (
    <div className="flex min-h-0 flex-1 flex-col @[38rem]/glowna:flex-row">
      <ol className="max-h-56 shrink-0 overflow-y-auto border-b border-line p-2 @[38rem]/glowna:max-h-none @[38rem]/glowna:w-80 @[38rem]/glowna:border-r @[38rem]/glowna:border-b-0">
        {commits.length === 0 && <li className="px-2 text-sm text-muted">Brak commitów.</li>}
        {commits.map((commit) => (
          <li key={commit.hash}>
            <button
              type="button"
              onClick={() => setSelected(commit.hash)}
              className={`w-full rounded-md px-2 py-1.5 text-left hover:bg-hover ${selected === commit.hash ? "bg-hover" : ""}`}
            >
              <span className="block truncate text-sm">{commit.subject}</span>
              <span className="block text-xs text-muted">
                <span className="font-mono">{commit.hash.slice(0, 8)}</span> · {commit.author} ·{" "}
                {new Date(commit.date).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flex min-h-0 flex-1 flex-col">
        {error && <p className="px-3 py-2 text-sm text-danger">{error}</p>}
        <DiffView diff={selected ? diff : ""} empty="Wybierz commit, aby zobaczyć zmiany." />
      </div>
    </div>
  );
}

// --- projekty ----------------------------------------------------------------------------------

function NewProjectForm({ onCreated }: { onCreated: (project: Project) => void }) {
  const [name, setName] = useState("");
  const [repo, setRepo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bladNazwy = bladNazwyProjektu(name.trim());

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || (!name.trim() && !repo.trim())) return;
    // Ta sama reguła co na serwerze: błąd stoi pod polem, zanim cokolwiek pójdzie do sieci.
    if (bladNazwy) return;
    setBusy(true);
    setError("");
    try {
      onCreated(await kodApi.create(name.trim(), repo.trim()));
      setName("");
      setRepo("");
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-line p-3">
      <Input
        label="Nazwa projektu"
        hideLabel
        size="sm"
        value={name}
        onChange={setName}
        placeholder="Nazwa projektu"
        description={PODPOWIEDZ_NAZWY}
        error={bladNazwy || undefined}
        autoComplete="off"
      />
      <input
        value={repo}
        onChange={(event) => setRepo(event.target.value)}
        placeholder="https://… (opcjonalnie: klonuj repozytorium)"
        className="w-full rounded-lg border border-line bg-app px-2 py-1.5 text-sm outline-none focus:border-accent"
        aria-label="Adres repozytorium"
        inputMode="url"
      />
      <button
        type="submit"
        disabled={busy || Boolean(bladNazwy) || (!name.trim() && !repo.trim())}
        className="w-full rounded-lg bg-accent-fill px-3 py-1.5 text-sm font-medium text-on-accent hover:bg-accent-fill-hover disabled:opacity-50"
      >
        {busy ? (repo.trim() ? "Klonuję…" : "Tworzę…") : repo.trim() ? "Klonuj" : "Utwórz"}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );
}

export function KodPage({ openConversation }: ModulePageProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<Tab>("pliki");
  const [plik, setPlik] = useState<string | null>(null);
  const [niezapisany, setNiezapisany] = useState(false);
  const [oczekujacy, setOczekujacy] = useState<string | null>(null);
  const byloZmian = useRef(false);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [korzen, szerokoscModulu] = useSzerokosc();
  // W oknie roboczym sesje otwierają się w panelach obok; poza nim moduł ma własny panel sesji.
  const panele = useOtwieraniePaneli();
  const wide = !panele && szerokoscModulu >= SZEROKO;
  const mozeDzielic = !panele && szerokoscModulu >= PODZIAL_MIN;
  const [podzialWlaczony, setPodzialStan] = useState(false);
  const podzial = podzialWlaczony && mozeDzielic;
  const [sesjaA, setSesjaA] = useState<string | null>(null);
  const [sesjaB, setSesjaB] = useState<string | null>(null);
  const [szuflada, setSzuflada] = useState(false);
  const [usuwanie, setUsuwanie] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const items = await kodApi.projects();
      setProjects(items);
      setCurrent((selected) => (selected && items.some((item) => item.name === selected) ? selected : (items[0]?.name ?? null)));
    } catch (reason) {
      setError(errorText(reason));
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  // Po otwarciu projektu wraca zapamiętany układ (plik, zakładka, podział); bez niego otwiera się
  // opis projektu (README), a gdy go nie ma – pierwszy plik z korzenia. Wybór użytkownika to nadpisuje.
  useEffect(() => {
    setPlik(null);
    setNiezapisany(false);
    if (!current) return;
    const zapisany = wczytajUklad(current);
    setTab(zapisany.zakladka && ZAKLADKI.includes(zapisany.zakladka) ? (zapisany.zakladka as Tab) : "pliki");
    setPodzialStan(zapisany.podzial ?? false);
    if (zapisany.plik === null) return;
    let aktualne = true;
    void (async () => {
      try {
        if (zapisany.plik) {
          const rodzic = zapisany.plik.includes("/") ? zapisany.plik.slice(0, zapisany.plik.lastIndexOf("/")) : "";
          const { entries } = await kodApi.tree(current, rodzic);
          if (entries.some((wpis) => wpis.type === "file" && wpis.path === zapisany.plik)) {
            if (aktualne) setPlik(zapisany.plik);
            return;
          }
        }
        const { entries } = await kodApi.tree(current, "");
        const pliki = entries.filter((wpis) => wpis.type === "file");
        const start = pliki.find((wpis) => /^readme(\.|$)/i.test(wpis.name)) ?? pliki[0] ?? null;
        if (start && aktualne) setPlik(start.path);
      } catch {
        // Brak dostępu albo pusty projekt – zostaje stan „nic nie wybrano”.
      }
    })();
    return () => {
      aktualne = false;
    };
  }, [current]);

  const zapamietany = useMemo(() => (current ? wczytajUklad(current) : {}), [current]);

  const zmienZakladke = (nowa: Tab) => {
    setTab(nowa);
    if (current) zapiszUklad(current, { zakladka: nowa });
  };
  const przelaczPodzial = () => {
    const nowy = !podzialWlaczony;
    setPodzialStan(nowy);
    if (current) zapiszUklad(current, { podzial: nowy });
  };
  const ustawPlik = (sciezka: string | null) => {
    setPlik(sciezka);
    if (current) zapiszUklad(current, { plik: sciezka });
  };
  const zapiszSesjeA = (id: string | null) => {
    setSesjaA(id);
    if (id && current) zapiszUklad(current, { sesjaA: id });
  };
  const zapiszSesjeB = (id: string | null) => {
    setSesjaB(id);
    if (id && current) zapiszUklad(current, { sesjaB: id });
  };
  const otworzSesje = (id: string | null) => {
    if (current) panele?.otworzObok({ rodzaj: "rozmowa", tryb: "code", projekt: current, id });
  };

  const refresh = useCallback(() => setVersion((value) => value + 1), []);

  const openFile = (path: string) => {
    if (!current) return;
    if (niezapisany && path !== plik) {
      setOczekujacy(path);
      return;
    }
    ustawPlik(path);
    zmienZakladke("pliki");
  };

  // Zapis i odrzucenie zmian w edytorze zmieniają stan repozytorium: odświeżenie odsłania je w „Zmiany”.
  const zmianaEdytora = useCallback((zmieniony: boolean) => {
    setNiezapisany(zmieniony);
    if (byloZmian.current && !zmieniony) setVersion((wartosc) => wartosc + 1);
    byloZmian.current = zmieniony;
  }, []);

  const remove = async () => {
    if (!current) return;
    try {
      await kodApi.remove(current);
      usunUklad(current);
      setCurrent(null);
      await loadProjects();
    } catch (reason) {
      setError(errorText(reason));
    }
  };

  const biezacyProjekt = projects.find((pozycja) => pozycja.name === current) ?? null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "pliki", label: "Pliki" },
    { id: "zmiany", label: "Zmiany" },
    { id: "historia", label: "Historia" },
    { id: "terminal", label: "Terminal" },
    ...(wide ? [] : [{ id: "sesja" as const, label: "Sesja" }]),
  ];
  const activeTab: Tab = wide && tab === "sesja" ? "pliki" : tab;

  return (
    <div ref={korzen} className="@container/kod h-full min-h-0 w-full">
    <div className="flex h-full min-h-0 w-full flex-col @4xl/kod:flex-row">
      <aside className="shrink-0 border-b border-line p-3 @4xl/kod:w-60 @4xl/kod:overflow-y-auto @4xl/kod:border-r @4xl/kod:border-b-0">
        {/* Nagłówek nosi nazwę modułu, taką samą jak jego etykieta w pasku i w Ustawieniach;
          lista pod nim ma własny podpis „Projekty”. */}
        <div className="mb-2 flex items-center gap-2">
          <h1 className="flex-1 text-lg font-semibold">Kod</h1>
          <button
            type="button"
            onClick={() => setAdding(!adding)}
            className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-fg"
            aria-label="Nowy projekt"
            aria-expanded={adding}
          >
            <PlusIcon size={16} />
          </button>
        </div>
        {adding && (
          <NewProjectForm
            onCreated={(project) => {
              setAdding(false);
              setProjects((items) => [project, ...items]);
              setCurrent(project.name);
            }}
          />
        )}
        <h2 className="mt-2 text-xs font-medium text-muted">Projekty</h2>
        <ul className="mt-1 flex gap-1 overflow-x-auto @4xl/kod:block @4xl/kod:space-y-0.5" aria-label="Projekty">
          {projects.map((project) => (
            <li key={project.name} className="shrink-0">
              <button
                type="button"
                onClick={() => setCurrent(project.name)}
                className={`w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover ${
                  current === project.name ? "bg-hover font-medium" : ""
                }`}
              >
                <span className="block truncate">{project.name}</span>
                {project.branch && <span className="block text-xs text-muted">{project.branch}</span>}
              </button>
            </li>
          ))}
        </ul>
        {projects.length === 0 && !adding && (
          <p className="mt-2 text-sm text-muted">
            Nie masz jeszcze projektu. Załóż pusty przyciskiem <b className="text-fg">+</b> albo
            sklonuj repozytorium — Nexus będzie w nim czytał i zmieniał pliki, uruchamiał testy i git.
          </p>
        )}
      </aside>

      {current ? (
        <>
          <section className="@container/glowna flex min-h-0 min-w-0 flex-1 flex-col" aria-label={`Projekt ${current}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
              {/* Pasek zaczyna się nazwą projektu: bez niej z samych zakładek nie było widać,
                nad czym się pracuje, a nazwa stała wyłącznie w kolumnie obok. */}
              <div className="mr-1 flex min-w-0 items-baseline gap-2">
                <span className="truncate text-sm font-semibold text-fg">{current}</span>
                {biezacyProjekt?.branch && (
                  <span className="shrink-0 rounded-md bg-hover px-1.5 py-0.5 text-[11px] text-muted">
                    {biezacyProjekt.branch}
                  </span>
                )}
              </div>
              <div
                className="order-last flex max-w-full basis-full gap-1 overflow-x-auto @[38rem]/glowna:order-none @[38rem]/glowna:basis-auto"
                role="tablist"
                aria-label="Widoki projektu"
              >
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === item.id}
                    onClick={() => zmienZakladke(item.id)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-sm whitespace-nowrap ${
                      activeTab === item.id ? "bg-hover font-medium" : "text-muted hover:text-fg"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {/* Odświeżenie zostaje twardym przyciskiem — sięga się po nie w trakcie pracy.
                Pobranie paczki i usunięcie projektu schodzą pod „⋯”: pierwsze jest rzadkie,
                drugie nieodwracalne, a stało dotąd jako naga ikona kosza tuż obok pobierania. */}
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={refresh}
                  className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-fg"
                  aria-label="Odśwież"
                  title="Odśwież"
                >
                  <RefreshIcon size={16} />
                </button>
                <Menu
                  align="end"
                  label={`Projekt ${current}`}
                  trigger={
                    <button
                      type="button"
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-fg"
                      aria-label="Działania projektu"
                    >
                      <MoreIcon size={16} />
                    </button>
                  }
                  items={[
                    {
                      id: "zip",
                      label: "Pobierz projekt (ZIP)",
                      icon: <DownloadIcon size={16} />,
                      onSelect: () => {
                        window.location.href = zipUrl(current);
                      },
                    },
                    { type: "separator" },
                    {
                      id: "usun",
                      label: "Usuń projekt",
                      icon: <TrashIcon size={16} />,
                      destructive: true,
                      onSelect: () => setUsuwanie(true),
                    },
                  ]}
                />
              </div>
            </div>
            <OknoPotwierdzenia
              open={usuwanie}
              tytul={`Usunąć projekt „${current}”?`}
              opis="Projekt zostanie usunięty z serwera razem z historią zmian i sesjami. Tej operacji nie można cofnąć."
              etykieta="Usuń projekt"
              onPotwierdz={remove}
              onZamknij={() => setUsuwanie(false)}
            />
            {error && (
              <p className="border-b border-line px-3 py-1.5 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            {activeTab === "pliki" && (
              <div className="flex min-h-0 flex-1 flex-col @[40rem]/glowna:flex-row">
                {/* Drzewo stoi obok podglądu tylko wtedy, gdy kolumna jest dość szeroka;
                    w węższej zwija się do szuflady otwieranej przyciskiem. */}
                <div className="hidden shrink-0 overflow-hidden border-r border-line @[40rem]/glowna:flex @[40rem]/glowna:w-64 @[40rem]/glowna:flex-col">
                  <Tree key={current} project={current} version={version} selected={plik ?? ""} onSelect={openFile} />
                </div>
                <div className="flex items-center border-b border-line px-3 py-1.5 @[40rem]/glowna:hidden">
                  <Button size="sm" variant="secondary" onClick={() => setSzuflada(true)} aria-haspopup="dialog">
                    Drzewo plików
                  </Button>
                </div>
                <Sheet open={szuflada} onOpenChange={setSzuflada} title="Pliki projektu" side="left">
                  {szuflada && (
                    <Tree
                      project={current}
                      version={version}
                      selected={plik ?? ""}
                      onSelect={(path) => {
                        setSzuflada(false);
                        openFile(path);
                      }}
                    />
                  )}
                </Sheet>
                {plik ? (
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <PodgladPliku
                      zrodlo={{ rodzaj: "projektKodu", kontekst: current }}
                      sciezka={plik}
                      nazwa={nazwaPliku(plik)}
                      mime={mimeDlaNazwy(nazwaPliku(plik), "")}
                      naZmiany={zmianaEdytora}
                      naZamknij={() => ustawPlik(null)}
                    />
                  </div>
                ) : (
                  // Jedno szare zdanie w pustce na pół ekranu wyglądało na brak treści,
                  // a nie na stan „nic jeszcze nie wybrano”. Tu jest powód i droga dalej.
                  <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
                    <CodeIcon size={28} className="text-subtle" />
                    <p className="text-sm font-medium text-fg">Podgląd pliku</p>
                    <p className="max-w-xs text-sm text-muted">
                      Wybierz plik z drzewa obok, żeby zobaczyć jego treść. Zmiany zrobione przez
                      Nexusa znajdziesz w zakładce „Zmiany”.
                    </p>
                  </div>
                )}
              </div>
            )}
            <OknoPotwierdzenia
              open={oczekujacy !== null}
              tytul="Odrzucić zmiany?"
              opis={`Plik „${plik ? nazwaPliku(plik) : ""}” ma niezapisane zmiany. Otwarcie innego pliku je utraci.`}
              etykieta="Odrzuć zmiany"
              onPotwierdz={() => {
                setNiezapisany(false);
                byloZmian.current = false;
                if (oczekujacy) {
                  ustawPlik(oczekujacy);
                  zmienZakladke("pliki");
                }
              }}
              onZamknij={() => setOczekujacy(null)}
            />
            {activeTab === "terminal" && <Terminal key={current} project={current} />}
            {activeTab === "zmiany" && <Changes project={current} version={version} />}
            {activeTab === "historia" && <History project={current} version={version} />}
            {activeTab === "sesja" && (
              <div className="flex min-h-0 flex-1 flex-col">
                {panele ? (
                  <SesjeProjektu project={current} ostatnia={wczytajUklad(current).sesjaPanelu} onOtworz={otworzSesje} />
                ) : (
                  <SesjaKodu
                    project={current}
                    onRunFinished={refresh}
                    openConversation={openConversation}
                    sesja={zapamietany.sesjaA}
                    onZmianaSesji={zapiszSesjeA}
                  />
                )}
              </div>
            )}
          </section>
          {wide && (
            <aside
              className={`flex min-h-0 shrink-0 flex-col border-l border-line ${
                podzial ? "w-[55%] max-w-[60rem] min-w-[40rem]" : "w-[30%] max-w-[28rem] min-w-80"
              }`}
              aria-label="Sesja kodu"
            >
              <div className="flex items-center gap-1 border-b border-line px-2 py-1">
                <span className="text-xs font-medium text-muted">Sesja</span>
                {/* Dwie sesje obok siebie: jedna pisze kod, druga sprawdza albo pracuje
                    nad innym wątkiem. Bez tego trzeba było czekać na zakończenie jednej. */}
                {mozeDzielic && (
                  <button
                    type="button"
                    onClick={przelaczPodzial}
                    className="ml-auto rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-hover hover:text-fg"
                    aria-pressed={podzial}
                  >
                    {podzial ? "Jedna sesja" : "Podziel okno"}
                  </button>
                )}
              </div>
              <div className="flex min-h-0 flex-1">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <SesjaKodu
                    project={current}
                    onRunFinished={refresh}
                    openConversation={openConversation}
                    sesja={zapamietany.sesjaA}
                    wykluczone={sesjaB ? [sesjaB] : []}
                    onZmianaSesji={zapiszSesjeA}
                    etykieta={podzial ? "Sesja kodu – pierwsza" : undefined}
                  />
                </div>
                {podzial && (
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-line">
                    <SesjaKodu
                      key={`${current}-druga`}
                      project={current}
                      onRunFinished={refresh}
                      openConversation={openConversation}
                      startOd="nowa"
                      sesja={zapamietany.sesjaB}
                      wykluczone={sesjaA ? [sesjaA] : []}
                      onZmianaSesji={zapiszSesjeB}
                      etykieta="Sesja kodu – druga"
                    />
                  </div>
                )}
              </div>
            </aside>
          )}
        </>
      ) : (
        // Ekran bez wybranego projektu zajmuje trzy czwarte okna, więc musi coś robić.
        // Wcześniej stała tu jedna linijka na środku pustki — moduł wyglądał na zepsuty
        // albo niegotowy. Tutaj jest to, co człowiek ma zrobić dalej, i to, czego może
        // się po module spodziewać.
        <section className="grid flex-1 place-items-center p-6" aria-label="Projekty programistyczne">
          <div className="w-full max-w-lg text-center">
            <CodeIcon size={36} className="mx-auto text-subtle" />
            <h2 className="mt-4 font-heading text-xl font-semibold text-fg">Projekty programistyczne</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              Nexus pracuje w katalogu projektu: czyta i zmienia pliki, uruchamia testy i polecenia
              git, a Ty widzisz każdą zmianę w zakładce „Zmiany”. Terminal obok wykonuje polecenia
              w tym samym katalogu.
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="ui-nacisk mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-accent-fill px-5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-fill-hover"
            >
              <PlusIcon size={16} /> Nowy projekt
            </button>
            <p className="mt-3 text-xs text-subtle">
              Możesz też sklonować publiczne repozytorium — adres podajesz w tym samym formularzu.
            </p>
          </div>
        </section>
      )}
    </div>
    </div>
  );
}

export const module: NexusModule = {
  id: "kod",
  label: "Kod",
  description: "Praca nad repozytorium: zmiany, testy i historia sesji w jednym oknie.",
  icon: CodeIcon,
  order: 60,
  Page: KodPage,
};
