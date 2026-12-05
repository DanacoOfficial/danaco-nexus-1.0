// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/plain-notes.ts
// Responsibility:   Implements plain-notes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { escapeHtml, sortNotes } from '@nexus-mail/domain';
import type { Note, NotesApi } from '@nexus-mail/jmap-client';
import type { NotesController } from './collab/notes-controller.js';

/**
 * Notes for the native apps' plain editor (title and text). A note keeps its tags, pin, links and folder;
 * its HTML is rewritten only when the text was edited, so formatting made in the webmail survives a save
 * that changed nothing in the text.
 */

function newNoteId(): string {
  const random = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  return random
    ? random.call(globalThis.crypto)
    : `n${String(Date.now())}-${Math.random().toString(36).slice(2, 12)}`;
}

export function htmlFromText(text: string): string {
  return text
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim() !== '')
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Every note, newest and pinned first. */
export async function listNotes(api: NotesApi): Promise<Note[]> {
  return sortNotes((await api.snapshot()).notes);
}

/** Saves the note being edited, or a new one in the root folder of notes when `existing` is null. */
export async function savePlainNote(
  api: NotesApi,
  title: string,
  text: string,
  existing: Note | null,
): Promise<Note> {
  if (existing) {
    return api.save(
      {
        id: existing.id,
        title,
        text,
        html: text === existing.text ? existing.html : htmlFromText(text),
        tags: existing.tags,
        pinned: existing.pinned,
        links: existing.links,
        folderId: existing.folderId,
      },
      existing.emailId,
    );
  }
  const folders = await api.folders();
  const root = folders.find((folder) => folder.parentId === null) ?? folders[0];
  if (!root) throw new Error('the folder of notes is missing');
  return api.save({
    id: newNoteId(),
    title,
    text,
    html: htmlFromText(text),
    tags: [],
    pinned: false,
    links: [],
    folderId: root.id,
  });
}

/** Deletes the note being edited. */
export function removePlainNote(api: NotesApi, note: Note): Promise<void> {
  return api.remove(note.emailId);
}

/**
 * Saves the note being edited in the copy on this device (it reaches the server when it can be reached), or creates
 * one in the root folder when `existing` is null. Formatting made elsewhere survives a save that left the text as it was.
 */
export async function savePlainNoteOffline(
  notes: NotesController,
  title: string,
  text: string,
  existing: Note | null,
): Promise<Note | null> {
  if (existing) {
    await notes.save(existing, {
      title,
      html: text === existing.text ? existing.html : htmlFromText(text),
      tags: existing.tags,
    });
    return notes.snapshot().notes.find((note) => note.id === existing.id) ?? null;
  }
  return notes.create({ title, html: htmlFromText(text), tags: [] }, null);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
