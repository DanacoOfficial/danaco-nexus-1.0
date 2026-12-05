// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/notes.test.ts
// Responsibility:   Implements notes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Note } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  addLink,
  cleanTag,
  eventLink,
  filterNotes,
  messageLink,
  noteExcerpt,
  noteFromMessage,
  noteText,
  removeLink,
  sortNotes,
  tagCounts,
} from './notes.js';

function note(id: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    emailId: `e-${id}`,
    folderId: 'root',
    title: id,
    html: `<p>${id}</p>`,
    text: id,
    tags: [],
    pinned: false,
    links: [],
    updatedAt: '2026-10-01T10:00:00Z',
    ...extra,
  };
}

describe('note text', () => {
  it('turns markup into readable text', () => {
    expect(
      noteText('<h1>Plan</h1><p>a &amp; b&nbsp;c</p><ul><li>jeden</li><li>dwa</li></ul><script>x()</script>'),
    ).toBe('Plan\na & b c\njeden\ndwa');
    expect(noteText('<p>1 &lt; 2 &quot;ok&quot; &#39;x&#39;</p><br>koniec')).toBe(
      '1 < 2 "ok" \'x\'\n\nkoniec',
    );
  });

  it('shortens a preview on a word-free cut with an ellipsis', () => {
    expect(noteExcerpt(note('a', { text: 'abc   def' }))).toBe('abc def');
    expect(noteExcerpt(note('a', { text: 'x'.repeat(200) }), 10)).toBe(`${'x'.repeat(9)}…`);
    expect(noteExcerpt(note('a', { text: '', html: '<p>z html</p>' }))).toBe('z html');
  });
});

describe('listing notes', () => {
  const notes = [
    note('old', { updatedAt: '2026-09-01T00:00:00Z', tags: ['dom'] }),
    note('new', { updatedAt: '2026-10-05T00:00:00Z', tags: ['Praca', 'dom'], text: 'Spotkanie z klientem' }),
    note('pin', { updatedAt: '2026-08-01T00:00:00Z', pinned: true, folderId: 'work' }),
  ];

  it('puts pinned notes first and then the newest', () => {
    expect(sortNotes(notes).map((n) => n.id)).toEqual(['pin', 'new', 'old']);
  });

  it('filters by words, tag, folder and pin', () => {
    expect(filterNotes(notes, { text: 'klientem spotkanie' }).map((n) => n.id)).toEqual(['new']);
    expect(filterNotes(notes, { text: 'PRACA' }).map((n) => n.id)).toEqual(['new']);
    expect(filterNotes(notes, { tag: 'dom' }).map((n) => n.id)).toEqual(['new', 'old']);
    expect(filterNotes(notes, { folderId: 'work' }).map((n) => n.id)).toEqual(['pin']);
    expect(filterNotes(notes, { pinnedOnly: true }).map((n) => n.id)).toEqual(['pin']);
    expect(filterNotes(notes, {}).map((n) => n.id)).toEqual(['pin', 'new', 'old']);
    expect(
      filterNotes([note('h', { text: '', html: '<p>tylko w html</p>' })], { text: 'html' }),
    ).toHaveLength(1);
  });

  it('counts tags regardless of case', () => {
    expect(tagCounts([...notes, note('x', { tags: ['DOM'] })])).toEqual([
      { tag: 'dom', count: 3 },
      { tag: 'Praca', count: 1 },
    ]);
  });

  it('cleans a typed tag', () => {
    expect(cleanTag('  dom,  ogród\n')).toBe('dom ogród');
    expect(cleanTag('x'.repeat(100))).toHaveLength(40);
  });
});

describe('links to messages and events', () => {
  it('links by Message-ID and UID', () => {
    expect(messageLink({ messageId: ['<a@b>'], subject: 'Oferta' })).toEqual({
      type: 'message',
      ref: '<a@b>',
      title: 'Oferta',
    });
    expect(messageLink({ messageId: null, subject: 'x' })).toBeNull();
    expect(messageLink({ messageId: ['<a@b>'], subject: null })?.title).toBe('');
    expect(eventLink({ uid: 'u1', title: 'Spotkanie' })).toEqual({
      type: 'event',
      ref: 'u1',
      title: 'Spotkanie',
    });
    expect(eventLink({ title: 'Bez UID' })).toBeNull();
  });

  it('adds a link once and removes it', () => {
    const link = { type: 'event' as const, ref: 'u1', title: 'A' };
    const once = addLink([], link);
    expect(addLink(once, { ...link, title: 'Inny tytuł' })).toEqual(once);
    expect(addLink(once, { type: 'message', ref: 'u1', title: 'B' })).toHaveLength(2);
    expect(removeLink(once, link)).toEqual([]);
  });

  it('turns a message into a quoted note with a link back', () => {
    const made = noteFromMessage(
      { subject: 'Oferta', messageId: ['<a@b>'], from: [{ name: 'Anna <A>', email: 'a@x.pl' }] },
      'Pierwszy akapit\nz łamaniem\n\nDrugi <b>',
    );
    expect(made.title).toBe('Oferta');
    expect(made.links).toEqual([{ type: 'message', ref: '<a@b>', title: 'Oferta' }]);
    expect(made.html).toBe(
      '<p><strong>Anna &#60;A&#62;</strong></p><blockquote><p>Pierwszy akapit<br>z łamaniem</p><p>Drugi &#60;b&#62;</p></blockquote>',
    );
    const bare = noteFromMessage({ subject: null, messageId: null, from: null }, 'x');
    expect(bare).toEqual({ title: '', html: '<blockquote><p>x</p></blockquote>', links: [] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
