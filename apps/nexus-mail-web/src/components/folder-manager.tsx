// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/folder-manager.tsx
// Responsibility:   Implements folder-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type Mailbox, MailboxError } from '@nexus-mail/jmap-client';
import { useState } from 'react';
import { mailboxPath, mailboxSubtree, mailboxTree } from '../client/mail-state';
import type { MessageKey } from '../i18n/messages';
import { Dialog } from './dialog';

export interface FolderActions {
  create: (name: string, parentId: string | null) => Promise<unknown>;
  rename: (id: string, name: string) => Promise<void>;
  move: (id: string, parentId: string | null) => Promise<void>;
  subscribe: (id: string, subscribed: boolean) => Promise<void>;
  remove: (id: string, withMessages: boolean) => Promise<void>;
}

export interface FolderManagerProps {
  t: Record<MessageKey, string>;
  mailboxes: readonly Mailbox[];
  actions: FolderActions;
  /** Opens with the new-folder form focused (the "New folder" shortcut of the sidebar). */
  creating?: boolean;
  onClose: () => void;
}

export function folderProblem(error: unknown, t: Record<MessageKey, string>): string {
  if (error instanceof MailboxError) {
    if (error.type === 'mailboxHasChild') return t.folderHasChildren;
    if (error.type === 'mailboxHasEmail') return t.folderNotEmpty;
    if (error.type === 'forbidden') return t.folderForbidden;
    if (error.type === 'invalidProperties' || error.type === 'alreadyExists') return t.folderNameTaken;
  }
  return t.folderFailed;
}

/** Create, rename, move, subscribe and delete folders; system folders are listed but fixed. */
export function FolderManager({ t, mailboxes, actions, creating = false, onClose }: FolderManagerProps) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; withMessages: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tree = mailboxTree(mailboxes, true);
  const choices = tree.filter(({ mailbox }) => mailbox.myRights.mayCreateChild);

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      return true;
    } catch (error) {
      setProblem(folderProblem(error, t));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <Dialog title={t.manageFolders} closeLabel={t.close} onClose={onClose} wide>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setProblem(t.folderNameEmpty);
            return;
          }
          void run(() => actions.create(name, parent || null)).then((done) => {
            if (done) setName('');
          });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.folderName}</span>
          <input
            className={input}
            value={name}
            {...(creating ? { 'data-autofocus': true } : {})}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.folderParent}</span>
          <select
            className={input}
            value={parent}
            onChange={(event) => {
              setParent(event.target.value);
            }}
          >
            <option value="">{t.folderTopLevel}</option>
            {choices.map(({ mailbox }) => (
              <option key={mailbox.id} value={mailbox.id}>
                {mailboxPath(mailboxes, mailbox)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50"
        >
          {t.createFolder}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line" aria-label={t.folders}>
        {tree.map(({ mailbox, depth }) => {
          const system = mailbox.role !== null;
          const targets = mailboxTree(mailboxes, true).filter(
            (node) =>
              node.mailbox.myRights.mayCreateChild &&
              !mailboxSubtree(mailboxes, mailbox.id).has(node.mailbox.id),
          );
          return (
            <li
              key={mailbox.id}
              className="flex flex-wrap items-center gap-2 px-3 py-2"
              style={{ paddingLeft: `${String(0.75 + depth)}rem` }}
            >
              {editing?.id === mailbox.id ? (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!editing.name.trim()) {
                      setProblem(t.folderNameEmpty);
                      return;
                    }
                    void run(() => actions.rename(mailbox.id, editing.name)).then((done) => {
                      if (done) setEditing(null);
                    });
                  }}
                >
                  <input
                    className={input}
                    aria-label={t.folderName}
                    data-autofocus
                    value={editing.name}
                    onChange={(event) => {
                      setEditing({ id: mailbox.id, name: event.target.value });
                    }}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg px-3 py-1 text-accent hover:bg-hover"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    className="rounded-lg px-3 py-1 hover:bg-hover"
                    onClick={() => {
                      setEditing(null);
                    }}
                  >
                    {t.cancel}
                  </button>
                </form>
              ) : (
                <span className="min-w-0 flex-1 truncate">{mailbox.name}</span>
              )}
              {!system && editing?.id !== mailbox.id ? (
                <>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={mailbox.isSubscribed}
                      disabled={busy}
                      onChange={(event) => {
                        void run(() => actions.subscribe(mailbox.id, event.target.checked));
                      }}
                    />
                    <span>{t.folderSubscribed}</span>
                  </label>
                  <select
                    aria-label={`${t.folderMove}: ${mailbox.name}`}
                    className={input}
                    value={mailbox.parentId ?? ''}
                    disabled={busy || !mailbox.myRights.mayRename}
                    onChange={(event) => {
                      void run(() => actions.move(mailbox.id, event.target.value || null));
                    }}
                  >
                    <option value="">{t.folderTopLevel}</option>
                    {targets.map((node) => (
                      <option key={node.mailbox.id} value={node.mailbox.id}>
                        {mailboxPath(mailboxes, node.mailbox)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!mailbox.myRights.mayRename}
                    className="rounded-lg px-3 py-1 hover:bg-hover disabled:opacity-50"
                    onClick={() => {
                      setEditing({ id: mailbox.id, name: mailbox.name });
                    }}
                  >
                    {t.rename}
                    <span className="nm-sr-only"> {mailbox.name}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!mailbox.myRights.mayDelete}
                    className="rounded-lg px-3 py-1 text-danger hover:bg-hover disabled:opacity-50"
                    onClick={() => {
                      setDeleting({ id: mailbox.id, withMessages: false });
                    }}
                  >
                    {t.delete}
                    <span className="nm-sr-only"> {mailbox.name}</span>
                  </button>
                </>
              ) : null}
              {deleting?.id === mailbox.id ? (
                <div
                  role="alertdialog"
                  aria-label={t.deleteFolder}
                  className="flex w-full flex-col gap-2 rounded-lg bg-subtle p-3"
                >
                  <p>
                    {t.deleteFolderQuestion} <strong>{mailbox.name}</strong>?
                  </p>
                  {mailbox.totalEmails > 0 ? (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={deleting.withMessages}
                        onChange={(event) => {
                          setDeleting({ id: mailbox.id, withMessages: event.target.checked });
                        }}
                      />
                      <span>
                        {t.deleteFolderMessages} ({mailbox.totalEmails})
                      </span>
                    </label>
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy || (mailbox.totalEmails > 0 && !deleting.withMessages)}
                      className="rounded-lg bg-accent px-3 py-1 font-semibold text-on-accent disabled:opacity-50"
                      onClick={() => {
                        void run(() => actions.remove(mailbox.id, deleting.withMessages)).then((done) => {
                          if (done) setDeleting(null);
                        });
                      }}
                    >
                      {t.deleteFolder}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-3 py-1 hover:bg-hover"
                      onClick={() => {
                        setDeleting(null);
                      }}
                    >
                      {t.cancel}
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
