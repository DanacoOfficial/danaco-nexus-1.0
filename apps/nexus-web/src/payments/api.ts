// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/payments/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Plan i dostęp konta (fasady Nexusa nad Nexus Home) oraz publiczny cennik dla strony produktu.
// Zakup, zmiana planu, faktury i grupy są w panelu konta Nexus Home.

import { apiRequest } from "../api";

export type Okres = "miesiac" | "rok";

export interface LimityPlanu {
  zadania_rownolegle: number;
  /** Rozmiar jednego pliku w MB, który egzekwuje Nexus; katalog planów Home go nie zna, więc w cenniku
   * dopisuje go fasada Nexusa, a bez niej pola nie ma. */
  plik_mb?: number;
  automatyzacje: number;
  konta: number;
  /** Przestrzeń konta w MB — podaje ją stan subskrypcji (limity stosowane), a nie cennik. */
  przestrzen_mb?: number;
  /** Ile stron konto może mieć opublikowanych naraz; -1 — bez limitu (kontrola publikacji wyłączona). */
  strony?: number;
}

/** Plan z cennika Nexus Home (`GET /api/account/payments/pricing`, umowa planów platformy z 07.10.2026). */
export interface PlanInfo {
  kod: string;
  nazwa: string;
  opis: string;
  bezplatny: boolean;
  znacznik: string;
  zawartosc: string[];
  /** Kolejność wyświetlania w cenniku. */
  kolejnosc: number;
  /** Aplikacje platformy w planie (`nexus`, `nexus-one`, `nexus-mail`). */
  aplikacje: string[];
  /** Usługi planu; asystent Nexus to usługa `agent`. */
  uslugi: string[];
  /** Ile razy zakres pracy agenta przewyższa podstawowy (0 — plan bez asystenta). */
  krotnosc_agenta: number;
  /** Kredyty dopisywane do konta na każdy okres rozliczeniowy. */
  kredyty_okresowo: number;
  /** Przestrzeń konta w MB, wspólna dla plików, chmury i poczty. */
  przestrzen_mb: number;
  limity: Partial<LimityPlanu>;
  /** Ceny netto w groszach (rok = 11 miesięcy). */
  cena_miesiac_gr: number;
  cena_rok_gr: number;
  /** Ceny brutto w groszach — główne na stronach dla konsumenta. */
  cena_miesiac_brutto_gr: number;
  cena_rok_brutto_gr: number;
  /** Stawka VAT w procentach. */
  stawka_vat: number;
  do_kupienia: Record<Okres, boolean>;
}

/** Usługa planu, która otwiera asystenta Nexus (rozmowy i zlecenia). */
export const USLUGA_AGENT = "agent";

/** Czy plan obejmuje asystenta Nexus. */
export function maAsystenta(plan: PlanInfo): boolean {
  return plan.uslugi?.includes(USLUGA_AGENT) ?? false;
}

/** Plany cennika w kolejności wyświetlania z Home. */
export function planyWKolejnosci(cennik: CennikPubliczny | null): PlanInfo[] {
  return [...(cennik?.plany ?? [])].sort((a, b) => (a.kolejnosc ?? 0) - (b.kolejnosc ?? 0));
}

/** Cennik publiczny Nexus Home: plany i kwoty bez danych konta. */
export interface CennikPubliczny {
  waluta: string;
  sprzedaz_aktywna: boolean;
  plany: PlanInfo[];
  /** Kwoty przedłużenia dostępu w groszach — tylko te przyjmuje kasa. */
  doladowania_gr?: number[];
}

/** Stan planu według Nexus Home (`GET /api/payments/subscription`): plan i limity, które Nexus stosuje. */
export interface SubskrypcjaInfo {
  plan: string;
  nazwa_planu: string;
  status: string;
  limity: LimityPlanu;
}

/** Wykorzystanie dostępu (`GET /api/payments/credits`) — interfejs pokazuje pasek, nie liczby. */
export interface KredytyInfo {
  /** Udział zużycia od 0 do 1. */
  zuzycie: number;
  stan: "w_porzadku" | "konczy_sie" | "wyczerpany";
  wyczerpane: boolean;
  /** Konto bez żadnego przydziału: zadania ruszą dopiero po wyborze planu z asystentem. */
  bez_planu?: boolean;
}

export const platnosciApi = {
  kredyty: () => apiRequest<KredytyInfo>("GET", "/api/payments/credits"),
  subskrypcja: () => apiRequest<SubskrypcjaInfo>("GET", "/api/payments/subscription"),
  /** Publiczny cennik Nexus Home dla strony produktu (fasada Nexusa nad `GET /api/account/payments/pricing`). */
  cennikPubliczny: () => apiRequest<CennikPubliczny>("GET", "/api/payments/pricing"),
};

const WALUTA_DOMYSLNA = "pln";
const FORMATY = new Map<string, Intl.NumberFormat>();

/** Formater kwot dla waluty podanej przez serwer; nieznany kod wraca do złotych. */
function formater(waluta: string, pelne: boolean): Intl.NumberFormat {
  const kod = (waluta || WALUTA_DOMYSLNA).toUpperCase();
  const klucz = `${kod}:${pelne}`;
  const gotowy = FORMATY.get(klucz);
  if (gotowy) return gotowy;
  const opcje: Intl.NumberFormatOptions = { style: "currency", currency: kod };
  if (pelne) opcje.maximumFractionDigits = 0;
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat("pl-PL", opcje);
  } catch {
    format = new Intl.NumberFormat("pl-PL", { ...opcje, currency: WALUTA_DOMYSLNA.toUpperCase() });
  }
  FORMATY.set(klucz, format);
  return format;
}

/** Kwota w groszach jako cena w walucie serwera (pełne jednostki bez końcówki „,00”). */
export function kwota(groszy: number, waluta: string = WALUTA_DOMYSLNA): string {
  return formater(waluta, groszy % 100 === 0).format(groszy / 100);
}

export const OPISY_STATUSU: Record<string, string> = {
  brak: "Bez wykupionego planu",
  aktywna: "Aktywna",
  zalegla: "Zaległa płatność",
  anulowana: "Zakończona",
  niepelna: "Płatność niedokończona",
};

/** Cena netto planu za wybrany okres (w groszach); strony podają wyłącznie kwoty netto (decyzja właściciela 10.10.2026). */
export function cenaPlanu(plan: PlanInfo, okres: Okres): number {
  return okres === "rok" ? plan.cena_rok_gr : plan.cena_miesiac_gr;
}

/** Dopisek pod kwotą netto: „netto + 23% VAT”. */
export function opisNetto(plan: PlanInfo): string {
  return `netto + ${plan.stawka_vat}% VAT`;
}

/** Ile procent taniej wychodzi płatność roczna (0 = brak korzyści albo brak ceny). */
export function oszczednoscRoczna(plan: PlanInfo): number {
  if (plan.cena_miesiac_gr <= 0 || plan.cena_rok_gr <= 0) return 0;
  const pelny = plan.cena_miesiac_gr * 12;
  return Math.max(0, Math.round(((pelny - plan.cena_rok_gr) / pelny) * 100));
}

/** Czy limit w MB da się pokazać (brak pola dałby „NaN GB”). */
export function znanyLimitMb(mb: number | undefined): mb is number {
  return typeof mb === "number" && Number.isFinite(mb) && mb > 0;
}

/** Przestrzeń tak, jak mówi o niej człowiek: „100 MB”, „1 GB”, „10 GB”. */
export function opisPrzestrzeni(mb: number): string {
  if (mb < 1024) return `${mb} MB`;
  const gb = mb / 1024;
  return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
}

/** Zakres pracy planu jako obietnica, bez jednostek rozliczeniowych: asystent i krotność pracy agenta z Home. */
export function opisZakresuPracy(plan: PlanInfo): string {
  if (!maAsystenta(plan)) return "Bez asystenta Nexus";
  const krotnosc = plan.krotnosc_agenta;
  const zakres =
    krotnosc > 1 ? `${krotnosc} razy więcej pracy asystenta niż w podstawowym zakresie` : "Podstawowy zakres pracy asystenta";
  const zadania = plan.limity?.zadania_rownolegle;
  return typeof zadania === "number" && zadania > 0 ? `${zakres} · ${zadaniaNaraz(zadania)}` : zakres;
}

/** Publikacja stron w planie („do 5 stron naraz”); pusty tekst, gdy limitu nie ma (kontrola wyłączona). */
export function opisPublikacjiStron(strony: number | undefined): string {
  if (typeof strony !== "number" || strony < 0) return "";
  if (strony === 0) return "Strony WWW bez publikacji — szkic z podglądem";
  return `Publikacja do ${strony} ${strony === 1 ? "strony" : "stron"} naraz`;
}

/** „jedno zadanie naraz”, „4 zadania naraz”, „8 zadań naraz” — liczebnik w polskiej odmianie. */
export function zadaniaNaraz(liczba: number): string {
  if (liczba <= 1) return "jedno zadanie naraz";
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  const forma = jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? "zadania" : "zadań";
  return `${liczba} ${forma} naraz`;
}

/** Kwoty w jednym zdaniu, na przykład „20, 50, 100, 150 albo 200 zł”; pusta lista daje pusty napis. */
export function wyliczenieKwot(groszy: readonly number[], waluta: string = WALUTA_DOMYSLNA): string {
  if (groszy.length === 0) return "";
  const ostatnia = kwota(groszy[groszy.length - 1], waluta);
  if (groszy.length === 1) return ostatnia;
  const liczby = groszy.slice(0, -1).map((gr) => (gr / 100).toLocaleString("pl-PL"));
  return `${liczby.join(", ")} albo ${ostatnia}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
