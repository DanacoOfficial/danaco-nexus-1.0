// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/plain-notes.test.ts
// Responsibility:   Implements plain-notes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Note, NoteDraft, NoteFolder, NotesApi } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { MemoryBackend, replicaOf } from './collab/test-support/replicas.js';
import { NotesController } from './collab/notes-controller.js';
import { listNotes, removePlainNote, savePlainNote, savePlainNoteOffline } from './plain-notes.js';

const note = (extra: Partial<Note>): Note => ({
  id: 'n1',
  emailId: 'e1',
  folderId: 'f1',
  title: 'Tytuł',
  html: '<p>Treść</p>',
  text: 'Treść',
  tags: ['praca'],
  pinned: false,
  links: [],
  updatedAt: '2026-10-11T08:00:00Z',
  ...extra,
});

function fakeApi(notes: Note[] = []) {
  const saved: { draft: NoteDraft; replaces?: string }[] = [];
  const api = {
    snapshot: vi.fn(() => Promise.resolve({ state: 's', folders: [], notes })),
    folders: vi.fn(() =>
      Promise.resolve([
        { id: 'sub', name: 'Praca', parentId: 'root' },
        { id: 'root', name: 'Notes', parentId: null },
      ]),
    ),
    save: vi.fn((draft: NoteDraft, replaces?: string) => {
      saved.push({ draft, ...(replaces ? { replaces } : {}) });
      return Promise.resolve(note({ id: draft.id }));
    }),
    remove: vi.fn(() => Promise.resolve()),
  };
  return { api: api as unknown as NotesApi, saved, raw: api };
}

describe('plain notes', () => {
  it('lists pinned notes first, then the newest', async () => {
    const { api } = fakeApi([
      note({ id: 'a', updatedAt: '2026-10-01T00:00:00Z' }),
      note({ id: 'b', updatedAt: '2026-10-10T00:00:00Z' }),
      note({ id: 'c', updatedAt: '2026-09-01T00:00:00Z', pinned: true }),
    ]);
    expect((await listNotes(api)).map((entry) => entry.id)).toEqual(['c', 'b', 'a']);
  });

  it('puts a new note in the root folder with a fresh id and escaped paragraphs', async () => {
    const { api, saved } = fakeApi();
    await savePlainNote(api, 'Lista', 'a < b\nkoniec\n\n\ndrugi akapit', null);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.draft).toMatchObject({
      title: 'Lista',
      folderId: 'root',
      tags: [],
      pinned: false,
      html: '<p>a &#60; b<br>koniec</p><p>drugi akapit</p>',
    });
    expect(saved[0]?.draft.id).toBeTruthy();
    expect(saved[0]?.replaces).toBeUndefined();
  });

  it('keeps formatting, tags, pin and folder when the text did not change', async () => {
    const { api, saved } = fakeApi();
    const existing = note({ html: '<h1>Duży</h1><p>Treść</p>', pinned: true, folderId: 'sub' });
    await savePlainNote(api, 'Nowy tytuł', 'Treść', existing);
    expect(saved[0]).toEqual({
      draft: {
        id: 'n1',
        title: 'Nowy tytuł',
        text: 'Treść',
        html: '<h1>Duży</h1><p>Treść</p>',
        tags: ['praca'],
        pinned: true,
        links: [],
        folderId: 'sub',
      },
      replaces: 'e1',
    });
  });

  it('rewrites the markup when the text was edited', async () => {
    const { api, saved } = fakeApi();
    await savePlainNote(api, 'Tytuł', 'Zmieniona', note({}));
    expect(saved[0]?.draft.html).toBe('<p>Zmieniona</p>');
  });

  it('fails when the account has no folder of notes', async () => {
    const { api, raw } = fakeApi();
    raw.folders.mockResolvedValueOnce([]);
    await expect(savePlainNote(api, 'A', 'B', null)).rejects.toThrow('folder of notes');
  });

  it('deletes by the message of the note', async () => {
    const { api, raw } = fakeApi();
    await removePlainNote(api, note({}));
    expect(raw.remove).toHaveBeenCalledWith('e1');
  });
});

describe('plain notes in the offline copy', () => {
  const folder: NoteFolder = { id: 'root', name: 'Notes', parentId: null };

  /** A controller over a server that holds `initial`; the test decides when the connection is lost. */
  function controller(initial: Note[] = []) {
    const backend = new MemoryBackend<Note>(initial);
    const notes = new NotesController({
      api: {} as never,
      notes: replicaOf<Note>('Note', backend),
      folders: replicaOf<NoteFolder>('NoteFolder', new MemoryBackend<NoteFolder>([folder])),
      newId: () => 'n-new',
      now: () => new Date('2026-10-11T08:00:00Z'),
    });
    return { backend, notes };
  }

  it('creates a note in the root folder and keeps the paragraphs', async () => {
    const { backend, notes } = controller();
    backend.online = false;
    await notes.start();
    const created = await savePlainNoteOffline(notes, 'Lista', 'Chleb\n\nMleko', null);
    expect(created).toMatchObject({ id: 'n-new', title: 'Lista', html: '<p>Chleb</p><p>Mleko</p>' });
  });

  it('keeps the formatting made elsewhere when only the title changed', async () => {
    const existing = note({ html: '<p><b>Treść</b></p>' });
    // The copy has the note from an earlier visit; only then the connection is lost.
    const { backend, notes } = controller([existing]);
    await notes.start();
    backend.online = false;
    await notes.setOnline(false);
    const saved = await savePlainNoteOffline(notes, 'Nowy tytuł', 'Treść', existing);
    expect(saved?.title).toBe('Nowy tytuł');
    expect(saved?.html).toBe('<p><b>Treść</b></p>');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
