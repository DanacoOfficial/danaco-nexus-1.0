import { useCallback, useMemo, useState } from 'react';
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
} from '@nexus-mail/client-core';
import { useMessageList } from '@nexus-mail/client-core/react';
import { labelKeyword } from '@nexus-mail/domain';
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
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selected, setSelected] = useState<Pick<Email, 'id' | 'threadId'> | null>(null);

  const activeFolder = folderId ?? inbox?.id ?? null;
  // A search spans every folder; without one the list shows the chosen folder.
  const query = useMemo(
    () => ({ mailboxId: search.trim() === '' ? activeFolder : null, search, unreadOnly }),
    [activeFolder, search, unreadOnly],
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
