// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/sidebar.tsx
// Responsibility:   Implements sidebar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Category, Mailbox } from '@nexus-mail/jmap-client';
import { useState } from 'react';
import { mailboxTree, SNOOZED_FOLDER } from '../client/mail-state';
import { MODULES, type ModuleId } from '../client/route';
import type { MessageKey } from '../i18n/messages';
import { categoryColor } from './category-chip';

const MODULE_LABELS: Record<ModuleId, MessageKey> = {
  mail: 'moduleMail',
  calendar: 'calendar',
  tasks: 'tasks',
  contacts: 'contacts',
  notes: 'notes',
  settings: 'settings',
};

export interface SidebarProps {
  t: Record<MessageKey, string>;
  module: ModuleId;
  onModule: (module: ModuleId) => void;
  /** Modules the server does not offer (no calendar or contacts capability) are left out. */
  available: readonly ModuleId[];
  mailboxes: readonly Mailbox[];
  current: string | null;
  categories: readonly Category[];
  activeQuery: string;
  onOpen: (id: string) => void;
  onCompose: () => void;
  onDrop: (ids: string[], target: string) => void;
  onCategory: (name: string) => void;
  onManageFolders: () => void;
  onNewFolder: () => void;
  /** Messages dropped on Tasks or Calendar become a task or an event. */
  onDropToModule: (module: 'tasks' | 'calendar', ids: string[]) => void;
  /** Messages dropped on a category get it. */
  onDropCategory: (categoryId: string, ids: string[]) => void;
}

const DRAG_TYPE = 'application/x-nexus-emails';

function droppedIds(event: React.DragEvent): string[] {
  const ids: unknown = JSON.parse(event.dataTransfer.getData(DRAG_TYPE) || '[]');
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

function acceptDrop(event: React.DragEvent): void {
  if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault();
}

export function folderLabel(mailbox: Mailbox, t: Record<MessageKey, string>): string {
  return mailbox.name === SNOOZED_FOLDER && !mailbox.parentId ? t.snoozedFolder : mailbox.name;
}

/** Left column: write button, modules, then (in mail) the folder tree and categories. */
export function Sidebar(props: SidebarProps) {
  const { t, module, mailboxes } = props;
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const tree = mailboxTree(mailboxes);
  const hidden = new Set<string>();
  const visible = tree.filter(({ mailbox }) => {
    if (mailbox.parentId && (hidden.has(mailbox.parentId) || collapsed.has(mailbox.parentId))) {
      hidden.add(mailbox.id);
      return false;
    }
    return true;
  });

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3" aria-label={t.sidebar}>
      <button
        type="button"
        onClick={props.onCompose}
        className="rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent"
      >
        {t.compose}
      </button>
      <nav aria-label={t.modules}>
        <ul className="flex flex-col gap-0.5">
          {MODULES.filter((id) => props.available.includes(id)).map((id) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === module ? 'page' : undefined}
                className={`w-full rounded-lg px-3 py-2 text-left hover:bg-hover ${id === module ? 'bg-selected font-semibold' : ''}`}
                onClick={() => {
                  props.onModule(id);
                }}
                {...(id === 'tasks' || id === 'calendar'
                  ? {
                      onDragOver: acceptDrop,
                      onDrop: (event: React.DragEvent) => {
                        event.preventDefault();
                        props.onDropToModule(id, droppedIds(event));
                      },
                    }
                  : {})}
              >
                {t[MODULE_LABELS[id]]}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {module === 'mail' ? (
        <>
          <nav aria-label={t.folders} className="flex flex-col gap-1 border-t border-line pt-3">
            <ul className="flex flex-col gap-0.5">
              {visible.map(({ mailbox, depth, hasChildren }) => {
                const open = !collapsed.has(mailbox.id);
                const count = mailbox.role === 'drafts' ? mailbox.totalEmails : mailbox.unreadEmails;
                return (
                  <li
                    key={mailbox.id}
                    className="flex items-center"
                    style={{ paddingLeft: `${String(depth)}rem` }}
                  >
                    {hasChildren ? (
                      <button
                        type="button"
                        aria-label={`${open ? t.collapse : t.expand} ${mailbox.name}`}
                        aria-expanded={open}
                        className="grid size-6 place-items-center rounded hover:bg-hover"
                        onClick={() => {
                          setCollapsed((current) => {
                            const next = new Set(current);
                            if (open) next.add(mailbox.id);
                            else next.delete(mailbox.id);
                            return next;
                          });
                        }}
                      >
                        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                      </button>
                    ) : (
                      <span className="size-6" aria-hidden="true" />
                    )}
                    <button
                      type="button"
                      aria-current={mailbox.id === props.current && !props.activeQuery ? 'page' : undefined}
                      className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-hover ${mailbox.id === props.current && !props.activeQuery ? 'bg-selected font-semibold' : ''}`}
                      onClick={() => {
                        props.onOpen(mailbox.id);
                      }}
                      onDragOver={acceptDrop}
                      onDrop={(event) => {
                        event.preventDefault();
                        props.onDrop(droppedIds(event), mailbox.id);
                      }}
                    >
                      <span className="truncate">{folderLabel(mailbox, t)}</span>
                      {count > 0 ? (
                        <span className="text-muted">
                          <span className="nm-sr-only">
                            {mailbox.role === 'drafts' ? t.drafts : t.unread}:{' '}
                          </span>
                          {count}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex gap-1 pt-1">
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
                onClick={props.onNewFolder}
              >
                {t.newFolder}
              </button>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
                onClick={props.onManageFolders}
              >
                {t.manageFolders}
              </button>
            </div>
          </nav>
          {props.categories.length > 0 ? (
            <nav aria-label={t.categories} className="flex flex-col gap-1 border-t border-line pt-3">
              <h2 className="px-2 text-sm text-muted">{t.categories}</h2>
              <ul className="flex flex-col gap-0.5">
                {props.categories.map((category) => (
                  <li key={category.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-hover"
                      onClick={() => {
                        props.onCategory(category.name);
                      }}
                      onDragOver={acceptDrop}
                      onDrop={(event) => {
                        event.preventDefault();
                        props.onDropCategory(category.id, droppedIds(event));
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-3 rounded-full"
                        style={{ background: categoryColor(category) }}
                      />
                      <span className="truncate">{category.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </>
      ) : null}
    </aside>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
