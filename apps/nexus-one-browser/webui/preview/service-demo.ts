// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/preview/service-demo.ts
// Responsibility:   Implements service-demo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Language } from './data-demo.js';

export type PlanMode = 'pro' | 'none' | 'down';

const MINUTE = 60_000;

const FILES = {
  pl: [
    'Oferta dla klienta.pdf',
    'Budżet 2026.xlsx',
    'Notatki ze spotkania.docx',
    'Zdjęcie z gór.jpg',
  ],
  en: ['Client offer.pdf', 'Budget 2026.xlsx', 'Meeting notes.docx', 'Mountain photo.jpg'],
} as const;

const EVENTS = {
  pl: [
    ['Przegląd tygodnia', 'Sala 2'],
    ['Obiad z zespołem', null],
  ],
  en: [
    ['Weekly review', 'Room 2'],
    ['Lunch with the team', null],
  ],
} as const;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** Answers of the Nexus services the pages call; anything else is a 404. */
export function previewFetch(lang: Language, plan: PlanMode): typeof fetch {
  return async (input) => {
    const url = new URL(new Request(input).url);
    switch (url.pathname) {
      case '/api/nexus-one/uprawnienia':
        if (plan === 'down') return json({ detail: 'down' }, 503);
        return json({
          plan: plan === 'pro' ? 'pro' : null,
          aktywny: plan === 'pro',
          asystent: plan === 'pro',
          chmura: plan === 'pro',
          kredyty: plan === 'pro' ? 420 : null,
          zakup_url: 'https://nexus.preview/portal/cennik?z=nexus-one',
        });
      case '/api/nexus-one/kalendarz/nastepne': {
        const start = Date.now() + 40 * MINUTE;
        return json({
          wydarzenia: EVENTS[lang].map(([tytul, miejsce], index) => ({
            tytul,
            poczatek: new Date(start + index * 150 * MINUTE).toISOString(),
            koniec: new Date(start + (index * 150 + 60) * MINUTE).toISOString(),
            miejsce,
          })),
          pozostale_dzis: 1,
        });
      }
      case '/api/cloud/lista':
        return json({
          path: '/',
          entries: FILES[lang].map((name, index) => ({
            path: `/${name}`,
            name,
            type: 'file',
            size: 48_000 * (index + 1),
            modified: new Date(Date.now() - (index + 1) * 90 * MINUTE).toISOString(),
            mime: null,
            shared_link: index === 0,
          })),
        });
      case '/api/cloud/miejsce':
        return json({ used: 3_400_000_000, available: 10_000_000_000 });
      case '/api/conversations':
        return json([
          {
            id: 'c1',
            title: lang === 'pl' ? 'Plan wyjazdu w Tatry' : 'Plan for the Tatras trip',
            updated_at: new Date(Date.now() - 3 * 60 * MINUTE).toISOString(),
            zrodlo: 'nexus-one',
          },
          {
            id: 'c2',
            title: lang === 'pl' ? 'Umowa najmu: pytania' : 'Lease agreement: questions',
            updated_at: new Date(Date.now() - 30 * 60 * MINUTE).toISOString(),
            zrodlo: '',
          },
        ]);
      default:
        return json({ detail: 'Not found' }, 404);
    }
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
