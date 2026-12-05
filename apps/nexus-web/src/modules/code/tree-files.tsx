// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/tree-files.tsx
// Responsibility:   Implements tree-files.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przeglądarka plików projektu Kodu: drzewo z klawiaturą (role tree), menu działań, wgrywanie
// przeciągnięciem, znaczniki stanu git i wyszukiwanie tekstu w plikach.

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { ChevronIcon, DownloadIcon, EditIcon, FileIcon, PlusIcon, TrashIcon } from "../../components/icons";
import { mimeDlaNazwy } from "../../components/preview/sources";
import { useOtwieraniePaneli } from "../../shell/panels/context-panels";
import { MoreIcon } from "../../shell/icons";
import { FolderIcon, IconButton, Menu, SearchInput, type MenuEntry } from "../../ui";
import { downloadFileUrl, kodApi, zipUrl, type GitChange, type TreeEntry, type WynikSzukania } from "./api";
import {
  bladNazwyWpisu,
  nazwaWpisu,
  polaczSciezke,
  przodkowie,
  rodzicSciezki,
  wierszeDrzewa,
  znacznikiGit,
  type WierszDrzewa,
} from "./tree";
import { OknoNazwy, OknoPotwierdzenia } from "./confirmation";
import { wczytajUklad, zapiszUklad } from "./layout-project";

const errorText = (powod: unknown) => (powod instanceof Error ? powod.message : String(powod));

type Okno =
  | { typ: "nowy"; katalog: boolean; cel: string }
  | { typ: "nazwa"; wpis: TreeEntry }
  | { typ: "usun"; wpis: TreeEntry };

/** Pobranie przez tymczasowy odnośnik: strona zostaje na miejscu, przeglądarka zapisuje plik. */
function pobierz(adres: string, nazwa: string) {
  const odnosnik = document.createElement("a");
  odnosnik.href = adres;
  odnosnik.download = nazwa;
  document.body.appendChild(odnosnik);
  odnosnik.click();
  odnosnik.remove();
}

export function DrzewoPlikow({
  project,
  version,
  selected,
  onSelect,
  onZmiana,
  onUsunieto,
  onZmienionoNazwe,
}: {
  project: string;
  /** Zmiana wartości wczytuje drzewo i stan git ponownie. */
  version: number;
  selected: string;
  onSelect: (sciezka: string) => void;
  /** Wpis został utworzony, przeniesiony, usunięty albo wgrany. */
  onZmiana: () => void;
  onUsunieto: (sciezka: string) => void;
  onZmienionoNazwe: (z: string, na: string) => void;
}) {
  const panele = useOtwieraniePaneli();
  const [wpisy, setWpisy] = useState<Record<string, TreeEntry[]>>({});
  const [otwarte, setOtwarte] = useState<Set<string>>(
    () => new Set(["", ...(wczytajUklad(project).katalogi ?? [])]),
  );
  const [fokus, setFokus] = useState("");
  const [blad, setBlad] = useState("");
  const [komunikat, setKomunikat] = useState("");
  const [okno, setOkno] = useState<Okno | null>(null);
  const [zmiany, setZmiany] = useState<GitChange[]>([]);
  const [nadCelem, setNadCelem] = useState<string | null>(null);
  const [szukane, setSzukane] = useState("");
  const [wyniki, setWyniki] = useState<WynikSzukania[] | null>(null);
  const [szukanie, setSzukanie] = useState(false);
  const chceFokus = useRef(false);
  const drzewo = useRef<HTMLDivElement>(null);

  const wczytajKatalog = useCallback(
    async (sciezka: string) => {
      try {
        const lista = await kodApi.tree(project, sciezka);
        setWpisy((biezace) => ({ ...biezace, [sciezka]: lista.entries }));
      } catch (powod) {
        if (sciezka === "") setBlad(errorText(powod));
        // Zapamiętany katalog mógł zniknąć – jest po prostu zwijany.
        else setOtwarte((biezace) => new Set([...biezace].filter((wpis) => wpis !== sciezka)));
      }
    },
    [project],
  );

  useEffect(() => {
    // Odświeżenie wczytuje ponownie rozwinięte katalogi; rozwinięcie wczytuje katalog samo,
    // więc zbiór rozwiniętych nie jest zależnością.
    setBlad("");
    for (const sciezka of otwarte) void wczytajKatalog(sciezka);
    kodApi
      .status(project)
      .then((wynik) => setZmiany(wynik.changes))
      .catch(() => setZmiany([]));
  }, [wczytajKatalog, project, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const zapamietajKatalogi = (zbior: Set<string>) =>
    zapiszUklad(project, { katalogi: [...zbior].filter((wpis) => wpis !== "") });

  const rozwin = useCallback(
    (sciezki: string[]) => {
      setOtwarte((biezace) => {
        const nowe = new Set(biezace);
        let dodano = false;
        for (const sciezka of sciezki) {
          if (nowe.has(sciezka)) continue;
          nowe.add(sciezka);
          dodano = true;
          void wczytajKatalog(sciezka);
        }
        if (dodano) zapamietajKatalogi(nowe);
        return dodano ? nowe : biezace;
      });
    },
    [wczytajKatalog], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const przelacz = (sciezka: string) => {
    if (otwarte.has(sciezka)) {
      const nowe = new Set(otwarte);
      nowe.delete(sciezka);
      setOtwarte(nowe);
      zapamietajKatalogi(nowe);
    } else {
      rozwin([sciezka]);
    }
  };

  // Otwarty plik jest widoczny w drzewie: jego katalogi nadrzędne są rozwinięte.
  useEffect(() => {
    if (selected) rozwin(przodkowie(selected));
  }, [selected, rozwin]);

  const wiersze = useMemo(() => wierszeDrzewa(wpisy, otwarte), [wpisy, otwarte]);
  const git = useMemo(() => znacznikiGit(zmiany), [zmiany]);

  // Roving tabindex: dokładnie jeden wiersz jest w kolejności tabulacji.
  const wierszFokusu = wiersze.some((w) => w.wpis.path === fokus)
    ? fokus
    : (wiersze.find((w) => w.wpis.path === selected)?.wpis.path ?? wiersze[0]?.wpis.path ?? "");

  const wierszDom = (sciezka: string): HTMLElement | undefined =>
    Array.from(drzewo.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? []).find((element) => element.dataset.sciezka === sciezka);

  useEffect(() => {
    if (!chceFokus.current) return;
    chceFokus.current = false;
    wierszDom(fokus)?.focus();
  }, [fokus, wiersze]); // eslint-disable-line react-hooks/exhaustive-deps

  const idzDo = (sciezka: string) => {
    chceFokus.current = true;
    setFokus(sciezka);
  };

  const otworzMenu = (sciezka: string) => {
    wierszDom(sciezka)?.querySelector<HTMLElement>("[data-menu-wiersza]")?.click();
  };

  const celNowego = (wpis: TreeEntry) => (wpis.type === "dir" ? wpis.path : rodzicSciezki(wpis.path));

  const akcje = {
    otworzObok: (wpis: TreeEntry) =>
      panele?.otworzObok({
        rodzaj: "plik",
        zrodlo: { rodzaj: "projektKodu", kontekst: project },
        sciezka: wpis.path,
        nazwa: wpis.name,
        mime: mimeDlaNazwy(wpis.name, ""),
      }),
    pobierz: (wpis: TreeEntry) => pobierz(downloadFileUrl(project, wpis.path), wpis.name),
  };

  const klawisz = (zdarzenie: KeyboardEvent<HTMLDivElement>, wiersz: WierszDrzewa, indeks: number) => {
    // Klawisze menu i innych kontrolek wewnątrz wiersza nie sterują drzewem.
    if (zdarzenie.target !== zdarzenie.currentTarget) return;
    const { wpis } = wiersz;
    const jestKatalogiem = wpis.type === "dir";
    const rozwiniety = otwarte.has(wpis.path);
    const zatrzymaj = () => zdarzenie.preventDefault();
    switch (zdarzenie.key) {
      case "ArrowDown":
        zatrzymaj();
        if (wiersze[indeks + 1]) idzDo(wiersze[indeks + 1]!.wpis.path);
        break;
      case "ArrowUp":
        zatrzymaj();
        if (wiersze[indeks - 1]) idzDo(wiersze[indeks - 1]!.wpis.path);
        break;
      case "Home":
        zatrzymaj();
        if (wiersze[0]) idzDo(wiersze[0].wpis.path);
        break;
      case "End":
        zatrzymaj();
        if (wiersze.length) idzDo(wiersze[wiersze.length - 1]!.wpis.path);
        break;
      case "ArrowRight":
        zatrzymaj();
        if (jestKatalogiem && !rozwiniety) rozwin([wpis.path]);
        else if (jestKatalogiem && wiersze[indeks + 1]?.poziom === wiersz.poziom + 1) idzDo(wiersze[indeks + 1]!.wpis.path);
        break;
      case "ArrowLeft":
        zatrzymaj();
        if (jestKatalogiem && rozwiniety) przelacz(wpis.path);
        else if (wiersz.poziom > 0) idzDo(rodzicSciezki(wpis.path));
        break;
      case "Enter":
      case " ":
        zatrzymaj();
        if (jestKatalogiem) przelacz(wpis.path);
        else onSelect(wpis.path);
        break;
      case "F2":
        zatrzymaj();
        setOkno({ typ: "nazwa", wpis });
        break;
      case "Delete":
        zatrzymaj();
        setOkno({ typ: "usun", wpis });
        break;
      case "ContextMenu":
        zatrzymaj();
        otworzMenu(wpis.path);
        break;
      case "F10":
        if (zdarzenie.shiftKey) {
          zatrzymaj();
          otworzMenu(wpis.path);
        }
        break;
    }
  };

  // --- działania na serwerze --------------------------------------------------------------------

  const utworz = async (nazwa: string, cel: string, katalog: boolean) => {
    const sciezka = polaczSciezke(cel, nazwa);
    await kodApi.utworzWpis(project, sciezka, katalog);
    setKomunikat("");
    rozwin(przodkowie(katalog ? `${sciezka}/x` : sciezka));
    onZmiana();
    if (!katalog) onSelect(sciezka);
  };

  const zmienNazwe = async (wpis: TreeEntry, nazwa: string) => {
    if (nazwa === wpis.name) return;
    const cel = polaczSciezke(rodzicSciezki(wpis.path), nazwa);
    await kodApi.przenies(project, wpis.path, cel);
    setKomunikat("");
    onZmienionoNazwe(wpis.path, cel);
    onZmiana();
  };

  const usun = async (wpis: TreeEntry) => {
    try {
      await kodApi.usunWpis(project, wpis.path);
      setKomunikat("");
      onUsunieto(wpis.path);
      onZmiana();
    } catch (powod) {
      setKomunikat(errorText(powod));
    }
  };

  const wgraj = async (pliki: File[], katalog: string) => {
    if (pliki.length === 0) return;
    try {
      const wgrane = await kodApi.wgraj(project, katalog, pliki);
      setKomunikat(wgrane.length === 1 ? `Wgrano plik „${nazwaWpisu(wgrane[0]!.sciezka)}”.` : `Wgrano pliki: ${wgrane.length}.`);
      if (katalog) rozwin([katalog]);
      onZmiana();
    } catch (powod) {
      setKomunikat(errorText(powod));
    }
  };

  const czyPliki = (zdarzenie: DragEvent) => Array.from(zdarzenie.dataTransfer?.types ?? []).includes("Files");
  const przeciaganie = (katalog: string) => ({
    onDragOver: (zdarzenie: DragEvent) => {
      if (!czyPliki(zdarzenie)) return;
      zdarzenie.preventDefault();
      zdarzenie.stopPropagation();
      zdarzenie.dataTransfer.dropEffect = "copy";
      setNadCelem(katalog);
    },
    onDragLeave: (zdarzenie: DragEvent) => {
      zdarzenie.stopPropagation();
      setNadCelem((biezacy) => (biezacy === katalog ? null : biezacy));
    },
    onDrop: (zdarzenie: DragEvent) => {
      if (!czyPliki(zdarzenie)) return;
      zdarzenie.preventDefault();
      zdarzenie.stopPropagation();
      setNadCelem(null);
      void wgraj(Array.from(zdarzenie.dataTransfer.files), katalog);
    },
  });

  // --- wyszukiwanie ------------------------------------------------------------------------------

  useEffect(() => {
    const tekst = szukane.trim();
    if (tekst.length < 2) {
      setWyniki(null);
      setSzukanie(false);
      return;
    }
    setSzukanie(true);
    let aktualne = true;
    const zegar = window.setTimeout(() => {
      kodApi
        .szukaj(project, tekst)
        .then((lista) => aktualne && setWyniki(lista))
        .catch((powod) => {
          if (!aktualne) return;
          setWyniki([]);
          setKomunikat(errorText(powod));
        })
        .finally(() => aktualne && setSzukanie(false));
    }, 300);
    return () => {
      aktualne = false;
      window.clearTimeout(zegar);
    };
  }, [szukane, project, version]);

  // --- menu --------------------------------------------------------------------------------------

  const pozycjeMenu = (wpis: TreeEntry): MenuEntry[] => {
    const plik = wpis.type === "file";
    return [
      ...(plik && panele
        ? [{ id: "obok", label: "Otwórz obok", onSelect: () => akcje.otworzObok(wpis) }]
        : []),
      { id: "nowy-plik", label: "Nowy plik", icon: <PlusIcon size={16} />, onSelect: () => setOkno({ typ: "nowy", katalog: false, cel: celNowego(wpis) }) },
      { id: "nowy-katalog", label: "Nowy katalog", icon: <FolderIcon />, onSelect: () => setOkno({ typ: "nowy", katalog: true, cel: celNowego(wpis) }) },
      { id: "nazwa", label: "Zmień nazwę", icon: <EditIcon size={16} />, shortcut: ["F2"], onSelect: () => setOkno({ typ: "nazwa", wpis }) },
      ...(plik ? [{ id: "pobierz", label: "Pobierz plik", icon: <DownloadIcon size={16} />, onSelect: () => akcje.pobierz(wpis) }] : []),
      { type: "separator" as const },
      { id: "usun", label: "Usuń", icon: <TrashIcon size={16} />, shortcut: ["Delete"], destructive: true, onSelect: () => setOkno({ typ: "usun", wpis }) },
    ];
  };

  const menuDrzewa: MenuEntry[] = [
    { id: "nowy-plik", label: "Nowy plik", icon: <PlusIcon size={16} />, onSelect: () => setOkno({ typ: "nowy", katalog: false, cel: "" }) },
    { id: "nowy-katalog", label: "Nowy katalog", icon: <FolderIcon />, onSelect: () => setOkno({ typ: "nowy", katalog: true, cel: "" }) },
    { type: "separator" },
    { id: "zip", label: "Pobierz projekt (ZIP)", icon: <DownloadIcon size={16} />, onSelect: () => pobierz(zipUrl(project), `${project}.zip`) },
  ];

  const tytulOkna = okno?.typ === "nowy" ? (okno.katalog ? "Nowy katalog" : "Nowy plik") : "Zmiana nazwy";

  return (
    <div className="flex min-h-0 flex-1 flex-col" {...przeciaganie("")}>
      <div className="flex items-start gap-1 p-2 pb-0">
        <SearchInput
          label="Szukaj w plikach"
          placeholder="Szukaj w plikach"
          size="sm"
          shortcut={[]}
          value={szukane}
          onChange={setSzukane}
          searching={szukanie}
          className="min-w-0 flex-1"
        />
        <Menu
          align="end"
          label="Działania drzewa"
          trigger={<IconButton icon={<MoreIcon size={16} />} label="Działania drzewa" size="sm" hideTooltip />}
          items={menuDrzewa}
        />
      </div>
      {komunikat && (
        <p role="status" className="px-3 pt-2 text-xs text-muted">
          {komunikat}
        </p>
      )}
      {blad && (
        <p role="alert" className="px-3 pt-2 text-xs text-danger">
          {blad}
        </p>
      )}
      {wyniki !== null && szukane.trim().length >= 2 ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-2" role="region" aria-label="Wyniki wyszukiwania">
          <p role="status" className="px-2 pb-1 text-xs text-muted">
            {szukanie ? "Wyszukiwanie…" : wyniki.length === 0 ? "Brak wyników." : `Wyniki: ${wyniki.length}`}
          </p>
          <ul>
            {wyniki.map((wynik, indeks) => (
              <li key={`${wynik.sciezka}:${wynik.wiersz}:${indeks}`}>
                <button
                  type="button"
                  onClick={() => onSelect(wynik.sciezka)}
                  className="block w-full rounded-md px-2 py-1 text-left hover:bg-hover"
                  aria-label={`${wynik.sciezka}, wiersz ${wynik.wiersz}`}
                >
                  <span className="block truncate font-mono text-xs text-fg">
                    {wynik.sciezka}:{wynik.wiersz}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted">{wynik.tekst.trim()}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <nav
          className={`min-h-0 flex-1 overflow-y-auto p-2 ${nadCelem === "" ? "bg-hover" : ""}`}
          aria-label="Pliki projektu"
        >
          <div ref={drzewo} role="tree" aria-label="Drzewo plików">
            {wiersze.map((wiersz, indeks) => {
              const { wpis } = wiersz;
              const katalog = wpis.type === "dir";
              const znacznik = katalog ? null : git.plik(wpis.path);
              return (
                <div
                  key={wpis.path}
                  role="treeitem"
                  data-sciezka={wpis.path}
                  aria-label={[wpis.name, znacznik?.opis, katalog && git.katalog(wpis.path) ? "zawiera zmiany" : ""].filter(Boolean).join(", ")}
                  aria-level={wiersz.poziom + 1}
                  aria-setsize={wiersz.rozmiar}
                  aria-posinset={wiersz.pozycja}
                  aria-expanded={katalog ? otwarte.has(wpis.path) : undefined}
                  aria-selected={selected === wpis.path}
                  tabIndex={wierszFokusu === wpis.path ? 0 : -1}
                  onFocus={(zdarzenie) => {
                    if (zdarzenie.target === zdarzenie.currentTarget) setFokus(wpis.path);
                  }}
                  onClick={() => {
                    setFokus(wpis.path);
                    if (katalog) przelacz(wpis.path);
                    else onSelect(wpis.path);
                  }}
                  onKeyDown={(zdarzenie) => klawisz(zdarzenie, wiersz, indeks)}
                  onContextMenu={(zdarzenie) => {
                    zdarzenie.preventDefault();
                    setFokus(wpis.path);
                    otworzMenu(wpis.path);
                  }}
                  {...(katalog ? przeciaganie(wpis.path) : przeciaganie(rodzicSciezki(wpis.path)))}
                  className={`group relative flex cursor-pointer items-center gap-1.5 rounded-md py-0.5 pr-1 text-sm outline-none hover:bg-hover focus-within:z-20 hover:z-20 focus-visible:ring-2 focus-visible:ring-accent ${
                    selected === wpis.path ? "bg-hover text-fg" : "text-fg/90"
                  } ${nadCelem === wpis.path ? "bg-hover ring-1 ring-accent" : ""}`}
                  style={{ paddingLeft: 8 + wiersz.poziom * 14 }}
                >
                  {katalog ? (
                    <>
                      <ChevronIcon size={13} className={`shrink-0 text-muted transition-transform ${otwarte.has(wpis.path) ? "rotate-90" : ""}`} />
                      <FolderIcon className="shrink-0 text-accent" />
                    </>
                  ) : (
                    <FileIcon size={15} className="ml-[19px] shrink-0 text-muted" />
                  )}
                  <span className="min-w-0 flex-1 truncate py-1">{wpis.name}</span>
                  {znacznik && (
                    <span
                      className={`shrink-0 text-[11px] font-medium ${
                        znacznik.ton === "add" ? "text-success" : znacznik.ton === "del" ? "text-danger" : "text-accent"
                      }`}
                    >
                      <span aria-hidden="true">{znacznik.litera}</span>
                      <span className="sr-only">{znacznik.opis}</span>
                    </span>
                  )}
                  {katalog && git.katalog(wpis.path) && (
                    <span className="shrink-0 text-accent" title="Zawiera zmiany">
                      <span aria-hidden="true">•</span>
                      <span className="sr-only">zawiera zmiany</span>
                    </span>
                  )}
                  <span
                    className="shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
                    onClick={(zdarzenie) => zdarzenie.stopPropagation()}
                  >
                    <Menu
                      align="end"
                      label={`Działania: ${wpis.name}`}
                      trigger={
                        <IconButton icon={<MoreIcon size={16} />} label={`Działania: ${wpis.name}`} size="xs" hideTooltip tabIndex={-1} data-menu-wiersza="" />
                      }
                      items={pozycjeMenu(wpis)}
                    />
                  </span>
                </div>
              );
            })}
          </div>
          {wpisy[""]?.length === 0 && <p className="px-2 text-sm text-muted">Pusty projekt.</p>}
        </nav>
      )}
      <OknoNazwy
        open={okno?.typ === "nowy" || okno?.typ === "nazwa"}
        tytul={tytulOkna}
        etykietaPola={okno?.typ === "nowy" && okno.katalog ? "Nazwa katalogu" : "Nazwa"}
        poczatkowa={okno?.typ === "nazwa" ? okno.wpis.name : ""}
        etykieta={okno?.typ === "nazwa" ? "Zmień" : "Utwórz"}
        waliduj={bladNazwyWpisu}
        onPotwierdz={async (nazwa) => {
          if (okno?.typ === "nowy") await utworz(nazwa, okno.cel, okno.katalog);
          else if (okno?.typ === "nazwa") await zmienNazwe(okno.wpis, nazwa);
        }}
        onZamknij={() => setOkno((biezace) => (biezace?.typ === "usun" ? biezace : null))}
      />
      <OknoPotwierdzenia
        open={okno?.typ === "usun"}
        tytul={okno?.typ === "usun" ? `Usunąć „${okno.wpis.name}”?` : "Usunąć wpis?"}
        opis={
          okno?.typ === "usun" && okno.wpis.type === "dir"
            ? "Katalog zostanie usunięty razem z całą zawartością. Tej operacji nie można cofnąć."
            : "Plik zostanie usunięty z projektu. Tej operacji nie można cofnąć."
        }
        etykieta="Usuń"
        onPotwierdz={() => (okno?.typ === "usun" ? usun(okno.wpis) : undefined)}
        onZamknij={() => setOkno((biezace) => (biezace?.typ === "usun" ? null : biezace))}
      />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
