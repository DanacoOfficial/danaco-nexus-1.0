// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient API portalu: treści, wyszukiwanie, kontakt i punkty edycyjne administratora.
// Uwierzytelnienie i nagłówek CSRF zapewnia wspólny klient aplikacji (src/api.ts).

import { apiRequest, ApiError } from "../api";

export type RodzajTresci = "blog" | "wiedza" | "dokumentacja" | "strona";
export type StatusTresci = "szkic" | "opublikowany";

export interface SkrotTresci {
  id: string;
  kind: RodzajTresci;
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  tags: string[];
  status: StatusTresci;
  position: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface MetadaneSeo {
  meta_title?: string;
  meta_description?: string;
  og_image?: string;
  canonical?: string;
  noindex?: boolean;
}

export interface PelnaTresc extends SkrotTresci {
  body: string;
  seo: MetadaneSeo;
  related?: SkrotTresci[];
}

export interface StronaListy {
  items: SkrotTresci[];
  total: number;
  page: number;
  pages: number;
  per_page: number;
}

export interface WynikSzukania {
  query: string;
  items: (SkrotTresci & { score: number })[];
  total: number;
}

export interface WiadomoscKontaktowa {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  handled: boolean;
  created_at: string;
  /** Kiedy zespół odpowiedział (ustawia serwer przy znaczniku „Odpowiedziano”). */
  odpowiedziano_at?: string | null;
  kategoria?: string;
}

/** Stan obsługi zgłoszenia po zmianie w panelu. */
export interface ObslugaZgloszenia {
  id: string;
  handled: boolean;
  odpowiedziano_at: string | null;
  kategoria: string;
}

/** Kategorie zgłoszeń — te same co ``KATEGORIE`` w ``backend/nexus/portal/zgloszenia.py``. */
export const KATEGORIE_ZGLOSZEN = ["pytanie", "zakres pracy", "firma", "płatności", "błąd", "inne"] as const;

export interface StanPortalu {
  admin: boolean;
}

export interface ZnacznikTresci {
  tag: string;
  count: number;
}

const PORTAL = "/api/portal";

function zapytanie(wartosci: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [nazwa, wartosc] of Object.entries(wartosci)) {
    if (wartosc !== undefined && wartosc !== "") params.set(nazwa, String(wartosc));
  }
  const tekst = params.toString();
  return tekst ? `?${tekst}` : "";
}

/** Strony publiczne nie pokazują autora (plan spójności, R1): pole nie trafia też do danych prerenderu. */
function bezAutora<T extends { author?: string }>(pozycja: T): T {
  return { ...pozycja, author: "" };
}

export const portalApi = {
  stan: () => apiRequest<StanPortalu>("GET", `${PORTAL}/state`),

  lista: (opcje: { typ?: RodzajTresci; tag?: string; q?: string; strona?: number; na_stronie?: number }) =>
    apiRequest<StronaListy>("GET", `${PORTAL}/contents${zapytanie(opcje)}`).then((strona) => ({
      ...strona,
      items: strona.items.map(bezAutora),
    })),

  szczegoly: (typ: RodzajTresci, slug: string) =>
    apiRequest<PelnaTresc>("GET", `${PORTAL}/contents/${typ}/${encodeURIComponent(slug)}`).then((pozycja) => ({
      ...bezAutora(pozycja),
      related: pozycja.related?.map(bezAutora),
    })),

  znaczniki: (typ?: RodzajTresci) =>
    apiRequest<ZnacznikTresci[]>("GET", `${PORTAL}/tags${zapytanie({ typ })}`),

  szukaj: (q: string, typ?: RodzajTresci) =>
    apiRequest<WynikSzukania>("GET", `${PORTAL}/search${zapytanie({ q, typ })}`),

  kontakt: (dane: { name: string; email: string; subject: string; message: string; strona?: string }) =>
    apiRequest<{ ok: boolean }>("POST", `${PORTAL}/contact`, dane),

  admin: {
    lista: (opcje: { typ?: RodzajTresci; status?: StatusTresci; q?: string; na_stronie?: number }) =>
      apiRequest<StronaListy>("GET", `${PORTAL}/admin/contents${zapytanie(opcje)}`),
    szczegoly: (id: string) => apiRequest<PelnaTresc>("GET", `${PORTAL}/admin/contents/${id}`),
    utworz: (dane: Partial<PelnaTresc>) => apiRequest<PelnaTresc>("POST", `${PORTAL}/admin/contents`, dane),
    zmien: (id: string, dane: Partial<PelnaTresc>) =>
      apiRequest<PelnaTresc>("PATCH", `${PORTAL}/admin/contents/${id}`, dane),
    publikacja: (id: string, status: StatusTresci) =>
      apiRequest<PelnaTresc>("POST", `${PORTAL}/admin/contents/${id}/publication`, { status }),
    usun: (id: string) => apiRequest<{ ok: boolean }>("DELETE", `${PORTAL}/admin/contents/${id}`),
    wiadomosci: () => apiRequest<WiadomoscKontaktowa[]>("GET", `${PORTAL}/admin/messages`),
    obsluzWiadomosc: (id: string, dane: { odpowiedziano?: boolean; kategoria?: string }) =>
      apiRequest<ObslugaZgloszenia>("PATCH", `${PORTAL}/admin/messages/${id}`, dane),
  },
};

/** Komunikat błędu do pokazania użytkownikowi. */
export function komunikat(error: unknown, zapasowy = "Nie udało się wykonać operacji."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return zapasowy;
}

/** Data w formacie czytelnym dla czytelnika strony (na przykład 20 września 2026). */
export function dataPolska(iso: string | null): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  // Strefa stała: ta sama data na serwerze prerenderu i w przeglądarce, niezależnie od jej strefy.
  return data.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
