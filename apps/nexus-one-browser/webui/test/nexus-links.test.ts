// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/nexus-links.test.ts
// Responsibility:   Implements nexus-links.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  addressToOpen,
  calendarEventUrl,
  conversationUrl,
  PAGES_FOLDER,
  pageAsMarkdown,
} from '../src/nexus-links.js';

describe('links between Nexus One and Nexus', () => {
  it('points at a conversation in the Nexus app', () => {
    expect(conversationUrl('https://nexus.test', 'a1b2-c3')).toBe('https://nexus.test/c/a1b2-c3');
    expect(conversationUrl('https://nexus.test', 'a/b')).toBe('https://nexus.test/c/a%2Fb');
  });

  it('opens the calendar with a new event about the page', () => {
    const url = new URL(
      calendarEventUrl('https://nexus.test', 'Koncert: Chopin', 'https://k.example/b?id=1'),
    );
    expect(url.pathname).toBe('/m/kalendarz');
    expect(url.searchParams.get('nowe')).toBe('1');
    expect(url.searchParams.get('tytul')).toBe('Koncert: Chopin');
    expect(url.searchParams.get('opis')).toBe('https://k.example/b?id=1');
    const long = new URL(
      calendarEventUrl('https://nexus.test', 'x'.repeat(500), 'https://k.example/'),
    );
    expect(long.searchParams.get('tytul')).toHaveLength(200);
  });

  it('saves a page as Markdown named after its title', async () => {
    expect(PAGES_FOLDER).toBe('/Nexus One/Strony');
    const file = pageAsMarkdown({
      title: ' Raport / 2026 ',
      url: 'https://example.com/r',
      text: '  Treść strony.  ',
    });
    expect(file.name).toBe('Raport   2026.md');
    expect(file.type).toBe('text/markdown');
    expect(await file.text()).toBe('# Raport / 2026\n\nhttps://example.com/r\n\nTreść strony.\n');
    const untitled = pageAsMarkdown({ title: '', url: 'https://example.com/x', text: '' });
    expect(untitled.name).toBe('https:  example.com x.md');
  });

  it('takes only web addresses from ?open=', () => {
    expect(addressToOpen('?open=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1')).toBe(
      'https://example.com/a?b=1',
    );
    expect(addressToOpen('?open=http%3A%2F%2Flocalhost%3A8080%2F')).toBe('http://localhost:8080/');
    expect(addressToOpen('?open=chrome%3A%2F%2Fsettings')).toBeUndefined();
    expect(addressToOpen('?open=javascript%3Aalert(1)')).toBeUndefined();
    expect(addressToOpen('?open=nie%20adres')).toBeUndefined();
    expect(addressToOpen('?ask=cos')).toBeUndefined();
    expect(addressToOpen('')).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
