// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/note-markdown-blocks.test.ts
// Responsibility:   Implements note-markdown-blocks.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Note } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import type { NotesController } from './collab/notes-controller.js';
import { noteHtmlFromMarks, saveFormattedNote } from './note-markdown.js';

describe('notes typed with marks', () => {
  it('joins consecutive lines of the same kind into one block', () => {
    expect(noteHtmlFromMarks('- a\n- b\n\n1. c\n2) d')).toBe(
      '<ul><li><p>a</p></li><li><p>b</p></li></ul><ol><li><p>c</p></li><li><p>d</p></li></ol>',
    );
    expect(noteHtmlFromMarks('> jeden\n> dwa')).toBe('<blockquote><p>jeden<br>dwa</p></blockquote>');
    expect(noteHtmlFromMarks('linia 1\nlinia 2')).toBe('<p>linia 1<br>linia 2</p>');
  });

  it('starts a new block when the kind changes', () => {
    expect(noteHtmlFromMarks('- a\n1. b\n> c\nzwykły')).toBe(
      '<ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol><blockquote><p>c</p></blockquote><p>zwykły</p>',
    );
    expect(noteHtmlFromMarks('# Tytuł\n## Podtytuł')).toBe('<h2>Tytuł</h2><h3>Podtytuł</h3>');
  });

  it('separates paragraphs by an empty line and keeps no empty block', () => {
    expect(noteHtmlFromMarks('a\n\nb\r\n\r\nc')).toBe('<p>a</p><p>b</p><p>c</p>');
    expect(noteHtmlFromMarks('')).toBe('');
  });

  it('escapes what is typed', () => {
    expect(noteHtmlFromMarks('<script>')).toBe('<p>&#60;script&#62;</p>');
  });
});

describe('saving a note typed with marks', () => {
  const existing = { id: 'n1', text: 'stary', html: '<p><strong>stary</strong></p>' } as unknown as Note;

  function controller(found: Note | null) {
    const save = vi.fn((_note: Note, _change: unknown) => Promise.resolve());
    const create = vi.fn((_input: unknown, _folder: string | null) => Promise.resolve({ id: 'n2' } as Note));
    const notes = { save, create, snapshot: () => ({ notes: found ? [found] : [] }) } as unknown as NotesController;
    return { notes, save, create };
  }

  it('keeps the formatting made elsewhere when only the title or the labels changed', async () => {
    const { notes, save } = controller(existing);
    await expect(saveFormattedNote(notes, { title: 'Nowy', text: 'stary', tags: ['a'] }, existing, null)).resolves.toBe(existing);
    expect(save).toHaveBeenCalledWith(existing, { title: 'Nowy', html: existing.html, tags: ['a'] });
  });

  it('rewrites the HTML when the text changed', async () => {
    const { notes, save } = controller(existing);
    await saveFormattedNote(notes, { title: 'T', text: '- punkt', tags: [] }, existing, null);
    expect(save).toHaveBeenCalledWith(existing, { title: 'T', html: '<ul><li><p>punkt</p></li></ul>', tags: [] });
  });

  it('gives nothing back when the saved note is gone from the copy', async () => {
    const { notes } = controller(null);
    await expect(saveFormattedNote(notes, { title: 'T', text: 'x', tags: [] }, existing, null)).resolves.toBeNull();
  });

  it('creates a note in the folder', async () => {
    const { notes, create } = controller(null);
    await expect(saveFormattedNote(notes, { title: 'T', text: 'x', tags: ['b'] }, null, 'f1')).resolves.toEqual({ id: 'n2' });
    expect(create).toHaveBeenCalledWith({ title: 'T', html: '<p>x</p>', tags: ['b'] }, 'f1');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
