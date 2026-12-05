// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/notes/notes-page.tsx
// Responsibility:   Implements notes-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { filterNotes, noteExcerpt, tagCounts } from '@nexus-mail/domain';
import type { NoteFolder, NoteLink } from '@nexus-mail/jmap-client';
import { useState, useSyncExternalStore } from 'react';
import type { NotesController } from '@nexus-mail/client-core';
import type { Route } from '../../client/route';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';
import { EmptyState, ModuleError, ModuleSkeleton, OfflineNotice } from '../module-states';
import { type LinkTargets, NoteEditor } from './note-editor';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface NotesPageProps {
  t: Record<MessageKey, string>;
  locale: string;
  controller: NotesController;
  route: Route;
  navigate: (route: Route) => void;
  narrow: boolean;
  targets: LinkTargets;
  onOpenLink: (link: NoteLink) => void;
  onToast: (text: string) => void;
}

/** Notes: folders and tags on the left, the list with search, and the open note with its editor. */
export function NotesPage({
  t,
  locale,
  controller,
  route,
  navigate,
  narrow,
  targets,
  onOpenLink,
  onToast,
}: NotesPageProps) {
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [folderDialog, setFolderDialog] = useState<{ folder: NoteFolder | null; name: string } | null>(null);

  if (!state.loaded) return <ModuleSkeleton t={t} label={t.notes} />;

  const selected = state.notes.find((note) => note.id === route.item) ?? null;
  const shown = filterNotes(state.notes, { text: query, tag, folderId, pinnedOnly });
  const tags = tagCounts(state.notes);
  const root = controller.rootFolder();
  const open = (id: string | null) => {
    navigate({ ...route, module: 'notes', item: id });
  };
  const guarded = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch {
      onToast(t.saveFailed);
    }
  };
  const parents = new Map(state.folders.map((folder) => [folder.id, folder.parentId]));
  const depth = (folder: NoteFolder): number => {
    let level = 0;
    for (let parent = folder.parentId; parent && level < 20; parent = parents.get(parent) ?? null) level += 1;
    return level;
  };
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  const rail = (
    <nav
      aria-label={t.notes}
      className={`flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-b border-line p-3 md:w-56 md:border-r md:border-b-0 ${narrow && selected ? 'hidden' : ''}`}
    >
      <ul className="flex flex-col gap-0.5">
        <li>
          <button
            type="button"
            aria-pressed={folderId === null && !pinnedOnly && tag === null}
            className="w-full rounded-lg px-3 py-1.5 text-left hover:bg-hover aria-pressed:bg-selected"
            onClick={() => {
              setFolderId(null);
              setTag(null);
              setPinnedOnly(false);
            }}
          >
            {t.notesAll}
          </button>
        </li>
        <li>
          <button
            type="button"
            aria-pressed={pinnedOnly}
            className="w-full rounded-lg px-3 py-1.5 text-left hover:bg-hover aria-pressed:bg-selected"
            onClick={() => {
              setPinnedOnly(!pinnedOnly);
            }}
          >
            {t.notesPinned}
          </button>
        </li>
      </ul>
      <section className="flex flex-col gap-1">
        <h2 className="px-3 font-semibold">{t.noteFolders}</h2>
        <ul className="flex flex-col gap-0.5">
          {state.folders.map((folder) => (
            <li
              key={folder.id}
              className="flex items-center"
              style={{ paddingLeft: `${String(depth(folder) * 0.75)}rem` }}
            >
              <button
                type="button"
                aria-pressed={folderId === folder.id}
                className="min-w-0 flex-1 truncate rounded-lg px-3 py-1.5 text-left hover:bg-hover aria-pressed:bg-selected"
                onClick={() => {
                  setFolderId(folderId === folder.id ? null : folder.id);
                }}
              >
                {folder.id === root?.id ? t.notes : folder.name}
              </button>
              {folder.id !== root?.id ? (
                <button
                  type="button"
                  aria-label={`${t.rename}: ${folder.name}`}
                  disabled={!state.online}
                  className="rounded px-2 text-muted hover:bg-hover"
                  onClick={() => {
                    setFolderDialog({ folder, name: folder.name });
                  }}
                >
                  ⋯
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={!state.online}
          className="self-start rounded-lg px-3 py-1.5 text-accent hover:bg-hover disabled:text-muted"
          onClick={() => {
            setFolderDialog({ folder: null, name: '' });
          }}
        >
          {t.noteFolderNew}
        </button>
      </section>
      {tags.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h2 className="px-3 font-semibold">{t.noteTags}</h2>
          <ul className="flex flex-wrap gap-1 px-2">
            {tags.map((entry) => (
              <li key={entry.tag}>
                <button
                  type="button"
                  aria-pressed={tag === entry.tag}
                  className="rounded-full border border-line px-3 py-1 hover:bg-hover aria-pressed:border-accent aria-pressed:bg-selected"
                  onClick={() => {
                    setTag(tag === entry.tag ? null : entry.tag);
                  }}
                >
                  {entry.tag} <span className="text-muted">{entry.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </nav>
  );

  const list = (
    <section
      aria-label={t.notes}
      className={`flex min-h-0 flex-col md:w-80 md:border-r md:border-line ${narrow && selected ? 'hidden' : 'flex-1 md:flex-none'}`}
    >
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <input
          type="search"
          aria-label={t.search}
          placeholder={t.search}
          className={field}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button
          type="button"
          disabled={!root}
          className="rounded-xl bg-accent px-3 py-2 font-semibold text-on-accent"
          onClick={() => {
            void guarded(async () => {
              const created = await controller.create({ title: '', html: '', tags: [] }, folderId);
              if (created) open(created.id);
            });
          }}
        >
          {t.addNote}
        </button>
      </div>
      <OfflineNotice t={t} pending={state.pending} online={state.online} />
      {state.failed ? <ModuleError t={t} onRetry={() => void controller.sync()} /> : null}
      {shown.length === 0 ? (
        <EmptyState
          title={state.notes.length === 0 ? t.noNotes : t.noNotesFound}
          {...(state.notes.length === 0 ? { hint: t.noNotesHint } : {})}
        />
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                aria-current={selected?.id === note.id ? 'true' : undefined}
                className={`flex w-full flex-col gap-0.5 border-b border-line px-3 py-2 text-left hover:bg-hover ${selected?.id === note.id ? 'bg-selected' : ''}`}
                onClick={() => {
                  open(note.id);
                }}
              >
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{note.title || t.noSubject}</span>
                  {note.pinned ? <span className="text-xs text-accent">{t.pinned}</span> : null}
                </span>
                <span className="line-clamp-2 text-muted">{noteExcerpt(note)}</span>
                <span className="text-xs text-muted">
                  {dateFormat.format(new Date(note.updatedAt))}
                  {note.tags.length > 0 ? ` · ${note.tags.join(', ')}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {rail}
      {list}
      {selected ? (
        <NoteEditor
          t={t}
          note={selected}
          notes={state.notes}
          folders={state.folders}
          targets={targets}
          {...(narrow
            ? {
                onBack: () => {
                  open(null);
                },
              }
            : {})}
          onSave={(note, edit) => controller.save(note, edit)}
          onLinks={(note, links) => controller.setLinks(note, links)}
          onPin={(note) => controller.setPinned(note, !note.pinned)}
          onMove={(note, target) => controller.move(note, target)}
          onDelete={async (note) => {
            open(null);
            await controller.remove(note);
          }}
          onOpenLink={onOpenLink}
        />
      ) : narrow ? null : (
        <div className="hidden flex-1 md:grid">
          <EmptyState title={t.noteSelect} />
        </div>
      )}
      {folderDialog ? (
        <Dialog
          title={folderDialog.folder ? t.rename : t.noteFolderNew}
          closeLabel={t.close}
          onClose={() => {
            setFolderDialog(null);
          }}
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const { folder, name } = folderDialog;
              if (!name.trim()) return;
              void guarded(async () => {
                if (folder) await controller.renameFolder(folder.id, name.trim());
                else await controller.createFolder(name.trim(), folderId ?? undefined);
                setFolderDialog(null);
              });
            }}
          >
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.noteFolderName}</span>
              <input
                data-autofocus
                className={field}
                value={folderDialog.name}
                onChange={(event) => {
                  setFolderDialog({ ...folderDialog, name: event.target.value });
                }}
              />
            </label>
            <div className="flex justify-between gap-2">
              {folderDialog.folder ? (
                <button
                  type="button"
                  className="rounded-lg px-4 py-2 text-danger hover:bg-hover"
                  onClick={() => {
                    const target = folderDialog.folder;
                    if (target)
                      void guarded(async () => {
                        await controller.removeFolder(target.id);
                        setFolderDialog(null);
                      });
                  }}
                >
                  {t.delete}
                </button>
              ) : (
                <span />
              )}
              <span className="flex gap-2">
                <button
                  type="button"
                  className="rounded-lg px-4 py-2 hover:bg-hover"
                  onClick={() => {
                    setFolderDialog(null);
                  }}
                >
                  {t.cancel}
                </button>
                <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
                  {t.save}
                </button>
              </span>
            </div>
          </form>
        </Dialog>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
