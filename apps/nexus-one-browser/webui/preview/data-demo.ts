// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/preview/data-demo.ts
// Responsibility:   Implements data-demo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Collection, HistoryEntry, TopSite, Workspace } from '../src/browser-bridge.js';

export type Language = 'pl' | 'en';

export interface DemoData {
  history: HistoryEntry[];
  collections: Collection[];
  workspaces: Workspace[];
  sites: TopSite[];
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const COPY = {
  pl: {
    pages: [
      ['Raport z podróży po Tatrach', 'https://tatry.example.com/raport'],
      ['Porównanie planów taryfowych 2026', 'https://porownywarka.example.pl/plany'],
      ['Jak działa synchronizacja haseł', 'https://wiedza.example.org/synchronizacja'],
      ['Przepis na żurek wielkanocny', 'https://kuchnia.example.pl/zurek'],
      ['Rozkład jazdy: Kraków – Zakopane', 'https://kolej.example.pl/rozklad'],
      ['Specyfikacja WebAuthn, poziom 3', 'https://standardy.example.org/webauthn'],
      ['Prognoza pogody na weekend', 'https://pogoda.example.pl/krakow'],
    ],
    collections: [
      {
        name: 'Wyjazd w Tatry',
        note: 'Zabrać raki i mapę. Nocleg: schronisko przy Morskim Oku, rezerwacja do piątku.',
      },
      {
        name: 'Praca magisterska',
        note: 'Rozdział drugi: przegląd literatury. Dopisać trzy źródła o uwierzytelnianiu bez haseł.',
      },
      { name: 'Notatki', note: '' },
    ],
    noteTitles: [
      'Pomysły na prezent dla taty',
      'Lista zakupów na weekend',
      'Pytania do spotkania z dostawcą',
    ],
    noteTexts: [
      'Zegarek z grawerem albo bilety na koncert w filharmonii. Zapytać mamę o rozmiar.',
      'Chleb na zakwasie, jajka, szczypiorek, ser kozi, rukola, kawa w ziarnach.',
      'Termin dostawy, gwarancja, warunki zwrotu. Czy cena zawiera montaż?',
    ],
    workspaces: ['Podróż w Tatry', 'Praca magisterska'],
    sites: [
      ['Poczta Nexus', 'https://poczta.danaco-nexus.pl/'],
      ['Wikipedia', 'https://pl.wikipedia.org/'],
      ['Kolej', 'https://kolej.example.pl/'],
      ['Pogoda', 'https://pogoda.example.pl/'],
    ],
  },
  en: {
    pages: [
      ['Trip report from the Tatras', 'https://tatry.example.com/report'],
      ['Comparison of tariff plans 2026', 'https://compare.example.com/plans'],
      ['How password sync works', 'https://wiki.example.org/sync'],
      ['Sourdough rye bread recipe', 'https://kitchen.example.com/rye'],
      ['Timetable: Krakow to Zakopane', 'https://rail.example.com/timetable'],
      ['WebAuthn specification, level 3', 'https://standards.example.org/webauthn'],
      ['Weekend weather forecast', 'https://weather.example.com/krakow'],
    ],
    collections: [
      {
        name: 'Trip to the Tatras',
        note: 'Bring crampons and a map. Stay at the hut by Morskie Oko, book by Friday.',
      },
      {
        name: 'Master thesis',
        note: 'Chapter two: literature review. Add three sources on passwordless sign-in.',
      },
      { name: 'Notes', note: '' },
    ],
    noteTitles: [
      'Gift ideas for Dad',
      'Weekend shopping list',
      'Questions for the supplier meeting',
    ],
    noteTexts: [
      'An engraved watch or concert tickets. Ask Mum about the size.',
      'Sourdough bread, eggs, chives, goat cheese, rocket, coffee beans.',
      'Delivery date, warranty, return terms. Is installation included in the price?',
    ],
    workspaces: ['Trip to the Tatras', 'Master thesis'],
    sites: [
      ['Nexus Mail', 'https://poczta.danaco-nexus.pl/'],
      ['Wikipedia', 'https://en.wikipedia.org/'],
      ['Rail', 'https://rail.example.com/'],
      ['Weather', 'https://weather.example.com/'],
    ],
  },
} as const;

export function demoData(lang: Language, full: boolean): DemoData {
  if (!full) return { history: [], collections: [], workspaces: [], sites: [] };
  const copy = COPY[lang];
  const now = Date.now();
  const offsets = [12, 47, 95, 3 * 60, 26 * 60, 28 * 60, 50 * 60];
  const history = copy.pages.map(([title, url], index) => ({
    title,
    url,
    lastVisit: new Date(now - offsets[index]! * MINUTE).toISOString(),
  }));
  const created = new Date(now - 2 * DAY).toISOString();
  const collections: Collection[] = copy.collections.map((entry, index) => ({
    id: `c${index}`,
    name: entry.name,
    items: [
      ...(index === 2
        ? copy.noteTitles.map((title, noteIndex) => ({
            id: `n${noteIndex}`,
            kind: 'note' as const,
            title,
            url: '',
            text: copy.noteTexts[noteIndex]!,
            createdAt: new Date(now - (noteIndex + 1) * DAY).toISOString(),
          }))
        : [
            {
              id: `p${index}a`,
              kind: 'page' as const,
              title: copy.pages[index]![0],
              url: copy.pages[index]![1],
              text: '',
              createdAt: created,
            },
            {
              id: `p${index}b`,
              kind: 'page' as const,
              title: copy.pages[index + 3]![0],
              url: copy.pages[index + 3]![1],
              text: '',
              createdAt: created,
            },
            {
              id: `p${index}c`,
              kind: 'note' as const,
              title: entry.note.slice(0, 40),
              url: '',
              text: entry.note,
              createdAt: created,
            },
          ]),
    ],
  }));
  const workspaces: Workspace[] = copy.workspaces.map((name, index) => ({
    id: `w${index}`,
    name,
    updatedAt: created,
    tabs: copy.pages.slice(index, index + 4 + index).map(([title, url]) => ({
      title,
      url,
      pinned: false,
    })),
  }));
  const sites = copy.sites.map(([title, url]) => ({ title, url }));
  return { history, collections, workspaces, sites };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
