// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/commands.ts
// Responsibility:   Implements commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Polecenia „/” rozmowy — lista z serwera (`GET /api/polecenia`, źródło: backend/nexus/agent/commands.py).
// Ta sama lista decyduje na serwerze, co trafia do agenta; menu pokazuje tylko polecenia,
// które klient może wpisać (zablokowanych serwer nie wysyła).

import { apiRequest } from "../api";

export interface Polecenie {
  nazwa: string;
  grupa: string;
  grupa_nazwa: string;
  opis: string;
  argumenty: string;
  tryby: string[];
  aliasy: string[];
}

export interface ListaPolecen {
  grupy: { id: string; nazwa: string }[];
  polecenia: Polecenie[];
}

let pamiec: Promise<ListaPolecen> | null = null;

/** Lista poleceń; pobierana raz na sesję strony (błąd — następna próba przy kolejnym „/”). */
export function wczytajPolecenia(): Promise<ListaPolecen> {
  if (!pamiec) {
    pamiec = apiRequest<ListaPolecen>("GET", "/api/polecenia").catch((blad: unknown) => {
      pamiec = null;
      throw blad;
    });
  }
  return pamiec;
}

/** Tylko do testów: zapomina pobraną listę. */
export function zapomnijPolecenia(): void {
  pamiec = null;
}

/** Fragment wpisanego polecenia (bez ukośnika) albo `null`, gdy pole nie zaczyna się od polecenia. */
export function wpisywanePolecenie(tekst: string): string | null {
  const dopasowanie = /^\/([\w:-]*)$/.exec(tekst);
  return dopasowanie ? dopasowanie[1].toLowerCase() : null;
}

/** Polecenia pasujące do wpisanego początku nazwy (także aliasu), w kolejności z serwera. */
export function pasujace(lista: Polecenie[], fragment: string): Polecenie[] {
  return lista.filter(
    (polecenie) => polecenie.nazwa.startsWith(fragment) || polecenie.aliasy.some((alias) => alias.startsWith(fragment)),
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
