// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/research/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient API modułów Research i Baza wiedzy (/api/research).

import { bladOdpowiedzi, bladPolaczenia } from "../../api";
import { komunikatDlaKlienta, zglosSiec } from "../../errors";

export type ResearchKind = "deep" | "scholar";
export type ResearchDepth = "quick" | "standard" | "deep";

export interface Collection {
  id: string;
  name: string;
  description: string;
  sources: number;
  notes: number;
  created_at: string;
  updated_at: string;
}

export interface Source {
  id: string;
  collection_id: string;
  kind: "strona" | "plik" | "praca" | "tekst";
  url: string;
  title: string;
  excerpt: string;
  chars: number;
  meta: Record<string, unknown>;
  file_id: string | null;
  indexed: boolean;
  index_error: string;
  created_at: string;
  updated_at: string;
  content?: string;
}

export interface Note {
  id: string;
  collection_id: string;
  source_id: string | null;
  title: string;
  content: string;
  indexed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Report {
  id: string;
  conversation_id: string;
  kind: ResearchKind;
  question: string;
  depth: ResearchDepth;
  collection_id: string | null;
  title: string;
  status: string;
  run_id: string | null;
  error: string;
  created_at: string;
}

export interface ReportDetail extends Report {
  report: string;
  active: boolean;
}

export interface PagePreview {
  url: string;
  final_url: string;
  title: string;
  description: string;
  site_name: string;
  author: string;
  published: string;
  text: string;
  truncated: boolean;
}

export interface SearchHit {
  id: string;
  type: "source" | "note";
  title: string;
  collection_id: string;
  score: number;
  text: string;
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers:
        body === undefined
          ? { "X-Nexus-Request": "1" }
          : { "X-Nexus-Request": "1", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (blad) {
    throw bladPolaczenia(blad);
  }
  zglosSiec(true);
  if (!response.ok) throw await bladOdpowiedzi(response);
  return (await response.json()) as T;
}

const BASE = "/api/research";

export const researchApi = {
  collections: () => call<Collection[]>("GET", `${BASE}/collections`),
  createCollection: (name: string, description = "") =>
    call<Collection>("POST", `${BASE}/collections`, { name, description }),
  updateCollection: (id: string, patch: { name?: string; description?: string }) =>
    call<Collection>("PATCH", `${BASE}/collections/${id}`, patch),
  deleteCollection: (id: string) => call<{ ok: boolean }>("DELETE", `${BASE}/collections/${id}`),

  sources: (collectionId: string) => call<Source[]>("GET", `${BASE}/collections/${collectionId}/sources`),
  addSource: (collectionId: string, input: { url?: string; file_id?: string; title?: string; content?: string }) =>
    call<Source>("POST", `${BASE}/collections/${collectionId}/sources`, input),
  source: (id: string) => call<Source>("GET", `${BASE}/sources/${id}`),
  updateSource: (id: string, patch: { title?: string; collection_id?: string }) =>
    call<Source>("PATCH", `${BASE}/sources/${id}`, patch),
  reindexSource: (id: string) => call<{ ok: boolean }>("POST", `${BASE}/sources/${id}/indeksuj`),
  deleteSource: (id: string) => call<{ ok: boolean }>("DELETE", `${BASE}/sources/${id}`),

  notes: (collectionId: string) => call<Note[]>("GET", `${BASE}/collections/${collectionId}/notes`),
  addNote: (collectionId: string, input: { title: string; content: string; source_id?: string | null }) =>
    call<Note>("POST", `${BASE}/collections/${collectionId}/notes`, input),
  updateNote: (id: string, patch: { title?: string; content?: string }) =>
    call<Note>("PATCH", `${BASE}/notes/${id}`, patch),
  deleteNote: (id: string) => call<{ ok: boolean }>("DELETE", `${BASE}/notes/${id}`),

  search: (query: string, collectionId?: string) => {
    const params = new URLSearchParams({ q: query });
    if (collectionId) params.set("collection_id", collectionId);
    return call<{ query: string; results: SearchHit[] }>("GET", `${BASE}/search?${params}`);
  },
  preview: (url: string) => call<PagePreview>("POST", `${BASE}/preview`, { url }),

  startResearch: (input: {
    question: string;
    kind: ResearchKind;
    depth: ResearchDepth;
    collection_id?: string | null;
    save_sources: boolean;
  }) => call<Report>("POST", `${BASE}/research`, input),
  reports: () => call<Report[]>("GET", `${BASE}/research`),
  report: (id: string) => call<ReportDetail>("GET", `${BASE}/research/${id}`),
  deleteReport: (id: string) => call<{ ok: boolean }>("DELETE", `${BASE}/research/${id}`),

  chat: (input: { source_ids?: string[]; note_ids?: string[]; collection_id?: string | null; question?: string }) =>
    call<{ conversation_id: string; run_id: string; title: string }>("POST", `${BASE}/conversation`, input),
};

export const ACTIVE = new Set(["queued", "running"]);

/** Nazwa domyślnej kolekcji badań na kontach sprzed zmiany („Research”). Serwer ich nie przenosi
 *  (nowe konta dostają od razu „Badania”), więc klient pokazuje tę nazwę po polsku. */
export const KOLEKCJA_BADAN = "Research";

/** Nazwa kolekcji do wyświetlenia: polska nazwa domyślnej kolekcji badań, reszta bez zmian. */
export function nazwaKolekcji(nazwa: string): string {
  return nazwa === KOLEKCJA_BADAN ? "Badania" : nazwa;
}

/** Czy to domyślna kolekcja badań (stara nazwa „Research” albo nowa „Badania”). */
export function czyKolekcjaBadan(nazwa: string): boolean {
  return nazwa === KOLEKCJA_BADAN || nazwa === "Badania";
}

/** Komunikat błędu do wyświetlenia. */
export function errorText(failure: unknown): string {
  return komunikatDlaKlienta(failure);
}

/** Data i godzina po polsku (krótko). */
export function shortDate(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
