// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/unified-view/unified-view.tsx
// Responsibility:   Implements unified-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Chip, Dialog, EmptyState, Input, useToast } from '@nexus-mail/design-system/web';
import {
  describeError,
  toMessageView,
  UNIFIED_START,
  UnifiedInbox,
  type ExternalDetail,
  type MessageView,
  type UnifiedAction,
  type UnifiedCursor,
  type UnifiedEntry,
  type UnifiedPage,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { useApp } from '../../app-context.js';
import { MessageFrame } from '../message-frame/message-frame.js';
import { LoadingView } from '../state-views.js';
import './unified-view.css';

interface Opened {
  entry: UnifiedEntry;
  view: MessageView | null;
  external: ExternalDetail | null;
}

/** The inboxes of all the person's mailboxes and accounts at other providers as one list. */
export function UnifiedView({ dark }: { dark: boolean }) {
  const { ownAccount, externalAccounts, mailboxChoices, translator, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const external = useLoad(() => externalAccounts.list().catch(() => []), [externalAccounts]);
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [page, setPage] = useState<{ entries: UnifiedEntry[]; failed: UnifiedPage['failed']; hasMore: boolean } | null>(
    null,
  );
  const cursor = useRef<UnifiedCursor>(UNIFIED_START);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [loading, setLoading] = useState(false);

  const inbox = useMemo(() => {
    if (external.status !== 'ready') return null;
    const own = ownAccount.mail.accountId;
    const sources = (mailboxChoices.length > 0 ? mailboxChoices : [{ id: own, name: '', personal: true }]).map(
      (choice) => ({
        api: ownAccount.forMailbox(choice.id).mail,
        name: choice.personal ? t('shared.own') : choice.name,
      }),
    );
    return new UnifiedInbox({ jmap: sources, external: externalAccounts, externalAccounts: external.data });
  }, [external, ownAccount, mailboxChoices, externalAccounts, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed);
    }, 350);
    return () => {
      clearTimeout(timer);
    };
  }, [typed]);

  const fail = useCallback(
    (error: unknown) => {
      const human = describeError(error);
      if (human.signIn) signedOut();
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    },
    [signedOut, toast, t],
  );

  const load = useCallback(
    async (more: boolean) => {
      if (!inbox) return;
      setLoading(true);
      try {
        const from = more ? cursor.current : UNIFIED_START;
        const result = await inbox.load({ accountIds: chosen, unreadOnly, search }, from);
        cursor.current = result.cursor;
        setPage((current) => ({
          entries: more && current ? [...current.entries, ...result.entries] : result.entries,
          failed: result.failed,
          hasMore: result.hasMore,
        }));
      } catch (error) {
        fail(error);
      } finally {
        setLoading(false);
      }
    },
    [inbox, chosen, unreadOnly, search, fail],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const act = async (entry: UnifiedEntry, action: UnifiedAction) => {
    if (!inbox) return;
    try {
      await inbox.act([entry], action);
      toast.show({ title: t('tools.done'), tone: 'success' });
      void load(false);
    } catch (error) {
      fail(error);
    }
  };

  const open = async (entry: UnifiedEntry) => {
    try {
      if (entry.source === 'jmap') {
        const email = (await ownAccount.forMailbox(entry.accountId).mail.emails([entry.id])).list[0];
        setOpened({ entry, view: email ? toMessageView(email) : null, external: null });
      } else {
        const detail = await externalAccounts.message(entry.accountId, entry.folderId, entry.id);
        setOpened({ entry, view: null, external: detail });
        if (entry.unread) void inbox?.act([entry], 'mark-read').then(() => load(false), () => undefined);
      }
    } catch (error) {
      fail(error);
    }
  };

  const accounts = inbox?.accounts() ?? [];
  const toggleAccount = (id: string) => {
    const current = chosen ?? accounts.map((account) => account.id);
    const next = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
    setChosen(next.length === accounts.length ? null : next);
  };

  if (external.status === 'loading' || !inbox) return <LoadingView />;

  return (
    <section className="unified-view" aria-label={t('unified.title')}>
      <header className="unified-view-bar">
        <h2 className="unified-view-title">{t('unified.title')}</h2>
        <Input
          label={t('mail.search')}
          type="search"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        <Chip selected={unreadOnly} onSelectedChange={setUnreadOnly}>
          {t('unified.unreadOnly')}
        </Chip>
      </header>
      <div className="unified-view-accounts" role="group" aria-label={t('unified.accounts')}>
        <Chip
          selected={chosen === null}
          onSelectedChange={() => {
            setChosen(null);
          }}
        >
          {t('unified.all')}
        </Chip>
        {accounts.map((account) => (
          <Chip
            key={account.id}
            selected={chosen === null || chosen.includes(account.id)}
            onSelectedChange={() => {
              toggleAccount(account.id);
            }}
          >
            {account.name}
          </Chip>
        ))}
      </div>
      {page?.failed.length ? (
        <p className="unified-view-problem" role="alert">
          {page.failed.some((problem) => problem.reason === 'auth')
            ? t('unified.needsSignIn', {
                name: page.failed.filter((problem) => problem.reason === 'auth').map((problem) => problem.name).join(', '),
              })
            : t('unified.failed', { names: page.failed.map((problem) => problem.name).join(', ') })}
        </p>
      ) : null}
      <div className="unified-view-list">
        {!page && loading ? <LoadingView /> : null}
        {page && page.entries.length === 0 ? <EmptyState title={t('unified.empty')} /> : null}
        <ul className="unified-view-entries">
          {page?.entries.map((entry) => (
            <li key={entry.key} className="unified-view-entry" data-unread={entry.unread ? 'true' : undefined}>
              <button
                type="button"
                className="unified-view-open"
                onClick={() => {
                  void open(entry);
                }}
              >
                <span className="unified-view-account">{entry.account}</span>
                <span className="unified-view-from">{entry.from}</span>
                <span className="unified-view-subject">{entry.subject || t('mail.noSubject')}</span>
                <span className="unified-view-snippet">{entry.snippet}</span>
                <span className="unified-view-date">{translator.formatDate(entry.receivedAt, 'dateTime')}</span>
              </button>
              <span className="unified-view-actions">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void act(entry, entry.unread ? 'mark-read' : 'mark-unread')}
                >
                  {entry.unread ? t('mail.markRead') : t('mail.markUnread')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void act(entry, entry.flagged ? 'unflag' : 'flag')}>
                  {t('mail.star')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void act(entry, 'archive')}>
                  {t('actions.archive')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void act(entry, 'trash')}>
                  {t('actions.delete')}
                </Button>
              </span>
            </li>
          ))}
        </ul>
        {page?.hasMore ? (
          <Button
            loading={loading}
            onClick={() => {
              void load(true);
            }}
          >
            {t('unified.loadMore')}
          </Button>
        ) : null}
      </div>
      <Dialog
        open={opened !== null}
        onClose={() => {
          setOpened(null);
        }}
        title={opened?.entry.subject || t('mail.noSubject')}
        description={opened ? `${opened.entry.account} · ${opened.entry.from}` : ''}
        closeLabel={t('actions.close')}
      >
        {opened?.view ? (
          <div className="unified-view-body">
            <MessageFrame
              view={opened.view}
              title={opened.view.subject ?? t('mail.noSubject')}
              allowRemote={false}
              dark={dark}
              download={() => Promise.reject(new Error('attachments open in the mail module'))}
              onBlocked={() => undefined}
            />
          </div>
        ) : opened?.external ? (
          <pre className="unified-view-text">{opened.external.text}</pre>
        ) : null}
      </Dialog>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
