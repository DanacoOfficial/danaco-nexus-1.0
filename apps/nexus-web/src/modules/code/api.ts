// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zapytania modułu Kod: projekty, pliki, git i rozmowy programistyczne.

import { bladOdpowiedzi, bladPolaczenia } from "../../api";
import { zglosSiec } from "../../errors";
import { request } from "../agents/api";

export interface Project {
  name: string;
  git: boolean;
  branch: string;
  modified: string;
}

export interface TreeEntry {
  name: string;
  path: string;
  type: "dir" | "file";
  size: number;
}

export interface FilePreview {
  path: string;
  size: number;
  binary: boolean;
  truncated: boolean;
  text: string;
}

export interface GitChange {
  path: string;
  index: string;
  worktree: string;
  from?: string;
}

export interface Commit {
  hash: string;
  author: string;
  date: string;
  subject: string;
}

/** Trafienie wyszukiwania tekstu w plikach projektu. */
export interface WynikSzukania {
  sciezka: string;
  wiersz: number;
  tekst: string;
}

export interface CodeConversation {
  id: string;
  title: string;
  updated_at: string;
  /** „wspolne” – wspólne drzewo projektu (blokada zapisu); „drzewo” – osobne drzewo robocze i gałąź sesji. */
  tryb?: TrybSesji;
  /** Gałąź, na której pracuje sesja (dla trybu „drzewo” – gałąź sesji). */
  galaz?: string;
  /** Ścieżka drzewa roboczego sesji (tylko tryb „drzewo”). */
  drzewo?: string;
}

export type TrybSesji = "wspolne" | "drzewo";

/** Wynik scalenia gałęzi sesji do gałęzi projektu (przy konflikcie scalenie jest wycofane). */
export interface WynikScalenia {
  scalono: boolean;
  konflikty: string[];
  galaz: string;
  galaz_bazowa: string;
  komunikat?: string;
}

const base = (name: string) => `/api/kod/projects/${encodeURIComponent(name)}`;
const query = (path: string) => `?sciezka=${encodeURIComponent(path)}`;

export const kodApi = {
  projects: () => request<Project[]>("GET", "/api/kod/projects"),
  create: (name: string, repoUrl: string) =>
    request<Project>("POST", "/api/kod/projects", { name, repo_url: repoUrl }),
  remove: (name: string) => request<{ ok: boolean }>("DELETE", base(name)),
  /** Uruchamia polecenie w katalogu projektu (nie powłoka — wykaz programów po stronie serwera). */
  polecenie: (name: string, polecenie: string) =>
    request<{ kod: number; wyjscie: string; obciete: boolean; polecenie: string }>(
      "POST",
      `${base(name)}/command`,
      { polecenie },
    ),
  tree: (name: string, path: string) =>
    request<{ path: string; entries: TreeEntry[] }>("GET", `${base(name)}/tree${query(path)}`),
  file: (name: string, path: string) => request<FilePreview>("GET", `${base(name)}/file${query(path)}`),
  status: (name: string) =>
    request<{ git: boolean; branch: string; changes: GitChange[] }>("GET", `${base(name)}/git/status`),
  diff: (name: string, path = "") =>
    request<{ diff: string; truncated: boolean }>("GET", `${base(name)}/git/diff${path ? query(path) : ""}`),
  log: (name: string) => request<Commit[]>("GET", `${base(name)}/git/log`),
  commit: (name: string, hash: string) =>
    request<{ diff: string; truncated: boolean }>("GET", `${base(name)}/git/commit/${encodeURIComponent(hash)}`),
  /** Pusty plik albo katalog; istniejący wpis kończy się błędem 409. */
  utworzWpis: (name: string, sciezka: string, katalog: boolean) =>
    request<{ sciezka: string; katalog: boolean }>("POST", `${base(name)}/files`, { sciezka, katalog }),
  /** Zmiana nazwy albo przeniesienie w obrębie projektu. */
  przenies: (name: string, z: string, na: string) => request<{ z: string; na: string }>("PATCH", `${base(name)}/files`, { z, na }),
  usunWpis: (name: string, path: string) => request<{ ok: boolean }>("DELETE", `${base(name)}/files${query(path)}`),
  szukaj: (name: string, tekst: string) => request<WynikSzukania[]>("GET", `${base(name)}/search?q=${encodeURIComponent(tekst)}`),
  /** Wgranie plików do katalogu projektu (bez nadpisywania istniejących). */
  wgraj: async (name: string, katalog: string, pliki: File[]) => {
    const dane = new FormData();
    for (const plik of pliki) dane.append("pliki", plik, plik.name);
    let odpowiedz: Response;
    try {
      odpowiedz = await fetch(`${base(name)}/files/upload?katalog=${encodeURIComponent(katalog)}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-Nexus-Request": "1" },
        body: dane,
      });
    } catch (blad) {
      throw bladPolaczenia(blad);
    }
    zglosSiec(true);
    if (!odpowiedz.ok) throw await bladOdpowiedzi(odpowiedz);
    return (await odpowiedz.json()) as Array<{ sciezka: string; rozmiar: number }>;
  },
  conversations: (name: string) => request<CodeConversation[]>("GET", `${base(name)}/conversations`),
  createConversation: (name: string) => request<CodeConversation>("POST", `${base(name)}/conversations`, {}),
  /** Druga i kolejne sesje: użytkownik wybiera tryb. */
  utworzSesje: (name: string, tryb: TrybSesji) =>
    request<CodeConversation>("POST", `${base(name)}/conversations`, { tryb }),
  scalSesje: (name: string, id: string) =>
    request<WynikScalenia>("POST", `${base(name)}/conversations/${encodeURIComponent(id)}/merge`, {}),
};

const ZDARZENIE_SESJI = "nexus:sesje-kodu";

/** Sesja projektu powstała albo zmieniła się w innym panelu: lista sesji modułu ma się odświeżyć. */
export function zglosZmianeSesji(projekt: string): void {
  window.dispatchEvent(new CustomEvent(ZDARZENIE_SESJI, { detail: projekt }));
}

export function nasluchujZmianSesji(projekt: string, naZmiane: () => void): () => void {
  const obsluga = (zdarzenie: Event) => {
    if ((zdarzenie as CustomEvent<string>).detail === projekt) naZmiane();
  };
  window.addEventListener(ZDARZENIE_SESJI, obsluga);
  return () => window.removeEventListener(ZDARZENIE_SESJI, obsluga);
}

export const zipUrl = (name: string) => `${base(name)}/zip`;
export const downloadFileUrl = (name: string, path: string) => `${base(name)}/download${query(path)}`;

/** Czytelny opis zmiany z kodów git status (indeks + katalog roboczy). */
export function changeLabel(change: GitChange): { label: string; tone: "add" | "del" | "mod" } {
  const code = `${change.index}${change.worktree}`;
  if (code === "??" || change.index === "A") return { label: "nowy", tone: "add" };
  if (code.includes("D")) return { label: "usunięty", tone: "del" };
  if (code.includes("R")) return { label: "przeniesiony", tone: "mod" };
  return { label: "zmieniony", tone: "mod" };
}

/** Klasa wiersza różnic (dodane, usunięte, nagłówki). */
export function diffLineClass(line: string): string {
  if (line.startsWith("+++") || line.startsWith("---")) return "text-muted";
  if (line.startsWith("+")) return "kod-diff-add";
  if (line.startsWith("-")) return "kod-diff-del";
  if (line.startsWith("@@")) return "text-accent";
  if (line.startsWith("diff ") || line.startsWith("index ") || line.startsWith("commit ")) return "text-muted";
  return "";
}

/** Reguła serwera (agent/spaces.py, PROJECT_NAME): pierwszy znak litera lub cyfra, dalej litery, cyfry i `._-`, do 64 znaków, bez „..”. */
export const NAZWA_PROJEKTU = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const PODPOWIEDZ_NAZWY = "Litery bez polskich znaków, cyfry, kropka, podkreślnik i myślnik – do 64 znaków, bez spacji.";

/** Komunikat o niepoprawnej nazwie projektu albo pusty tekst; pusta nazwa jest poprawna (bywa wyprowadzana z adresu). */
export function bladNazwyProjektu(nazwa: string): string {
  if (!nazwa) return "";
  if (/\s/.test(nazwa)) return "Nazwa nie może zawierać spacji – użyj myślnika albo podkreślnika.";
  if (nazwa.length > 64) return "Nazwa może mieć najwyżej 64 znaki.";
  if (!/^[A-Za-z0-9]/.test(nazwa)) return "Nazwa zaczyna się od litery lub cyfry.";
  if (nazwa.includes("..")) return "Nazwa nie może zawierać dwóch kropek pod rząd.";
  if (!NAZWA_PROJEKTU.test(nazwa)) return "Dozwolone są litery bez polskich znaków, cyfry, kropka, podkreślnik i myślnik.";
  return "";
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
