// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/reader-pane.tsx
// Responsibility:   Implements reader-pane.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  categoriesOf,
  categoryKeyword,
  dueDates,
  formatAddress,
  localDate,
  PINNED_KEYWORD,
  snoozeChoices,
} from '@nexus-mail/domain';
import { fileSize } from '@nexus-mail/design-system/web';
import type { OpenedContent } from '@nexus-mail/client-core';
import type { Category, Email } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageReader } from '../client/message-reader';
import type { MessageKey } from '../i18n/messages';
import { categoryColor, CategoryChip } from './category-chip';
import { MenuButton, type MenuItem } from './menu-button';
import { InvitationCard, type InvitationCardProps } from './invitation-card';
import { MessageFrame } from './message-frame';
import { OpenedDownload, OpenedFrame, ProtectedBanner, type ProtectionServices } from './protected-message';
import { SenderBanner } from './sender-banner';
import { SourceDialog } from './source-dialog';

export interface ReaderActions {
  archive: () => void;
  remove: () => void;
  spam: () => void;
  toggleFlag: () => void;
  setFollowUp: (date: string | null) => void;
  togglePin: () => void;
  markUnread: () => void;
  toggleCategory: (id: string) => void;
  snooze: (at: Date) => void;
  reportPhishing: () => void;
  reply: (full: Email, all: boolean) => void;
  forward: (full: Email) => void;
  assistant?: (conversation: Email[]) => void;
  /** Absent when the account has no calendar. */
  createTask?: () => void;
  createEvent?: () => void;
  /** Saves the open message as a note linked back to it. */
  createNote?: () => void;
  sendReceipt: (email: Email) => Promise<void>;
}

export interface ReaderPaneProps {
  t: Record<MessageKey, string>;
  /** The message chosen in the list; the pane shows its whole conversation. */
  email: Email;
  reader: Pick<MessageReader, 'conversation'>;
  accountId: string;
  categories: readonly Category[];
  locale: string;
  now: Date;
  online: boolean;
  receiptPolicy: 'ask' | 'always' | 'never';
  actions: ReaderActions;
  /** What the invitation card needs; absent when the account has no calendar. */
  invitations?: Omit<InvitationCardProps, 't' | 'locale' | 'message' | 'accountId'>;
  /** End-to-end encryption: opens encrypted and signed messages on this device; absent when the page has no keys. */
  protection?: ProtectionServices;
  /** Narrow screens: leads back to the list. */
  onBack?: () => void;
}

function importanceOf(email: Email): 'high' | 'low' | null {
  const text = (email['header:Importance:asText'] ?? '').trim().toLowerCase();
  const priority = Number.parseInt(email['header:X-Priority:asText'] ?? '', 10);
  if (text === 'high' || priority === 1 || priority === 2) return 'high';
  if (text === 'low' || priority === 4 || priority === 5) return 'low';
  return null;
}

function downloadPath(accountId: string, blobId: string, name: string, type: string): string {
  return `/jmap/download/${encodeURIComponent(accountId)}/${encodeURIComponent(blobId)}/${encodeURIComponent(name)}?accept=${encodeURIComponent(type)}`;
}

interface MessageViewProps extends ReaderPaneProps {
  message: Email;
  expanded: boolean;
  single: boolean;
  onToggle: () => void;
  thread: Email[];
}

function MessageView(props: MessageViewProps) {
  const { t, message, expanded, single, accountId, actions } = props;
  const [remote, setRemote] = useState(false);
  const [blocked, setBlocked] = useState(0);
  const [receipt, setReceipt] = useState<'idle' | 'sent' | 'failed' | 'declined'>('idle');
  const [opened, setOpened] = useState<OpenedContent | null>(null);
  const protection = props.protection;

  // A key the sender offers in the Autocrypt header is kept for answering encrypted (ADR-0096).
  useEffect(() => {
    const header = message['header:Autocrypt:asText'];
    if (!protection || !header) return;
    protection.service.noteAutocrypt(header, message.from?.[0]?.email ?? null).catch(() => undefined);
  }, [protection, message]);
  const onBlocked = useCallback((count: number) => {
    setBlocked(count);
  }, []);
  const sender = (message.from ?? []).map(formatAddress).join(', ');
  const importance = importanceOf(message);
  const wantsReceipt =
    Boolean(message['header:Disposition-Notification-To:asText']) && !message.keywords['$mdnsent'];
  const replyTo = message.replyTo?.map(formatAddress).join(', ');
  const policy = props.receiptPolicy;

  useEffect(() => {
    if (!expanded || !wantsReceipt || policy !== 'always' || receipt !== 'idle') return;
    setReceipt('sent');
    actions.sendReceipt(message).catch(() => {
      setReceipt('failed');
    });
  }, [expanded, wantsReceipt, policy, receipt, actions, message]);

  return (
    <section
      className={`flex flex-col border-b border-line ${single ? 'min-h-0 flex-1' : ''}`}
      aria-label={sender || t.noSubject}
    >
      {single ? null : (
        <button
          type="button"
          aria-expanded={expanded}
          className="flex items-center justify-between gap-3 px-6 py-3 text-left hover:bg-hover"
          onClick={props.onToggle}
        >
          <span className="truncate font-semibold">{sender}</span>
          <span className="truncate text-muted">{expanded ? '' : message.preview}</span>
          <time className="shrink-0 text-muted" dateTime={message.receivedAt}>
            {new Date(message.receivedAt).toLocaleString(props.locale)}
          </time>
        </button>
      )}
      {expanded ? (
        <div className={`flex flex-col ${single ? 'min-h-0 flex-1' : ''}`}>
          <header className="flex flex-col gap-1 px-6 pb-3">
            {single ? (
              <p>
                <span className="text-muted">{t.from}: </span>
                {sender}
              </p>
            ) : null}
            <p className="text-muted">
              {t.to}: {(message.to ?? []).map(formatAddress).join(', ')}
              {message.cc?.length ? ` · ${t.cc}: ${message.cc.map(formatAddress).join(', ')}` : ''}
            </p>
            {replyTo && replyTo !== sender ? (
              <p className="text-muted">
                {t.replyTo}: {replyTo}
              </p>
            ) : null}
            {importance ? (
              <p className={importance === 'high' ? 'font-semibold text-danger' : 'text-muted'}>
                {importance === 'high' ? t.importanceHigh : t.importanceLow}
              </p>
            ) : null}
            {single ? null : (
              <p>
                <button
                  type="button"
                  className="mr-3 text-accent"
                  onClick={() => {
                    actions.reply(message, false);
                  }}
                >
                  {t.reply}
                </button>
                <button
                  type="button"
                  className="mr-3 text-accent"
                  onClick={() => {
                    actions.reply(message, true);
                  }}
                >
                  {t.replyAll}
                </button>
                <button
                  type="button"
                  className="text-accent"
                  onClick={() => {
                    actions.forward(message);
                  }}
                >
                  {t.forward}
                </button>
              </p>
            )}
          </header>
          <SenderBanner t={t} email={message} onReport={actions.reportPhishing} />
          {wantsReceipt && policy === 'ask' && receipt === 'idle' ? (
            <p
              role="status"
              className="mx-6 mb-2 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2"
            >
              <span>{t.receiptRequested}</span>
              <span className="flex gap-3">
                <button
                  type="button"
                  className="font-semibold text-accent"
                  onClick={() => {
                    setReceipt('sent');
                    actions.sendReceipt(message).catch(() => {
                      setReceipt('failed');
                    });
                  }}
                >
                  {t.receiptSend}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt('declined');
                  }}
                >
                  {t.receiptDecline}
                </button>
              </span>
            </p>
          ) : null}
          {receipt === 'failed' ? (
            <p role="alert" className="mx-6 mb-2 text-danger">
              {t.receiptFailed}
            </p>
          ) : null}
          {blocked > 0 && !remote ? (
            <p
              role="status"
              className="mx-6 mb-2 flex items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2"
            >
              <span>{t.loadImages}</span>
              <button
                type="button"
                className="font-semibold text-accent"
                onClick={() => {
                  setRemote(true);
                }}
              >
                {t.showImages}
              </button>
            </p>
          ) : null}
          {props.invitations ? (
            <InvitationCard
              {...props.invitations}
              t={t}
              locale={props.locale}
              message={message}
              accountId={accountId}
            />
          ) : null}
          {props.protection ? (
            <ProtectedBanner email={message} services={props.protection} opened={opened} onOpened={setOpened} />
          ) : null}
          {opened ? (
            <OpenedFrame
              opened={opened}
              title={message.subject || t.noSubject}
              className={`w-full border-0 bg-surface ${single ? 'min-h-0 flex-1' : 'h-96'}`}
            />
          ) : (
            <MessageFrame
              accountId={accountId}
              email={message}
              title={message.subject || t.noSubject}
              remote={remote}
              onBlocked={onBlocked}
              className={`w-full border-0 bg-surface ${single ? 'min-h-0 flex-1' : 'h-96'}`}
            />
          )}
          {opened && opened.attachments.some((attachment) => attachment.cid === null) ? (
            <ul className="flex flex-wrap gap-2 border-t border-line px-6 py-3" aria-label={t.attachment}>
              {opened.attachments
                .filter((attachment) => attachment.cid === null)
                .map((attachment, index) => (
                  <li key={`${attachment.name}:${String(index)}`} className="rounded-lg border border-line px-3 py-1.5">
                    <OpenedDownload attachment={attachment} />{' '}
                    <span className="text-muted">{fileSize(attachment.bytes.length, props.locale)}</span>
                  </li>
                ))}
            </ul>
          ) : null}
          {!opened && message.attachments.length > 0 ? (
            <ul className="flex flex-wrap gap-2 border-t border-line px-6 py-3" aria-label={t.attachment}>
              {message.attachments.map((part) => (
                <li key={part.blobId ?? part.partId} className="rounded-lg border border-line px-3 py-1.5">
                  <a
                    href={downloadPath(accountId, part.blobId ?? '', part.name ?? 'attachment', part.type)}
                    download={part.name ?? true}
                  >
                    {part.name ?? part.type}
                  </a>{' '}
                  <span className="text-muted">{fileSize(part.size, props.locale)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/**
 * Message reader: the whole conversation, each message expandable with its own sender warnings,
 * read receipt request, images, attachments and reply buttons. The toolbar acts on the open message.
 */
export function ReaderPane(props: ReaderPaneProps) {
  const { t, email, actions, categories } = props;
  const [thread, setThread] = useState<Email[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [source, setSource] = useState<Email | null>(null);
  const [datePicker, setDatePicker] = useState(false);
  const reader = props.reader;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setThread([]);
    reader.conversation(email.threadId).then(
      ({ value, offline: fromReplica }) => {
        if (cancelled) return;
        setThread(value);
        setOffline(fromReplica);
        setOpen(new Set([email.id, value[value.length - 1]?.id ?? email.id]));
        setLoading(false);
      },
      () => {
        if (!cancelled) setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [reader, email.id, email.threadId]);

  const current = thread.find((message) => message.id === email.id) ?? thread[thread.length - 1];
  const keywords = email.keywords;
  const today = localDate(props.now);
  const due = dueDates(keywords)[0];
  const shift = (days: number) => {
    const date = new Date(props.now);
    date.setDate(date.getDate() + days);
    return localDate(date);
  };

  const flagItems: MenuItem[] = [
    { id: 'today', label: t.followToday },
    { id: 'tomorrow', label: t.followTomorrow },
    { id: 'nextWeek', label: t.followNextWeek },
    { id: 'pick', label: t.followPick },
    { id: 'none', label: t.followNone, separatorBefore: true, disabled: !keywords['$flagged'] },
  ];
  const snoozeItems: MenuItem[] = snoozeChoices(props.now).map((choice) => ({
    id: choice.id,
    label: `${t[`snooze_${choice.id}` as MessageKey]} (${choice.at.toLocaleString(props.locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' })})`,
  }));
  const categoryItems: MenuItem[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    checked: Boolean(keywords[categoryKeyword(category.id)]),
    swatch: categoryColor(category),
  }));
  const moreItems: MenuItem[] = [
    { id: 'print', label: t.print, disabled: !props.online },
    { id: 'source', label: t.viewSource, disabled: !props.online },
    { id: 'eml', label: t.downloadEml, disabled: !props.online },
    { id: 'phishing', label: t.reportPhishing, separatorBefore: true },
    ...(actions.createTask ? [{ id: 'task', label: t.createTask, separatorBefore: true }] : []),
    ...(actions.createEvent ? [{ id: 'event', label: t.createEvent }] : []),
    ...(actions.createNote ? [{ id: 'note', label: t.createNote }] : []),
    ...(actions.assistant ? [{ id: 'assistant', label: t.assistant }] : []),
  ];

  function more(id: string) {
    if (id === 'print')
      window.open(
        `/api/render?account=${encodeURIComponent(props.accountId)}&email=${encodeURIComponent(email.id)}&print=1&lang=${props.locale.startsWith('en') ? 'en' : 'pl'}`,
        '_blank',
        'noopener',
      );
    else if (id === 'source' && current) setSource(current);
    else if (id === 'eml' && current) {
      const link = document.createElement('a');
      link.href = downloadPath(props.accountId, current.blobId, 'message.eml', 'message/rfc822');
      link.download = 'message.eml';
      link.click();
    } else if (id === 'task') actions.createTask?.();
    else if (id === 'event') actions.createEvent?.();
    else if (id === 'note') actions.createNote?.();
    else if (id === 'phishing') actions.reportPhishing();
    else if (id === 'assistant') actions.assistant?.(thread);
  }

  const button = 'rounded-lg px-3 py-1.5 hover:bg-hover disabled:opacity-50';
  const pinned = Boolean(keywords[PINNED_KEYWORD]);
  return (
    <article className="flex min-h-0 flex-1 flex-col bg-surface" aria-labelledby="nm-reader-subject">
      <div
        className="flex flex-wrap items-center gap-1 border-b border-line px-4 py-2"
        role="toolbar"
        aria-label={t.messageActions}
      >
        {props.onBack ? (
          <button type="button" className={button} onClick={props.onBack}>
            {t.back}
          </button>
        ) : null}
        <button
          type="button"
          className={button}
          disabled={!current}
          onClick={() => {
            if (current) actions.reply(current, false);
          }}
        >
          {t.reply}
        </button>
        <button
          type="button"
          className={button}
          disabled={!current}
          onClick={() => {
            if (current) actions.reply(current, true);
          }}
        >
          {t.replyAll}
        </button>
        <button
          type="button"
          className={button}
          disabled={!current}
          onClick={() => {
            if (current) actions.forward(current);
          }}
        >
          {t.forward}
        </button>
        <button type="button" className={button} onClick={actions.archive}>
          {t.archive}
        </button>
        <button type="button" className={button} onClick={actions.spam}>
          {t.spam}
        </button>
        <button type="button" className={button} onClick={actions.remove}>
          {t.delete}
        </button>
        <button
          type="button"
          className={button}
          aria-pressed={Boolean(keywords['$flagged'])}
          onClick={actions.toggleFlag}
        >
          {t.flag}
        </button>
        <MenuButton
          label={t.followUp}
          items={flagItems}
          onSelect={(id) => {
            if (id === 'pick') setDatePicker(true);
            else
              actions.setFollowUp(
                id === 'none' ? null : id === 'today' ? today : id === 'tomorrow' ? shift(1) : shift(7),
              );
          }}
        />
        <button type="button" className={button} aria-pressed={pinned} onClick={actions.togglePin}>
          {pinned ? t.unpin : t.pin}
        </button>
        <button type="button" className={button} onClick={actions.markUnread}>
          {t.markUnread}
        </button>
        {categories.length > 0 ? (
          <MenuButton label={t.categories} items={categoryItems} onSelect={actions.toggleCategory} />
        ) : null}
        <MenuButton
          label={t.snooze}
          items={snoozeItems}
          onSelect={(id) => {
            const choice = snoozeChoices(props.now).find((entry) => entry.id === id);
            if (choice) actions.snooze(choice.at);
          }}
        />
        <MenuButton label={t.more} items={moreItems} onSelect={more} />
      </div>
      {datePicker ? (
        <form
          className="flex items-center gap-2 border-b border-line px-4 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get('date');
            if (typeof value === 'string' && value) actions.setFollowUp(value);
            setDatePicker(false);
          }}
        >
          <label className="flex items-center gap-2">
            <span>{t.followDate}</span>
            <input
              type="date"
              name="date"
              min={today}
              required
              data-autofocus
              className="rounded-lg border border-line bg-canvas px-2 py-1"
            />
          </label>
          <button type="submit" className="rounded-lg px-3 py-1 font-semibold text-accent">
            {t.save}
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-1"
            onClick={() => {
              setDatePicker(false);
            }}
          >
            {t.cancel}
          </button>
        </form>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-col gap-2 px-6 pt-5 pb-3">
          <h1 id="nm-reader-subject" className="text-xl font-semibold">
            {email.subject || t.noSubject}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {categoriesOf(keywords, categories).map((category) => (
              <CategoryChip key={category.id} category={category} />
            ))}
            {due ? (
              <span className={due < today ? 'text-danger' : 'text-muted'}>
                {due < today ? t.followOverdue : t.followDue} {due}
              </span>
            ) : null}
          </div>
          {offline ? (
            <p role="status" className="rounded-lg bg-subtle px-3 py-2 text-muted">
              {t.readingOffline}
            </p>
          ) : null}
        </div>
        {loading ? (
          <p role="status" className="px-6 py-4 text-muted">
            {t.loading}
          </p>
        ) : null}
        {!loading && thread.length === 0 ? (
          <p role="alert" className="px-6 py-4 text-danger">
            {t.messageUnavailable}
          </p>
        ) : null}
        {thread.length > 1 ? (
          <p className="flex gap-3 px-6 pb-2">
            <button
              type="button"
              className="text-accent"
              onClick={() => {
                setOpen(new Set(thread.map((message) => message.id)));
              }}
            >
              {t.expandAll}
            </button>
            <button
              type="button"
              className="text-accent"
              onClick={() => {
                setOpen(new Set([email.id]));
              }}
            >
              {t.collapseAll}
            </button>
          </p>
        ) : null}
        {thread.map((message) => (
          <MessageView
            key={message.id}
            {...props}
            message={message}
            thread={thread}
            single={thread.length === 1}
            expanded={open.has(message.id)}
            onToggle={() => {
              setOpen((currentOpen) => {
                const next = new Set(currentOpen);
                if (next.has(message.id)) next.delete(message.id);
                else next.add(message.id);
                return next;
              });
            }}
          />
        ))}
      </div>
      {source ? (
        <SourceDialog
          t={t}
          url={downloadPath(props.accountId, source.blobId, 'message.eml', 'message/rfc822')}
          onClose={() => {
            setSource(null);
          }}
        />
      ) : null}
    </article>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
