import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Button, Chip, type NativeTheme, useStyles, useToast } from '@nexus-mail/design-system/native-ui';
import {
  type AttachmentView,
  bulkChange,
  describeError,
  displayName,
  ensureSnoozedFolder,
  type HumanError,
  inlineImageSources,
  type MessageView,
  snoozeChange,
  toMessageView,
} from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { MessageTools } from '../../components/message-tools';
import { FailureState, LoadingState, OfflineBanner } from '../../components/states';
import { Screen } from '../../components/screen';
import { MessageBody } from '../../reader/message-body';
import { useSanitizer } from '../../reader/sanitizer-host';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';
import { saveToCache } from '../../share/files';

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
    chips: { flexDirection: 'row', gap: space[2], padding: space[3] },
    actions: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[3], paddingBottom: space[2] },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      padding: space[3],
      backgroundColor: color.warningSubtle,
    },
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
  const { repository, account, mailboxes, online, refresh } = useAccount();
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

  const view = views?.find((entry) => entry.id === openId) ?? views?.at(-1);

  const download = useCallback(
    async (attachment: AttachmentView) => {
      const response = await account.client.download(
        account.mail.accountId,
        attachment.blobId,
        attachment.name,
        attachment.type,
      );
      return new Uint8Array(await response.arrayBuffer());
    },
    [account],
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
        html && online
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
        setFrame({ id: view.id, remote, document: result.document, blocked: result.blockedRemote });
      }
    })();
    return () => {
      current = false;
    };
  }, [view, allowed, themeName, sanitize, online, download, repository, refresh]);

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
        <Button
          title={starred ? t('mail.unstar') : t('mail.star')}
          size="sm"
          onPress={() => void act(starred ? 'unstar' : 'star')}
        />
        <Button title={t('mail.markUnread')} size="sm" onPress={() => void act('unread')} />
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
              disabled={!online}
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
    </Screen>
  );
}
