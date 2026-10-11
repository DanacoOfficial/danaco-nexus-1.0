import { escapeHtml, sortNotes } from '@nexus-mail/domain';
import type { Note, NotesApi } from '@nexus-mail/jmap-client';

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

function htmlFromText(text: string): string {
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
