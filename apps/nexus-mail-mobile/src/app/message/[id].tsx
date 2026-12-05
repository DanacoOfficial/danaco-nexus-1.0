// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/message/[id].tsx
// Responsibility:   Implements [id].
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Button, Chip, Dialog, type NativeTheme, useStyles, useToast } from '@nexus-mail/design-system/native-ui';
import {
  type AttachmentView,
  bulkChange,
  calendarZone,
  createEventFromMessage,
  createTaskFromMessage,
  describeError,
  displayName,
  embedRemoteImages,
  ensureSnoozedFolder,
  type HumanError,
  inlineImageSources,
  type MessageView,
  type OpenedContent,
  phishingReport,
  plannerCalendar,
  receiptAction,
  safeFileName,
  snoozeChange,
  sourceText,
  toMessageView,
  viewOfOpened,
} from '@nexus-mail/client-core';
import { noteFromMessage } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { InvitationCard } from '../../components/invitation-card';
import { MessageTools } from '../../components/message-tools';
import { ProtectedBanner } from '../../components/protected-banner';
import { cryptoService } from '../../runtime/crypto';
import { FailureState, LoadingState, OfflineBanner } from '../../components/states';
import { Screen } from '../../components/screen';
import { MessageBody } from '../../reader/message-body';
import { useSanitizer } from '../../reader/sanitizer-host';
import { useAccount } from '../../runtime/account-provider';
import { serverProxy } from '../../runtime/auth';
import { useUi } from '../../runtime/ui-context';
import { saveToCache } from '../../share/files';
import { hand } from '../../share/pending-compose';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    head: { gap: space[1], padding: space[4], borderBottomWidth: 1, borderBottomColor: color.border },
    subject: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
    },
    meta: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    from: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    source: { maxHeight: 420 },
    sourceText: { color: color.text, fontFamily: 'monospace', fontSize: fontSize.xs },
    chips: { flexDirection: 'row', gap: space[2], padding: space[3] },
    actions: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[3], paddingBottom: space[2] },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      padding: space[3],
      backgroundColor: color.warningSubtle,
    },
    warning: {
      gap: space[2],
      alignItems: 'flex-start',
      margin: space[3],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.textDanger,
      borderRadius: theme.radius.md,
    },
    warningTitle: {
      color: color.textDanger,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.bold,
    },
    warningText: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    noticeText: { flex: 1, color: color.textWarning, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    body: { flex: 1 },
    attachments: { gap: space[2], padding: space[3], borderTopWidth: 1, borderTopColor: color.border },
    attachment: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      minHeight: theme.control.lg,
      paddingHorizontal: space[3],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: theme.radius.md,
      backgroundColor: color.raised,
    },
    attachmentName: { flex: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

export default function MessageScreen() {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const sanitize = useSanitizer();
  const { translator, themeName } = useUi();
  const t = translator.t;
  const { repository, account, ownAccount, mailboxes, online, refresh, identities, collaboration, userSettings } =
    useAccount();
  const [receiptDone, setReceiptDone] = useState<ReadonlySet<string>>(new Set());
  // Messages whose receipt the app already tried to send on its own (the policy "always"), and those where that failed.
  const autoSent = useRef(new Set<string>());
  const [autoFailed, setAutoFailed] = useState<ReadonlySet<string>>(new Set());
  const { id, threadId } = useLocalSearchParams<{ id: string; threadId?: string }>();
  const [views, setViews] = useState<MessageView[] | null>(null);
  const [error, setError] = useState<HumanError | null>(null);
  const [openId, setOpenId] = useState(id);
  const [allowed, setAllowed] = useState<ReadonlySet<string>>(new Set());
  const [frame, setFrame] = useState<{
    id: string;
    remote: boolean;
    document: string;
    blocked: number;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [source, setSource] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    const load = threadId
      ? repository.conversation(threadId)
      : repository.message(id).then((email) => (email ? [email] : ([] as Email[])));
    load.then(
      (emails) => {
        if (!current) return;
        setError(null);
        setViews(emails.map(toMessageView));
      },
      (failure: unknown) => {
        if (!current) return;
        const human = describeError(failure);
        setError(
          human.key === 'errors.network' ? { key: 'mail.notCached', retry: true, signIn: false } : human,
        );
      },
    );
    return () => {
      current = false;
    };
  }, [repository, id, threadId, attempt]);

  const stored = views?.find((entry) => entry.id === openId) ?? views?.at(-1);
  // Content opened on this phone (decrypted, signature checked) lives only on this screen, per message.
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

  useEffect(() => {
    if (!view) return;
    if (!view.keywords['$seen']) {
      void repository.change({ update: { [view.id]: { 'keywords/$seen': true } }, destroy: [] }).then(
        () => refresh(),
        () => undefined,
      );
    }
    let current = true;
    const isCurrent = () => current;
    const remote = allowed.has(view.id);
    void (async () => {
      const html = view.html;
      const inline =
        html && (online || shown)
          ? await inlineImageSources(view, html, download).catch(() => new Map<string, string>())
          : new Map<string, string>();
      const result = await sanitize({
        html: html ?? '',
        allowRemote: remote,
        scheme: themeName === 'light' ? 'light' : 'dark',
        inline: Object.fromEntries(inline),
      }).catch(() => null);
      if (!isCurrent()) return;
      if (html === null || result === null) {
        const escaped = view.text.replace(/[&<>"']/g, (character) => `&#${String(character.charCodeAt(0))};`);
        const plain = await sanitize({
          html: `<div style="white-space:pre-wrap">${escaped}</div>`,
          allowRemote: false,
          scheme: themeName === 'light' ? 'light' : 'dark',
          inline: {},
        }).catch(() => null);
        setFrame({ id: view.id, remote, document: plain?.document ?? '', blocked: 0 });
      } else {
        // The images the person allowed are fetched by the server and embedded: no request reaches the sender.
        const embedded = remote
          ? await embedRemoteImages(result.document, (address) => serverProxy.image(address))
          : { document: result.document, dropped: 0 };
        if (!isCurrent()) return;
        setFrame({ id: view.id, remote, document: embedded.document, blocked: result.blockedRemote });
      }
    })();
    return () => {
      current = false;
    };
  }, [view, shown, allowed, themeName, sanitize, online, download, repository, refresh]);

  const people = useMemo(
    () => (view ? [...view.to, ...view.cc].map((address) => displayName(address)).join(', ') : ''),
    [view],
  );

  const act = useCallback(
    async (action: 'archive' | 'delete' | 'spam' | 'star' | 'unstar' | 'unread') => {
      if (!view) return;
      const change = bulkChange(action, [{ id: view.id, mailboxIds: view.mailboxIds }], mailboxes);
      if (!change) return;
      try {
        await repository.change(change);
        void refresh();
        if (action === 'archive' || action === 'delete' || action === 'spam' || action === 'unread')
          router.back();
        else
          setViews(
            (current) =>
              current?.map((entry) =>
                entry.id === view.id
                  ? {
                      ...entry,
                      keywords:
                        action === 'star'
                          ? { ...entry.keywords, $flagged: true }
                          : Object.fromEntries(
                              Object.entries(entry.keywords).filter(([key]) => key !== '$flagged'),
                            ),
                    }
                  : entry,
              ) ?? null,
          );
      } catch (failure) {
        const human = describeError(failure);
        toast.show({ title: t(human.key, human.params), tone: 'danger' });
      }
    },
    [view, mailboxes, repository, refresh, router, toast, t],
  );

  const open = async (attachment: AttachmentView) => {
    try {
      const uri = saveToCache(attachment.name, await download(attachment));
      await Sharing.shareAsync(uri, { mimeType: attachment.type, dialogTitle: attachment.name });
    } catch {
      toast.show({ title: t('errors.attachmentFailed'), tone: 'danger' });
    }
  };

  const sendReceipt = async (): Promise<boolean> => {
    if (!view) return false;
    try {
      const mine = new Set([...view.to, ...view.cc].map((address) => address.email.toLowerCase()));
      const identity = identities.find((entry) => mine.has(entry.email.toLowerCase())) ?? identities[0];
      if (!identity) return false;
      await account.mail.sendReadReceipt(
        view.id,
        identity.id,
        t('mail.receiptSubject'),
        t('mail.receiptText'),
      );
      await repository.change({ update: { [view.id]: { 'keywords/$mdnsent': true } }, destroy: [] });
      setReceiptDone((current) => new Set(current).add(view.id));
      toast.show({ title: t('mail.receiptSent'), tone: 'success' });
      return true;
    } catch (failure) {
      const human = describeError(failure);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
      return false;
    }
  };

  const wanted = view ? receiptAction(userSettings.receiptPolicy, view) : 'none';
  const receiptStep = view && wanted === 'send' && autoFailed.has(view.id) ? 'ask' : wanted;
  useEffect(() => {
    if (!view || receiptStep !== 'send' || receiptDone.has(view.id) || autoSent.current.has(view.id)) return;
    autoSent.current.add(view.id);
    const messageId = view.id;
    void sendReceipt().then((sent) => {
      if (!sent) setAutoFailed((current) => new Set(current).add(messageId));
    });
    // `sendReceipt` is rebuilt on every render; the guard above makes the call happen once per message.
  }, [view, receiptStep, receiptDone]);

  /** A task or an hour-long event named after the message, in the default calendar (works from the copy without a connection). */
  const createFromMessage = async (kind: 'task' | 'event') => {
    const planner = collaboration.planner;
    if (!view || !planner) return;
    try {
      const calendar = plannerCalendar(planner);
      const subject = view.subject ?? t('mail.noSubject');
      const zone = calendarZone(userSettings, Intl.DateTimeFormat().resolvedOptions().timeZone);
      if (kind === 'task') await createTaskFromMessage(calendar, subject, zone);
      else await createEventFromMessage(calendar, subject, new Date(), zone);
      toast.show({ title: t(kind === 'task' ? 'mail.taskCreated' : 'mail.eventCreated'), tone: 'success' });
    } catch {
      toast.show({ title: t('mail.itemFailed'), tone: 'danger' });
    }
  };

  /** The message goes to spam and, when the person gave an address, a report with the message attached is written. */
  const reportPhishing = async () => {
    if (!view) return;
    const report = phishingReport(view, userSettings.phishingReportAddress, t('mail.phishingReportSubject'));
    // Moving the message to spam leaves this screen; the report opens after that, or the screen would close it again.
    await act('spam');
    if (report?.kind === 'fields') {
      hand(report.fields);
      router.push('/compose');
    } else toast.show({ title: t('mail.phishingReported'), tone: 'success' });
  };

  const saveAsNote = () => {
    if (!view) return;
    const made = noteFromMessage(
      { subject: view.subject, messageId: view.messageId, from: view.from ? [view.from] : null },
      view.text,
    );
    collaboration.notes.create({ title: made.title, html: made.html, tags: [] }, null, made.links).then(
      () => {
        toast.show({ title: t('notes.created'), tone: 'success' });
      },
      () => {
        toast.show({ title: t('notes.saveFailed'), tone: 'danger' });
      },
    );
  };

  const showSource = async () => {
    if (!view || view.blobId === '') return;
    try {
      const response = await account.client.download(
        account.mail.accountId,
        view.blobId,
        'message.eml',
        'message/rfc822',
      );
      setSource(sourceText(new Uint8Array(await response.arrayBuffer()), t('mail.sourceTruncated')));
    } catch (failure) {
      const human = describeError(failure);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    }
  };

  /** The system print dialog gets the same document the frame shows: no remote content, only what was opened. */
  const printMessage = async () => {
    if (!frame || frame.id !== view?.id) return;
    try {
      await Print.printAsync({ html: frame.document });
    } catch {
      toast.show({ title: t('mail.printFailed'), tone: 'danger' });
    }
  };

  const shareEml = async () => {
    if (!view || view.blobId === '') return;
    try {
      const response = await account.client.download(
        account.mail.accountId,
        view.blobId,
        'message.eml',
        'message/rfc822',
      );
      const name = `${safeFileName(view.subject ?? t('mail.noSubject'))}.eml`;
      const uri = saveToCache(name, new Uint8Array(await response.arrayBuffer()));
      await Sharing.shareAsync(uri, { mimeType: 'message/rfc822', dialogTitle: name });
    } catch {
      toast.show({ title: t('errors.attachmentFailed'), tone: 'danger' });
    }
  };

  if (error) {
    return (
      <Screen>
        <FailureState
          error={error}
          onRetry={() => {
            setAttempt((value) => value + 1);
          }}
        />
      </Screen>
    );
  }
  if (!view) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  const starred = view.keywords['$flagged'] === true;
  return (
    <Screen>
      {!online ? <OfflineBanner /> : null}
      <View style={styles.head}>
        <Text style={styles.subject} accessibilityRole="header">
          {view.subject?.trim() || t('mail.noSubject')}
        </Text>
        <Text style={styles.from}>{displayName(view.from)}</Text>
        <Text style={styles.meta}>{`${t('mail.to')}: ${people}`}</Text>
        <Text style={styles.meta}>{translator.formatDate(view.sentAt ?? view.receivedAt, 'dateTime')}</Text>
      </View>
      {views && views.length > 1 ? (
        <ScrollView
          horizontal
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.chips}
          accessibilityLabel={t('mail.threadCount', { count: views.length })}
        >
          {views.map((entry) => (
            <Chip
              key={entry.id}
              title={displayName(entry.from) || t('mail.noSubject')}
              selected={entry.id === view.id}
              onPress={() => {
                setOpenId(entry.id);
              }}
            />
          ))}
        </ScrollView>
      ) : null}
      {view.senderWarnings.length > 0 ? (
        <View style={styles.warning} accessibilityRole="alert">
          <Text style={styles.warningTitle}>{t('mail.warn.title')}</Text>
          {view.senderWarnings.map((warning) => (
            <Text key={warning} style={styles.warningText}>{`• ${t(`mail.warn.${warning}`)}`}</Text>
          ))}
          <Button title={t('mail.reportPhishing')} size="sm" onPress={() => void reportPhishing()} />
        </View>
      ) : null}
      {stored ? (
        <ProtectedBanner
          view={stored}
          service={cryptoService(ownAccount)}
          mail={account.mail}
          index={repository.protectedIndex}
          translator={translator}
          opened={storedOpened ?? null}
          onOpened={(content) => {
            setOpenedContent((current) => new Map(current).set(stored.id, content));
          }}
        />
      ) : null}
      <InvitationCard view={view} download={download} />
      {view.importance !== null ? (
        <Text style={styles.meta}>
          {view.importance === 'high' ? t('mail.importanceHigh') : t('mail.importanceLow')}
        </Text>
      ) : null}
      {receiptStep === 'ask' && !receiptDone.has(view.id) ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{t('mail.receiptAsk')}</Text>
          <Button title={t('mail.receiptSend')} size="sm" onPress={() => void sendReceipt()} />
          <Button
            title={t('mail.receiptSkip')}
            size="sm"
            onPress={() => {
              setReceiptDone((current) => new Set(current).add(view.id));
            }}
          />
        </View>
      ) : null}
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.actions}>
        <Button
          title={t('actions.reply')}
          size="sm"
          onPress={() => {
            router.push({ pathname: '/compose', params: { reply: view.id } });
          }}
        />
        <Button
          title={t('actions.replyAll')}
          size="sm"
          onPress={() => {
            router.push({ pathname: '/compose', params: { reply: view.id, all: '1' } });
          }}
        />
        <Button
          title={t('actions.forward')}
          size="sm"
          onPress={() => {
            router.push({ pathname: '/compose', params: { forward: view.id } });
          }}
        />
        <Button title={t('actions.archive')} size="sm" onPress={() => void act('archive')} />
        <Button title={t('actions.delete')} size="sm" variant="danger" onPress={() => void act('delete')} />
        <Button title={t('mail.reportSpam')} size="sm" onPress={() => void act('spam')} />
        <Button title={t('mail.reportPhishing')} size="sm" onPress={() => void reportPhishing()} />
        <Button
          title={starred ? t('mail.unstar') : t('mail.star')}
          size="sm"
          onPress={() => void act(starred ? 'unstar' : 'star')}
        />
        <Button title={t('mail.markUnread')} size="sm" onPress={() => void act('unread')} />
        <Button title={t('mail.saveEml')} size="sm" onPress={() => void shareEml()} />
        <Button title={t('mail.viewSource')} size="sm" onPress={() => void showSource()} />
        <Button title={t('mail.print')} size="sm" onPress={() => void printMessage()} />
        {collaboration.planner ? (
          <>
            <Button title={t('mail.createTask')} size="sm" onPress={() => void createFromMessage('task')} />
            <Button title={t('mail.createEvent')} size="sm" onPress={() => void createFromMessage('event')} />
          </>
        ) : null}
        <Button title={t('notes.fromMessage')} size="sm" onPress={saveAsNote} />
        <Button
          title={t('assistant.ask')}
          size="sm"
          onPress={() => {
            router.push({ pathname: '/assistant', params: { id: view.id } });
          }}
        />
      </ScrollView>
      <MessageTools
        targets={[view]}
        onChange={(change) => {
          void repository.change(change).then(
            () => {
              toast.show({ title: t('tools.done'), tone: 'success' });
              void refresh();
              setAttempt((value) => value + 1);
            },
            (failure: unknown) => {
              const human = describeError(failure);
              toast.show({ title: t(human.key, human.params), tone: 'danger' });
            },
          );
        }}
        onSnooze={(at) => {
          void (async () => {
            try {
              const folder = await ensureSnoozedFolder(account.mail, mailboxes);
              await repository.change(snoozeChange([view], folder, at));
              toast.show({
                title: t('tools.snoozed', { time: translator.formatDate(at.toISOString(), 'dateTime') }),
                tone: 'success',
              });
              void refresh();
              router.back();
            } catch (failure) {
              const human = describeError(failure);
              toast.show({ title: t(human.key, human.params), tone: 'danger' });
            }
          })();
        }}
      />
      {frame && frame.id === view.id && frame.blocked > 0 && !frame.remote ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{t('mail.remoteContentBlocked')}</Text>
          <Button
            title={t('mail.showImages')}
            size="sm"
            onPress={() => {
              setAllowed((current) => new Set(current).add(view.id));
            }}
          />
        </View>
      ) : null}
      <View style={styles.body}>
        {frame && frame.id === view.id ? (
          <MessageBody
            document={frame.document}
            title={view.subject ?? t('mail.noSubject')}
            confirm={{
              title: (address) => t('mail.openLinkTitle', { address }),
              open: t('mail.openLink'),
              cancel: t('actions.cancel'),
            }}
          />
        ) : (
          <LoadingState />
        )}
      </View>
      {view.attachments.length > 0 ? (
        <View style={styles.attachments}>
          <Text style={styles.meta} accessibilityRole="header">
            {t('mail.attachments')}
          </Text>
          {view.attachments.map((attachment) => (
            <Pressable
              key={attachment.blobId}
              accessibilityRole="button"
              accessibilityLabel={`${attachment.name}, ${translator.formatBytes(attachment.size)}, ${t('mail.attachmentShare')}`}
              disabled={!online && !attachment.blobId.startsWith('opened:')}
              onPress={() => void open(attachment)}
              style={styles.attachment}
            >
              <Text style={styles.attachmentName} numberOfLines={1}>
                {attachment.name}
              </Text>
              <Text style={styles.meta}>{translator.formatBytes(attachment.size)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Dialog
        visible={source !== null}
        onClose={() => {
          setSource(null);
        }}
        title={t('mail.sourceTitle')}
        closeLabel={t('actions.close')}
      >
        <ScrollView style={styles.source} accessibilityLabel={t('mail.sourceTitle')}>
          <Text selectable style={styles.sourceText}>
            {source ?? ''}
          </Text>
        </ScrollView>
      </Dialog>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
