// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/mail-view/mail-view.tsx
// Responsibility:   Implements mail-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@nexus-mail/design-system/web';
import {
  type BulkAction,
  bulkChange,
  bulkNotice,
  describeError,
  ensureSnoozedFolder,
  folderEntries,
  snoozeChange,
  mailboxWithRole,
  type MessageChange,
  type MessageView,
  moveTo,
  togglePinned,
} from '@nexus-mail/client-core';
import { useMessageList } from '@nexus-mail/client-core/react';
import {
  categoryKeyword,
  labelKeyword,
  noteFromMessage,
  type ShortcutAction,
  snoozeChoices,
} from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { FolderList } from '../folder-list/folder-list.js';
import { MessageTools } from '../message-tools/message-tools.js';
import { MessageListPane } from '../message-list-pane/message-list-pane.js';
import { ReaderPane, type ReaderAction } from '../reader-pane/reader-pane.js';
import './mail-view.css';

export interface MailViewProps {
  dark: boolean;
  onAssistant: (view: MessageView) => void;
}

export function MailView({ dark, onAssistant }: MailViewProps) {
  const app = useApp();
  const { account, replica, mailboxes, translator, openCompose, refreshMailboxes, mailRevision } = app;
  const t = translator.t;
  const toast = useToast();
  const entries = useMemo(() => folderEntries(mailboxes), [mailboxes]);
  const inbox = mailboxWithRole(mailboxes, 'inbox');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState(() => {
    // A link from a note opens the mail screen with the title of the message in the search.
    const requested = app.pendingMailSearch.current;
    app.pendingMailSearch.current = null;
    return requested ?? '';
  });
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selected, setSelected] = useState<Pick<Email, 'id' | 'threadId'> | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());

  const activeFolder = folderId ?? inbox?.id ?? null;
  // A search spans every folder; without one the list shows the chosen folder.
  const query = useMemo(
    () => ({
      mailboxId: search.trim() === '' ? activeFolder : null,
      search,
      unreadOnly,
      conversations: app.userSettings.conversations,
    }),
    [activeFolder, search, unreadOnly, app.userSettings.conversations],
  );
  // The list reads the copy on this computer and changes go through it, so both work without a connection.
  const backend = useMemo(
    () => ({
      source: replica.repository.pageSource(),
      applyChange: (change: MessageChange) => replica.repository.change(change),
    }),
    [replica],
  );
  const categoryByName = useCallback((name: string) => labelKeyword(name, app.categories), [app.categories]);
  const list = useMessageList(backend, mailboxes, query, mailRevision, categoryByName);

  const problem = useCallback(
    (error: unknown) => {
      const human = describeError(error);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    },
    [toast, t],
  );

  const run = useCallback(
    async (action: BulkAction, targets: { id: string; mailboxIds: Record<string, true> }[]) => {
      const change = bulkChange(action, targets, mailboxes);
      if (!change) return;
      try {
        await list.apply(change);
        const notice = bulkNotice(action);
        if (notice) toast.show({ title: t(notice), tone: 'success' });
        if (
          targets.some((target) => target.id === selected?.id) &&
          (action === 'archive' || action === 'delete' || action === 'spam')
        )
          setSelected(null);
        refreshMailboxes();
      } catch (error) {
        problem(error);
      }
    },
    [mailboxes, list, toast, t, selected, refreshMailboxes, problem],
  );

  const onBulk = (action: BulkAction, ids: readonly string[]) => {
    const targets = list.state.items.filter((email) => ids.includes(email.id));
    void run(action, targets);
  };

  const onMove = (ids: readonly string[], target: string) => {
    const targets = list.state.items.filter((email) => ids.includes(email.id));
    void list.apply(moveTo(targets, target)).then(() => {
      toast.show({ title: t('mail.moved'), tone: 'success' });
      refreshMailboxes();
    }, problem);
  };

  const onNote = (view: MessageView) => {
    const made = noteFromMessage(
      { subject: view.subject, messageId: view.messageId, from: view.from ? [view.from] : null },
      view.text,
    );
    app.collaboration.notes
      .create({ title: made.title, html: made.html, tags: [] }, null, made.links)
      .then(() => {
        toast.show({ title: t('notes.created'), tone: 'success' });
      }, problem);
  };

  const onReaderAction = (action: ReaderAction, view: MessageView) => {
    void run(action, [{ id: view.id, mailboxIds: view.mailboxIds }]);
  };

  const onSeen = useCallback(
    (id: string) => {
      void list
        .apply({ update: { [id]: { 'keywords/$seen': true } }, destroy: [] })
        .then(refreshMailboxes, () => undefined);
    },
    [list, refreshMailboxes],
  );

  const tools = (ids: readonly string[]) => list.state.items.filter((email) => ids.includes(email.id));

  const onToolsChange = (change: MessageChange) => {
    void list.apply(change).then(() => {
      toast.show({ title: t('tools.done'), tone: 'success' });
      refreshMailboxes();
    }, problem);
  };

  const onSnooze = (ids: readonly string[], at: Date) => {
    const targets = tools(ids);
    void (async () => {
      const folder = await ensureSnoozedFolder(account.mail, mailboxes);
      await list.apply(snoozeChange(targets, folder, at));
      if (targets.some((target) => target.id === selected?.id)) setSelected(null);
      toast.show({
        title: t('tools.snoozed', { time: translator.formatDate(at.toISOString(), 'dateTime') }),
        tone: 'success',
      });
      refreshMailboxes();
    })().catch(problem);
  };

  const selectedEmail = selected ? list.state.items.find((email) => email.id === selected.id) : undefined;

  const openEmail = (email: Email) => {
    if (email.mailboxIds[mailboxWithRole(mailboxes, 'drafts')?.id ?? ''] === true)
      openCompose({ kind: 'draft', emailId: email.id });
    else setSelected({ id: email.id, threadId: email.threadId });
  };

  const showFolder = (id: string) => {
    setFolderId(id);
    setSearch('');
    setSelected(null);
    setSelection(new Set());
  };

  /** Keyboard shortcuts that act on the open message or on the selected rows. */
  const shortcut = (action: ShortcutAction) => {
    const items = list.state.items;
    const index = selected ? items.findIndex((email) => email.id === selected.id) : -1;
    const current = index >= 0 ? items[index] : undefined;
    const chosen =
      selection.size > 0 ? items.filter((email) => selection.has(email.id)) : current ? [current] : [];
    const role = (name: 'inbox' | 'drafts' | 'sent' | 'archive' | 'trash') => {
      const target = mailboxWithRole(mailboxes, name);
      if (target) showFolder(target.id);
    };
    switch (action) {
      case 'search':
        document.querySelector<HTMLInputElement>('.message-list-pane input[type="search"]')?.focus();
        break;
      case 'next':
      case 'previous': {
        const step = action === 'next' ? 1 : -1;
        const target = items[index < 0 ? (step > 0 ? 0 : items.length - 1) : index + step];
        if (target) {
          setSelection(new Set([target.id]));
          openEmail(target);
        }
        break;
      }
      case 'open':
        if (current) openEmail(current);
        break;
      case 'archive':
      case 'delete':
      case 'spam':
        void run(action, chosen);
        break;
      case 'flag':
        void run(chosen.every((email) => email.keywords['$flagged']) ? 'unstar' : 'star', chosen);
        break;
      case 'markRead':
        void run('read', chosen);
        break;
      case 'markUnread':
        void run('unread', chosen);
        break;
      case 'pin':
        if (chosen.length > 0) onToolsChange(togglePinned(chosen));
        break;
      case 'snooze': {
        const choice = snoozeChoices(new Date())[0];
        if (choice && chosen.length > 0)
          onSnooze(
            chosen.map((email) => email.id),
            choice.at,
          );
        break;
      }
      case 'reply':
      case 'replyAll':
        if (current) openCompose({ kind: 'reply', emailId: current.id, all: action === 'replyAll' });
        break;
      case 'forward':
        if (current) openCompose({ kind: 'forward', emailId: current.id });
        break;
      case 'selectAll':
        setSelection(new Set(items.map((email) => email.id)));
        break;
      case 'toggleSelect':
        if (current)
          setSelection((existing) => {
            const next = new Set(existing);
            if (!next.delete(current.id)) next.add(current.id);
            return next;
          });
        break;
      case 'goInbox':
        role('inbox');
        break;
      case 'goDrafts':
        role('drafts');
        break;
      case 'goSent':
        role('sent');
        break;
      case 'goArchive':
        role('archive');
        break;
      case 'goTrash':
        role('trash');
        break;
      default:
        break;
    }
  };
  const latestShortcut = useRef(shortcut);
  latestShortcut.current = shortcut;
  useEffect(() => {
    app.mailShortcuts.current = (action) => {
      latestShortcut.current(action);
    };
    return () => {
      app.mailShortcuts.current = null;
    };
  }, [app.mailShortcuts]);

  // Unread messages per category, for the numbers beside the categories in the navigation.
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let current = true;
    void Promise.all(
      app.categories.map(async (category) => {
        const page = await backend.source.page({
          filter: {
            operator: 'AND',
            conditions: [{ hasKeyword: categoryKeyword(category.id) }, { notKeyword: '$seen' }],
          },
          limit: 1,
        });
        return [category.id, page.query.total ?? 0] as const;
      }),
    ).then(
      (entries) => {
        if (current) setCategoryCounts(Object.fromEntries(entries));
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [app.categories, backend, mailRevision]);

  const folderChange = async (work: () => Promise<unknown>) => {
    try {
      await work();
      refreshMailboxes();
    } catch (error) {
      problem(error);
    }
  };

  return (
    <div className="mail-view">
      <FolderList
        entries={entries}
        activeId={activeFolder}
        onSelect={showFolder}
        onDropMessages={onMove}
        categories={app.categories}
        categoryCounts={categoryCounts}
        onCategory={(name) => {
          setSearch(`label:"${name}"`);
          setSelected(null);
        }}
        onDropCategory={(categoryId, ids) => {
          const targets = list.state.items.filter((email) => ids.includes(email.id));
          onToolsChange({
            update: Object.fromEntries(
              targets.map((email) => [email.id, { [`keywords/${categoryKeyword(categoryId)}`]: true }]),
            ),
            destroy: [],
          });
        }}
        onCompose={() => {
          openCompose({ kind: 'new' });
        }}
        onCreate={(name, parentId) => folderChange(() => account.mail.createMailbox(name, parentId))}
        onRename={(id, name) => folderChange(() => account.mail.renameMailbox(id, name))}
        onMove={(id, parentId) => folderChange(() => account.mail.moveMailbox(id, parentId))}
        onSubscribe={(id, subscribed) => folderChange(() => account.mail.setSubscribed(id, subscribed))}
        onDelete={(id, withMessages) => folderChange(() => account.mail.destroyMailbox(id, withMessages))}
      />
      <MessageListPane
        state={list.state}
        folders={entries}
        search={search}
        unreadOnly={unreadOnly}
        activeId={selected?.id ?? null}
        selection={selection}
        onSelection={setSelection}
        onSearch={setSearch}
        onUnreadOnly={setUnreadOnly}
        onOpen={openEmail}
        onLoadMore={list.loadMore}
        onRetry={list.reload}
        onBulk={onBulk}
        onMove={onMove}
        selectionTools={(ids) => (
          <MessageTools
            targets={tools(ids)}
            onChange={onToolsChange}
            onSnooze={(at) => {
              onSnooze(ids, at);
            }}
          />
        )}
      />
      <ReaderPane
        onNote={onNote}
        tools={
          selectedEmail ? (
            <MessageTools
              targets={[selectedEmail]}
              onChange={onToolsChange}
              onSnooze={(at) => {
                onSnooze([selectedEmail.id], at);
              }}
            />
          ) : null
        }
        selected={selected}
        dark={dark}
        onAction={onReaderAction}
        onSeen={onSeen}
        onReply={(id, all) => {
          openCompose({ kind: 'reply', emailId: id, all });
        }}
        onForward={(id) => {
          openCompose({ kind: 'forward', emailId: id });
        }}
        onAssistant={onAssistant}
        onProblem={(title) => {
          toast.show({ title });
        }}
      />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
