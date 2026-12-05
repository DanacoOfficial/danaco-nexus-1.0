// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/notes-controller.ts
// Responsibility:   Implements notes-controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError, type Note, type NoteFolder, type NotesApi } from '@nexus-mail/jmap-client';
import { cleanTag, noteText } from '@nexus-mail/domain';
import type { CollectionReplica } from '@nexus-mail/sync';
import { Observable } from './observable.js';

export interface NotesState {
  notes: Note[];
  folders: NoteFolder[];
  loaded: boolean;
  online: boolean;
  pending: number;
  failed: boolean;
}

export interface NotesDependencies {
  api: Pick<NotesApi, 'createFolder' | 'renameFolder' | 'removeFolder' | 'findMessage'>;
  notes: CollectionReplica<Note>;
  folders: CollectionReplica<NoteFolder>;
  newId?: () => string;
  now?: () => Date;
}

export interface NoteEdit {
  title: string;
  html: string;
  tags: string[];
}

/** Notes: always read from the copy on this device, written there first and sent when the server is reachable. */
export class NotesController extends Observable<NotesState> {
  private readonly newId: () => string;
  private readonly now: () => Date;

  constructor(private readonly deps: NotesDependencies) {
    super({ notes: [], folders: [], loaded: false, online: true, pending: 0, failed: false });
    this.newId = deps.newId ?? (() => crypto.randomUUID());
    this.now = deps.now ?? (() => new Date());
  }

  private async reload(): Promise<void> {
    const [notes, folders, pending] = await Promise.all([
      this.deps.notes.list(),
      this.deps.folders.list(),
      this.deps.notes.pendingCount(),
    ]);
    this.set({ notes, folders, pending, loaded: true });
  }

  async start(): Promise<void> {
    await this.reload();
    await this.sync();
  }

  async sync(): Promise<void> {
    if (!this.snapshot().online) {
      await this.reload();
      return;
    }
    try {
      await this.deps.notes.flush();
      await this.deps.folders.sync();
      await this.deps.notes.sync();
      this.set({ failed: false });
    } catch (error) {
      if (error instanceof JmapNetworkError) this.set({ online: false });
      else this.set({ failed: true });
    }
    await this.reload();
  }

  async setOnline(online: boolean): Promise<void> {
    this.set({ online });
    if (online) await this.sync();
  }

  private async afterChange(): Promise<void> {
    await this.reload();
    if (this.snapshot().online) await this.sync();
  }

  rootFolder(): NoteFolder | undefined {
    return this.snapshot().folders.find((folder) => folder.parentId === null || folder.name === 'Notes');
  }

  async create(edit: NoteEdit, folderId: string | null, links: Note['links'] = []): Promise<Note | null> {
    const folder = folderId ?? this.rootFolder()?.id;
    if (!folder) return null;
    const note = await this.deps.notes.create(
      {
        emailId: '',
        folderId: folder,
        title: edit.title,
        html: edit.html,
        text: noteText(edit.html),
        tags: edit.tags.map(cleanTag).filter(Boolean),
        pinned: false,
        links,
        updatedAt: this.now().toISOString(),
      },
      this.newId(),
    );
    await this.afterChange();
    return note;
  }

  async save(note: Note, edit: NoteEdit): Promise<void> {
    await this.deps.notes.update(note.id, {
      title: edit.title,
      html: edit.html,
      text: noteText(edit.html),
      tags: edit.tags.map(cleanTag).filter(Boolean),
      updatedAt: this.now().toISOString(),
    });
    await this.afterChange();
  }

  async setLinks(note: Note, links: Note['links']): Promise<void> {
    await this.deps.notes.update(note.id, { links });
    await this.afterChange();
  }

  async setPinned(note: Note, pinned: boolean): Promise<void> {
    await this.deps.notes.update(note.id, { pinned });
    await this.afterChange();
  }

  async move(note: Note, folderId: string): Promise<void> {
    await this.deps.notes.update(note.id, { folderId });
    await this.afterChange();
  }

  async remove(note: Note): Promise<void> {
    await this.deps.notes.remove(note.id);
    await this.afterChange();
  }

  async createFolder(name: string, parentId?: string): Promise<void> {
    await this.deps.api.createFolder(name, parentId);
    await this.sync();
  }

  async renameFolder(id: string, name: string): Promise<void> {
    await this.deps.api.renameFolder(id, name);
    await this.sync();
  }

  async removeFolder(id: string): Promise<void> {
    await this.deps.api.removeFolder(id);
    await this.sync();
  }

  /** The id of the message a link points to, or null when it is not in the mailbox (any more). */
  findMessage(ref: string): Promise<string | null> {
    return this.deps.api.findMessage(ref);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
