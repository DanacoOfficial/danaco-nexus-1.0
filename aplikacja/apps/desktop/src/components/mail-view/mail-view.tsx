import { useCallback, useMemo, useState } from 'react';
import { useToast } from '@nexus-mail/design-system/web';
import {
  apply as sendChange,
  type BulkAction,
  bulkChange,
  bulkNotice,
  describeError,
  folderEntries,
  mailboxWithRole,
  type MessageChange,
  type MessageView,
  moveTo,
} from '@nexus-mail/client-core';
import { useMessageList } from '@nexus-mail/client-core/react';
import type { Email } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { FolderList } from '../folder-list/folder-list.js';
import { MessageListPane } from '../message-list-pane/message-list-pane.js';
import { ReaderPane, type ReaderAction } from '../reader-pane/reader-pane.js';
import './mail-view.css';

export interface MailViewProps {
  dark: boolean;
  onAssistant: (view: MessageView) => void;
}

export function MailView({ dark, onAssistant }: MailViewProps) {
  const app = useApp();
  const { account, mailboxes, translator, openCompose, refreshMailboxes, mailRevision } = app;
  const t = translator.t;
  const toast = useToast();
  const entries = useMemo(() => folderEntries(mailboxes), [mailboxes]);
  const inbox = mailboxWithRole(mailboxes, 'inbox');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selected, setSelected] = useState<Pick<Email, 'id' | 'threadId'> | null>(null);

  const activeFolder = folderId ?? inbox?.id ?? null;
  // A search spans every folder; without one the list shows the chosen folder.
  const query = useMemo(
    () => ({ mailboxId: search.trim() === '' ? activeFolder : null, search, unreadOnly }),
    [activeFolder, search, unreadOnly],
  );
  const backend = useMemo(
    () => ({
      source: account.mail,
      applyChange: (change: MessageChange) => sendChange(account.mail, change),
    }),
    [account],
  );
  const list = useMessageList(backend, mailboxes, query, mailRevision);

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
        onSelect={(id) => {
          setFolderId(id);
          setSearch('');
          setSelected(null);
        }}
        onCompose={() => {
          openCompose({ kind: 'new' });
        }}
        onCreate={(name, parentId) =>
          folderChange(() => account.mail.setMailboxes({ create: { folder: { name, parentId } } }))
        }
        onRename={(id, name) => folderChange(() => account.mail.setMailboxes({ update: { [id]: { name } } }))}
        onDelete={(id) => folderChange(() => account.mail.setMailboxes({ destroy: [id] }))}
      />
      <MessageListPane
        state={list.state}
        folders={entries}
        search={search}
        unreadOnly={unreadOnly}
        activeId={selected?.id ?? null}
        onSearch={setSearch}
        onUnreadOnly={setUnreadOnly}
        onOpen={(email) => {
          if (email.mailboxIds[mailboxWithRole(mailboxes, 'drafts')?.id ?? ''] === true)
            openCompose({ kind: 'draft', emailId: email.id });
          else setSelected({ id: email.id, threadId: email.threadId });
        }}
        onLoadMore={list.loadMore}
        onRetry={list.reload}
        onBulk={onBulk}
        onMove={onMove}
      />
      <ReaderPane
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
