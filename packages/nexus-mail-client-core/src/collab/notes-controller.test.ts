// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/notes-controller.test.ts
// Responsibility:   Implements notes-controller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Note, NoteFolder } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { NotesController } from './notes-controller.js';
import { MemoryBackend, replicaOf } from './test-support/replicas.js';

const root: NoteFolder = { id: 'f1', name: 'Notes', parentId: null };
const note: Note = {
  id: 'n1',
  emailId: 'm1',
  folderId: 'f1',
  title: 'Zakupy',
  html: '<p>mleko</p>',
  text: 'mleko',
  tags: ['dom'],
  pinned: false,
  links: [],
  updatedAt: '2026-10-01T10:00:00Z',
};

function setup() {
  const notes = new MemoryBackend<Note>([note]);
  const folders = new MemoryBackend<NoteFolder>([root]);
  const api = {
    createFolder: vi.fn(() => Promise.resolve('f2')),
    renameFolder: vi.fn(() => Promise.resolve()),
    removeFolder: vi.fn(() => Promise.resolve()),
    findMessage: vi.fn(() => Promise.resolve<string | null>('m7')),
  };
  const controller = new NotesController({
    api,
    notes: replicaOf('Note', notes),
    folders: replicaOf('NoteFolder', folders),
    newId: () => 'new-id',
    now: () => new Date('2026-10-11T08:00:00Z'),
  });
  return { controller, notes, api };
}

describe('notes', () => {
  it('shows the notes and folders held on this device and syncs', async () => {
    const { controller } = setup();
    await controller.start();
    expect(controller.snapshot()).toMatchObject({ loaded: true, online: true, failed: false, pending: 0 });
    expect(controller.snapshot().notes.map((entry) => entry.id)).toEqual(['n1']);
    expect(controller.rootFolder()?.id).toBe('f1');
  });

  it('creates a note with a stable id, plain text and clean tags', async () => {
    const { controller, notes } = setup();
    await controller.start();
    const created = await controller.create(
      { title: 'Pomysł', html: '<p>jeden</p><p>dwa</p>', tags: [' praca, ', 'dom'] },
      null,
      [{ type: 'message', ref: '<a@b>', title: 'Oferta' }],
    );
    expect(created?.id).toBe('new-id');
    const stored = notes.objects.get('new-id');
    expect(stored).toMatchObject({
      title: 'Pomysł',
      text: 'jeden\ndwa',
      tags: ['praca', 'dom'],
      folderId: 'f1',
      pinned: false,
    });
    expect(stored?.links).toHaveLength(1);
  });

  it('does not create a note while no folder is known', async () => {
    const { controller } = setup();
    expect(await controller.create({ title: 'x', html: '', tags: [] }, null)).toBeNull();
  });

  it('saves edits, links, pin and folder, and removes', async () => {
    const { controller, notes } = setup();
    await controller.start();
    await controller.save(note, { title: 'Nowy', html: '<p>chleb</p>', tags: ['dom', 'sklep'] });
    expect(notes.objects.get('n1')).toMatchObject({
      title: 'Nowy',
      text: 'chleb',
      tags: ['dom', 'sklep'],
      updatedAt: '2026-10-11T08:00:00.000Z',
    });
    await controller.setLinks(note, [{ type: 'event', ref: 'u1', title: 'Spotkanie' }]);
    expect(notes.objects.get('n1')?.links).toHaveLength(1);
    await controller.setPinned(note, true);
    expect(notes.objects.get('n1')?.pinned).toBe(true);
    await controller.move(note, 'f9');
    expect(notes.objects.get('n1')?.folderId).toBe('f9');
    await controller.remove(note);
    expect(notes.objects.has('n1')).toBe(false);
  });

  it('works offline and sends the changes later', async () => {
    const { controller, notes } = setup();
    await controller.start();
    notes.online = false;
    await controller.setOnline(false);
    await controller.setPinned(note, true);
    expect(controller.snapshot().pending).toBe(1);
    expect(controller.snapshot().notes[0]?.pinned).toBe(true);
    notes.online = true;
    await controller.setOnline(true);
    expect(controller.snapshot().pending).toBe(0);
    expect(notes.objects.get('n1')?.pinned).toBe(true);
  });

  it('notes a lost connection or a failure while syncing', async () => {
    const { controller, notes } = setup();
    await controller.start();
    notes.online = false;
    await controller.sync();
    expect(controller.snapshot().online).toBe(false);
    await controller.sync();
    notes.online = true;
    notes.failure = new Error('serwer');
    await controller.setOnline(true);
    expect(controller.snapshot().failed).toBe(true);
  });

  it('manages folders on the server and finds linked messages', async () => {
    const { controller, api } = setup();
    await controller.start();
    await controller.createFolder('Dom', 'f1');
    await controller.renameFolder('f2', 'Praca');
    await controller.removeFolder('f2');
    expect(api.createFolder).toHaveBeenCalledWith('Dom', 'f1');
    expect(api.renameFolder).toHaveBeenCalledWith('f2', 'Praca');
    expect(api.removeFolder).toHaveBeenCalledWith('f2');
    expect(await controller.findMessage('<a@b>')).toBe('m7');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
