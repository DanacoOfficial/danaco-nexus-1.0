// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/folder-list/folder-list.tsx
// Responsibility:   Implements folder-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type CSSProperties, useState } from 'react';
import { Button, CountBadge, Dialog, Input, Select } from '@nexus-mail/design-system/web';
import { type FolderEntry, folderLabelKey } from '@nexus-mail/client-core';
import type { Category } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import './folder-list.css';

/** Data type of a drag of messages; the folder list and the categories accept it. */
export const MESSAGE_DRAG_TYPE = 'application/x-nexus-emails';

/** The ids of the messages a drag carries; empty for any other drag. */
export function draggedIds(event: React.DragEvent): string[] {
  try {
    const ids: unknown = JSON.parse(event.dataTransfer.getData(MESSAGE_DRAG_TYPE) || '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export interface FolderListProps {
  entries: readonly FolderEntry[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCompose: () => void;
  /** Messages dropped on a folder are moved there. */
  onDropMessages: (ids: readonly string[], folderId: string) => void;
  categories: readonly Category[];
  /** Unread messages that carry a category, by category id. */
  categoryCounts: Readonly<Record<string, number>>;
  /** A category was chosen: the list shows the messages that carry it. */
  onCategory: (name: string) => void;
  /** Messages dropped on a category get it. */
  onDropCategory: (categoryId: string, ids: readonly string[]) => void;
  onCreate: (name: string, parentId: string | null) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onMove: (id: string, parentId: string | null) => Promise<void>;
  onSubscribe: (id: string, subscribed: boolean) => Promise<void>;
  /** `withMessages` deletes the messages of the folder too; without it the server refuses a folder that is not empty. */
  onDelete: (id: string, withMessages: boolean) => Promise<void>;
}

type Editing =
  | { kind: 'create'; parentId: string | null }
  | { kind: 'rename'; entry: FolderEntry }
  | { kind: 'move'; entry: FolderEntry }
  | { kind: 'delete'; entry: FolderEntry };

/** Ids of a folder and everything below it: a folder cannot be moved into itself or its own subfolders. */
function branchIds(entries: readonly FolderEntry[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  for (const entry of entries) {
    if (entry.parentId !== null && ids.has(entry.parentId)) ids.add(entry.id);
  }
  return ids;
}

export function FolderList({
  entries,
  activeId,
  onSelect,
  onCompose,
  onDropMessages,
  categories,
  categoryCounts,
  onCategory,
  onDropCategory,
  onCreate,
  onRename,
  onMove,
  onSubscribe,
  onDelete,
}: FolderListProps) {
  const { translator } = useApp();
  const t = translator.t;
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [withMessages, setWithMessages] = useState(false);
  const [busy, setBusy] = useState(false);

  const label = (entry: FolderEntry) => {
    const key = folderLabelKey(entry.role);
    return key ? t(key) : entry.name;
  };

  const close = () => {
    setEditing(null);
    setName('');
    setParent('');
    setWithMessages(false);
  };

  const open = (next: Editing) => {
    setName(next.kind === 'rename' ? next.entry.name : '');
    setParent(next.kind === 'move' ? (next.entry.parentId ?? '') : '');
    setWithMessages(false);
    setEditing(next);
  };

  const submit = async () => {
    if (!editing) return;
    if ((editing.kind === 'create' || editing.kind === 'rename') && name.trim() === '') return;
    setBusy(true);
    try {
      if (editing.kind === 'create') await onCreate(name.trim(), editing.parentId);
      else if (editing.kind === 'rename') await onRename(editing.entry.id, name.trim());
      else if (editing.kind === 'move') await onMove(editing.entry.id, parent === '' ? null : parent);
      else await onDelete(editing.entry.id, withMessages);
      close();
    } finally {
      setBusy(false);
    }
  };

  const moveOptions =
    editing?.kind === 'move'
      ? [
          { value: '', label: t('folders.moveTop') },
          ...entries
            .filter((entry) => !branchIds(entries, editing.entry.id).has(entry.id))
            .map((entry) => ({ value: entry.id, label: `${'  '.repeat(entry.depth)}${label(entry)}` })),
        ]
      : [];

  const dialogTitle =
    editing?.kind === 'rename'
      ? t('folders.rename')
      : editing?.kind === 'move'
        ? t('folders.move')
        : editing?.kind === 'delete'
          ? t('folders.deleteTitle', { name: editing.entry.name })
          : t(editing?.kind === 'create' && editing.parentId !== null ? 'folders.newChild' : 'folders.new');

  return (
    <nav className="folder-list" aria-label={t('folders.title')}>
      <div className="folder-list-compose">
        <Button variant="primary" onClick={onCompose}>
          {t('actions.compose')}
        </Button>
      </div>
      <ul className="folder-list-items">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="folder-list-item"
            style={{ '--folder-depth': entry.depth } as CSSProperties}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes(MESSAGE_DRAG_TYPE)) event.preventDefault();
            }}
            onDrop={(event) => {
              const ids = draggedIds(event);
              if (ids.length === 0) return;
              event.preventDefault();
              onDropMessages(ids, entry.id);
            }}
          >
            <button
              type="button"
              className="folder-list-button"
              aria-current={entry.id === activeId ? 'page' : undefined}
              onClick={() => {
                onSelect(entry.id);
              }}
            >
              <span className="folder-list-name">{label(entry)}</span>
              {entry.unread > 0 ? <CountBadge count={entry.unread} label={t('mail.unread')} /> : null}
            </button>
            {entry.system ? null : (
              <span className="folder-list-tools">
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.newChild')}: ${entry.name}`}
                  onClick={() => {
                    open({ kind: 'create', parentId: entry.id });
                  }}
                >
                  {t('folders.newChild')}
                </button>
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.rename')}: ${entry.name}`}
                  onClick={() => {
                    open({ kind: 'rename', entry });
                  }}
                >
                  {t('folders.rename')}
                </button>
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.move')}: ${entry.name}`}
                  onClick={() => {
                    open({ kind: 'move', entry });
                  }}
                >
                  {t('folders.move')}
                </button>
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-pressed={entry.subscribed}
                  aria-label={`${entry.subscribed ? t('folders.unsubscribe') : t('folders.subscribe')}: ${entry.name}`}
                  onClick={() => {
                    void onSubscribe(entry.id, !entry.subscribed);
                  }}
                >
                  {entry.subscribed ? t('folders.unsubscribe') : t('folders.subscribe')}
                </button>
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.delete')}: ${entry.name}`}
                  onClick={() => {
                    open({ kind: 'delete', entry });
                  }}
                >
                  {t('actions.delete')}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {categories.length > 0 ? (
        <nav aria-label={t('categories.title')}>
          <h2>{t('categories.title')}</h2>
          <ul className="folder-list-items">
            {categories.map((category) => (
              <li
                key={category.id}
                className="folder-list-item"
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes(MESSAGE_DRAG_TYPE)) event.preventDefault();
                }}
                onDrop={(event) => {
                  const ids = draggedIds(event);
                  if (ids.length === 0) return;
                  event.preventDefault();
                  onDropCategory(category.id, ids);
                }}
              >
                <button
                  type="button"
                  className="folder-list-button"
                  onClick={() => {
                    onCategory(category.name);
                  }}
                >
                  <span className="folder-list-name">{category.name}</span>
                  {(categoryCounts[category.id] ?? 0) > 0 ? (
                    <CountBadge count={categoryCounts[category.id] ?? 0} label={t('mail.unread')} />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="folder-list-footer">
        <Button
          variant="ghost"
          onClick={() => {
            open({ kind: 'create', parentId: null });
          }}
        >
          {t('folders.new')}
        </Button>
      </div>
      <Dialog
        open={editing !== null}
        onClose={close}
        title={dialogTitle}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button onClick={close}>{t('actions.cancel')}</Button>
            <Button
              variant={editing?.kind === 'delete' ? 'danger' : 'primary'}
              loading={busy}
              onClick={() => void submit()}
            >
              {editing?.kind === 'delete' ? t('folders.deleteConfirm') : t('actions.save')}
            </Button>
          </>
        }
      >
        {editing?.kind === 'create' || editing?.kind === 'rename' ? (
          <Input
            label={t('folders.name')}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        ) : null}
        {editing?.kind === 'move' ? (
          <Select
            label={t('folders.move')}
            value={parent}
            options={moveOptions}
            onChange={(event) => {
              setParent(event.target.value);
            }}
          />
        ) : null}
        {editing?.kind === 'delete' ? (
          <label>
            <input
              type="checkbox"
              checked={withMessages}
              onChange={(event) => {
                setWithMessages(event.target.checked);
              }}
            />{' '}
            {t('folders.deleteWithMessages')}
          </label>
        ) : null}
      </Dialog>
    </nav>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
