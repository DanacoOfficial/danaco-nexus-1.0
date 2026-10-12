import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  Reader,
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
} from '@nexus-mail/design-system/web';
import {
  type AttachmentView,
  displayName,
  describeError,
  safeFileName,
  toMessageView,
  type MessageView,
  type OpenedContent,
  viewOfOpened,
} from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { useLoad } from '@nexus-mail/client-core/react';
import { cryptoService } from '../../crypto.js';
import { tauriShell } from '../../shell.js';
import { ProtectedBanner } from './protected-banner.js';
import { InvitationCard } from '../invitation-card/invitation-card.js';
import { MessageFrame } from '../message-frame/message-frame.js';
import { FailureView, LoadingView } from '../state-views.js';
import './reader-pane.css';

/** Largest part of the source shown in the window; the whole message is available as an `.eml` file. */
const SOURCE_LIMIT = 200_000;

export type ReaderAction = 'archive' | 'delete' | 'spam' | 'star' | 'unstar' | 'unread';

export interface ReaderPaneProps {
  selected: Pick<Email, 'id' | 'threadId'> | null;
  dark: boolean;
  onAction: (action: ReaderAction, view: MessageView) => void;
  onSeen: (id: string) => void;
  onReply: (id: string, all: boolean) => void;
  onForward: (id: string) => void;
  onAssistant: (view: MessageView) => void;
  /** Saves the message as a note linked back to it. */
  onNote?: (view: MessageView) => void;
  onProblem: (message: string) => void;
  /** Snoozing, categories and follow-up of the message that is open. */
  tools?: ReactNode;
}

export function ReaderPane(props: ReaderPaneProps) {
  const { selected } = props;
  const { translator } = useApp();
  if (!selected) {
    return (
      <div className="reader-pane reader-pane-empty">
        <EmptyState title={translator.t('mail.list')} description={translator.t('mail.emptyDescription')} />
      </div>
    );
  }
  return <Conversation key={selected.id} {...props} selected={selected} />;
}

function Conversation({
  selected,
  dark,
  onAction,
  onSeen,
  onReply,
  onForward,
  onAssistant,
  onNote,
  onProblem,
  tools,
}: ReaderPaneProps & { selected: Pick<Email, 'id' | 'threadId'> }) {
  const { account, ownAccount, replica, translator, mailRevision, identities } = useApp();
  const t = translator.t;
  const [source, setSource] = useState<string | null>(null);
  const [receiptDone, setReceiptDone] = useState<ReadonlySet<string>>(new Set());
  const loaded = useLoad(
    () => replica.repository.conversation(selected.threadId),
    [replica, selected.threadId, mailRevision],
  );
  const [openId, setOpenId] = useState(selected.id);
  const [allowed, setAllowed] = useState<ReadonlySet<string>>(new Set());
  const [blocked, setBlocked] = useState(0);

  const views = useMemo(() => (loaded.status === 'ready' ? loaded.data.map(toMessageView) : []), [loaded]);
  const stored = views.find((entry) => entry.id === openId) ?? views.at(-1);
  // Content opened on this device (decrypted, signature checked) lives only here, per message, while the pane is open.
  const [openedContent, setOpenedContent] = useState<ReadonlyMap<string, OpenedContent>>(new Map());
  const storedOpened = stored ? openedContent.get(stored.id) : undefined;
  const shown = useMemo(
    () => (stored && storedOpened ? viewOfOpened(stored, storedOpened) : null),
    [stored, storedOpened],
  );
  const view = shown?.view ?? stored;

  // A key the sender offers in the Autocrypt header is kept for answering encrypted (ADR-0096).
  useEffect(() => {
    if (stored?.autocrypt) {
      void cryptoService(ownAccount)
        .noteAutocrypt(stored.autocrypt, stored.from?.email ?? null)
        .catch(() => undefined);
    }
  }, [ownAccount, stored]);

  useEffect(() => {
    if (view && !view.keywords['$seen']) onSeen(view.id);
  }, [view, onSeen]);

  const download = useCallback(
    async (attachment: AttachmentView) => {
      const inMemory = shown?.bytesOf(attachment.blobId);
      if (inMemory) return inMemory;
      const response = await account.client.download(
        account.mail.accountId,
        attachment.blobId,
        attachment.name,
        attachment.type,
      );
      return new Uint8Array(await response.arrayBuffer());
    },
    [account, shown],
  );

  const save = useCallback(
    async (blobId: string) => {
      const attachment = view?.attachments.find((entry) => entry.blobId === blobId);
      if (!attachment) return;
      try {
        const saved = await tauriShell.saveFile(
          safeFileName(attachment.name),
          await download(attachment),
          true,
        );
        if (saved) onProblem(t('mail.attachmentSaved', { name: attachment.name }));
      } catch (error) {
        const problem = describeError(error);
        onProblem(
          t(problem.key === 'errors.generic' ? 'errors.attachmentFailed' : problem.key, problem.params),
        );
      }
    },
    [view, download, onProblem, t],
  );

  const onBlocked = useCallback((count: number) => {
    setBlocked(count);
  }, []);

  const rawMessage = useCallback(async (): Promise<Uint8Array | null> => {
    if (!view || view.blobId === '') return null;
    const response = await account.client.download(
      account.mail.accountId,
      view.blobId,
      'message.eml',
      'message/rfc822',
    );
    return new Uint8Array(await response.arrayBuffer());
  }, [account, view]);

  const showSource = useCallback(async () => {
    try {
      const bytes = await rawMessage();
      if (!bytes) return;
      const text = new TextDecoder().decode(bytes.subarray(0, SOURCE_LIMIT));
      setSource(bytes.length > SOURCE_LIMIT ? `${text}\n\n${t('mail.sourceTruncated')}` : text);
    } catch (error) {
      const problem = describeError(error);
      onProblem(t(problem.key, problem.params));
    }
  }, [rawMessage, onProblem, t]);

  const saveEml = useCallback(async () => {
    try {
      const bytes = await rawMessage();
      if (!bytes || !view) return;
      const name = `${safeFileName(view.subject ?? t('mail.noSubject'))}.eml`;
      const saved = await tauriShell.saveFile(name, bytes, false);
      if (saved) onProblem(t('mail.emlSaved', { name }));
    } catch (error) {
      const problem = describeError(error);
      onProblem(t(problem.key, problem.params));
    }
  }, [rawMessage, view, onProblem, t]);

  const sendReceipt = useCallback(async () => {
    if (!view) return;
    try {
      const mine = new Set([...view.to, ...view.cc].map((address) => address.email.toLowerCase()));
      const identity = identities.find((entry) => mine.has(entry.email.toLowerCase())) ?? identities[0];
      if (!identity) return;
      await account.mail.sendReadReceipt(
        view.id,
        identity.id,
        t('mail.receiptSubject'),
        t('mail.receiptText'),
      );
      await replica.repository.change({ update: { [view.id]: { 'keywords/$mdnsent': true } }, destroy: [] });
      setReceiptDone((current) => new Set(current).add(view.id));
      onProblem(t('mail.receiptSent'));
    } catch (error) {
      const problem = describeError(error);
      onProblem(t(problem.key, problem.params));
    }
  }, [account, identities, replica, view, onProblem, t]);

  if (loaded.status === 'loading')
    return (
      <div className="reader-pane">
        <LoadingView />
      </div>
    );
  if (loaded.status === 'failed')
    return (
      <div className="reader-pane">
        <FailureView error={loaded.error} onRetry={loaded.reload} />
      </div>
    );
  if (!view)
    return (
      <div className="reader-pane reader-pane-empty">
        <EmptyState title={t('errors.notFound')} />
      </div>
    );

  const remote = allowed.has(view.id);
  const starred = view.keywords['$flagged'] === true;
  const people = (list: MessageView['to']) =>
    list.map((address) => ({ name: address.name, email: address.email }));

  return (
    <div className="reader-pane">
      {views.length > 1 ? (
        <div
          className="reader-pane-thread"
          role="group"
          aria-label={t('mail.threadCount', { count: views.length })}
        >
          {views.map((entry) => (
            <Chip
              key={entry.id}
              selected={entry.id === view.id}
              onSelectedChange={() => {
                setOpenId(entry.id);
              }}
            >
              {displayName(entry.from) || t('mail.noSubject')}
            </Chip>
          ))}
        </div>
      ) : null}
      {tools}
      {stored ? (
        <ProtectedBanner
          view={stored}
          opened={storedOpened ?? null}
          onOpened={(content) => {
            setOpenedContent((current) => new Map(current).set(stored.id, content));
          }}
        />
      ) : null}
      {view.senderWarnings.length > 0 ? (
        <div role="alert" className="reader-pane-warning">
          <strong>{t('mail.warn.title')}</strong>
          <ul>
            {view.senderWarnings.map((warning) => (
              <li key={warning}>{t(`mail.warn.${warning}`)}</li>
            ))}
          </ul>
          <Button
            size="sm"
            onClick={() => {
              onAction('spam', view);
              onProblem(t('mail.phishingReported'));
            }}
          >
            {t('mail.reportPhishing')}
          </Button>
        </div>
      ) : null}
      {view.importance !== null ? (
        <p
          className={
            view.importance === 'high'
              ? 'reader-pane-importance reader-pane-importance-high'
              : 'reader-pane-importance'
          }
        >
          {view.importance === 'high' ? t('mail.importanceHigh') : t('mail.importanceLow')}
        </p>
      ) : null}
      {view.receiptRequested && !receiptDone.has(view.id) ? (
        <p className="reader-pane-receipt" role="status">
          {t('mail.receiptAsk')}{' '}
          <Button size="sm" onClick={() => void sendReceipt()}>
            {t('mail.receiptSend')}
          </Button>{' '}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setReceiptDone((current) => new Set(current).add(view.id));
            }}
          >
            {t('mail.receiptSkip')}
          </Button>
        </p>
      ) : null}
      <InvitationCard view={view} download={download} />
      <Reader
        subject={view.subject}
        from={view.from ?? { name: null, email: '' }}
        recipients={people([...view.to, ...view.cc])}
        dateLabel={translator.formatDate(view.sentAt ?? view.receivedAt, 'dateTime')}
        dateTime={view.sentAt ?? view.receivedAt}
        labels={{ noSubject: t('mail.noSubject'), to: t('mail.to'), attachments: t('mail.attachments') }}
        attachments={view.attachments.map((attachment) => ({
          id: attachment.blobId,
          name: attachment.name,
          sizeLabel: translator.formatBytes(attachment.size),
        }))}
        onOpenAttachment={(id) => void save(id)}
        actions={
          <Toolbar label={t('mail.moreActions')}>
            <ToolbarButton
              onClick={() => {
                onReply(view.id, false);
              }}
            >
              {t('actions.reply')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onReply(view.id, true);
              }}
            >
              {t('actions.replyAll')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onForward(view.id);
              }}
            >
              {t('actions.forward')}
            </ToolbarButton>
            <ToolbarSeparator />
            <ToolbarButton
              onClick={() => {
                onAction('archive', view);
              }}
            >
              {t('actions.archive')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onAction('delete', view);
              }}
            >
              {t('actions.delete')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onAction('spam', view);
              }}
            >
              {t('mail.reportSpam')}
            </ToolbarButton>
            {onNote ? (
              <ToolbarButton
                onClick={() => {
                  onNote(view);
                }}
              >
                {t('notes.fromMessage')}
              </ToolbarButton>
            ) : null}
            <ToolbarSeparator />
            <ToolbarButton
              onClick={() => {
                window.print();
              }}
            >
              {t('mail.print')}
            </ToolbarButton>
            <ToolbarButton
              disabled={view.blobId === ''}
              onClick={() => {
                void showSource();
              }}
            >
              {t('mail.viewSource')}
            </ToolbarButton>
            <ToolbarButton
              disabled={view.blobId === ''}
              onClick={() => {
                void saveEml();
              }}
            >
              {t('mail.saveEml')}
            </ToolbarButton>
            <ToolbarSeparator />
            <ToolbarButton
              onClick={() => {
                onAction(starred ? 'unstar' : 'star', view);
              }}
            >
              {starred ? t('mail.unstar') : t('mail.star')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onAction('unread', view);
              }}
            >
              {t('mail.markUnread')}
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                onAssistant(view);
              }}
            >
              {t('assistant.ask')}
            </ToolbarButton>
          </Toolbar>
        }
        {...(blocked > 0 && !remote
          ? {
              notice: (
                <span className="reader-pane-notice">
                  {t('mail.remoteContentBlocked')}{' '}
                  <Button
                    size="sm"
                    onClick={() => {
                      setAllowed((current) => new Set(current).add(view.id));
                    }}
                  >
                    {t('mail.showImages')}
                  </Button>
                </span>
              ),
            }
          : {})}
      >
        <MessageFrame
          view={view}
          title={view.subject ?? t('mail.noSubject')}
          allowRemote={remote}
          dark={dark}
          download={download}
          onBlocked={onBlocked}
        />
      </Reader>
      <Dialog
        open={source !== null}
        onClose={() => {
          setSource(null);
        }}
        title={t('mail.sourceTitle')}
        closeLabel={t('actions.close')}
      >
        <pre className="reader-pane-source">{source}</pre>
      </Dialog>
    </div>
  );
}
