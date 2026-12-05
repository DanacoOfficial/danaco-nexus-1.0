// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/pages/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient API Twórcy stron.

import { requestJson } from "../_creative/http";

export interface SiteVersion {
  id: string;
  created_at: string;
  note: string;
  files: number;
  size: number;
}

export interface Site {
  address: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  published_version: string | null;
  publish_request: { requested_at: string; note: string } | null;
  /** Termin wycofania publikacji ponad limit planu (plan wygasł albo zmienił się na niższy). */
  wycofanie_po?: string | null;
  conversation_id: string | null;
  versions: SiteVersion[];
  public_url: string;
}

export interface SiteFile {
  path: string;
  size: number;
  modified: string;
}

export interface SiteDetail extends Site {
  files: SiteFile[];
  preview_url: string;
}

const base = (address: string) => `/api/pages/${encodeURIComponent(address)}`;

/** Ile stron plan konta pozwala mieć opublikowanych naraz (`limit` = null — bez limitu). */
export interface StanPublikacji {
  limit: number | null;
  opublikowane: number;
  probny: boolean;
}

/** Zdanie o limicie publikacji dla listy stron; pusty tekst, gdy limitu nie ma. */
export function opisLimituPublikacji(stan: StanPublikacji | null): string {
  if (!stan || typeof stan.limit !== "number") return "";
  if (stan.limit <= 0) {
    return stan.probny
      ? "Publikacja stron jest dostępna w opłaconym planie – bez niego strona zostaje szkicem z podglądem."
      : "Twój plan nie obejmuje publikacji stron – strona zostaje szkicem z podglądem.";
  }
  return `Opublikowane strony: ${stan.opublikowane} z ${stan.limit} w Twoim planie.`;
}

export interface Preset {
  preset: string;
  nazwa: string;
  opis: string;
  /** Katalog presetu na serwerze (układ programów rozstrzyga serwer) — do polecenia dla agenta. */
  sciezka: string;
}

export interface SzablonKolekcji {
  id: string;
  nazwa: string;
  charakter: string[];
  podstrony: number;
  licencja: string;
  /** Katalog szablonu na serwerze — do polecenia dla agenta. */
  sciezka: string;
}

export interface KatalogKitu {
  dostepny: boolean;
  presety: Preset[];
  motywy: string[];
  /** Szablony otwarte z gotową, zbudowaną witryną — wstawiane do szkicu bez budowania. */
  szablony: SzablonKolekcji[];
}

export const sitesApi = {
  list: () => requestJson<Site[]>("GET", "/api/pages"),
  /** Presety branżowe zestawu Danaco Web Kit — gotowe układy na start. */
  kit: () => requestJson<KatalogKitu>("GET", "/api/pages/kit"),
  publikacja: () => requestJson<StanPublikacji>("GET", "/api/pages/_publication"),
  create: (title: string, description: string, address?: string) =>
    requestJson<Site>("POST", "/api/pages", { title, description, address: address || null }),
  get: (address: string) => requestJson<SiteDetail>("GET", base(address)),
  update: (address: string, values: { title?: string; description?: string }) =>
    requestJson<Site>("PATCH", base(address), values),
  remove: (address: string) => requestJson<{ ok: boolean }>("DELETE", base(address)),
  conversation: (address: string) => requestJson<{ conversation_id: string }>("POST", `${base(address)}/conversation`),
  readFile: (address: string, path: string) =>
    requestJson<{ path: string; content: string }>("GET", `${base(address)}/files/${path.split("/").map(encodeURIComponent).join("/")}`),
  saveVersion: (address: string, note: string) => requestJson<SiteVersion>("POST", `${base(address)}/versions`, { note }),
  restore: (address: string, version: string) =>
    requestJson<Site>("POST", `${base(address)}/versions/${encodeURIComponent(version)}/restore`),
  publish: (address: string) => requestJson<Site>("POST", `${base(address)}/publish`),
  unpublish: (address: string) => requestJson<Site>("POST", `${base(address)}/withdraw`),
  rejectPublish: (address: string) => requestJson<Site>("POST", `${base(address)}/reject-publications`),
};

export function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
