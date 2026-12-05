// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/unified.tsx
// Responsibility:   Implements unified.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Chip,
  Dialog,
  Input,
  MessageList,
  type NativeTheme,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  describeError,
  type ExternalDetail,
  uiLabels,
  UNIFIED_START,
  UnifiedInbox,
  type UnifiedAction,
  type UnifiedCursor,
  type UnifiedEntry,
  type UnifiedPage,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { Screen } from '../../components/screen';
import { selectionLabels } from '../../components/selection-labels';
import { ConnectionNotice } from '../../components/connection-notice';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    bar: { gap: space[2], padding: space[3], borderBottomWidth: 1, borderBottomColor: color.border },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    problem: { padding: space[3], color: color.textDanger, fontFamily: theme.fontFamily },
    entry: {
      gap: 2,
      paddingHorizontal: space[4],
      paddingVertical: space[2],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
    },
    account: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    from: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    subject: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    unread: { fontWeight: fontWeight.bold },
    snippet: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
    text: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

/** The inboxes of all the person's mailboxes and accounts at other providers as one list. */
export default function UnifiedScreen() {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { ownAccount, externalAccounts, mailboxChoices, switchMailbox, revision } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const external = useLoad(() => externalAccounts.list().catch(() => []), [externalAccounts]);
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [page, setPage] = useState<{
    entries: UnifiedEntry[];
    failed: UnifiedPage['failed'];
    hasMore: boolean;
  } | null>(null);
  const cursor = useRef<UnifiedCursor>(UNIFIED_START);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState<{ entry: UnifiedEntry; detail: ExternalDetail } | null>(null);

  const inbox = useMemo(() => {
    if (external.status !== 'ready') return null;
    const own = ownAccount.mail.accountId;
    const choices = mailboxChoices.length > 0 ? mailboxChoices : [{ id: own, name: '', personal: true }];
    return new UnifiedInbox({
      jmap: choices.map((choice) => ({
        api: ownAccount.forMailbox(choice.id).mail,
        name: choice.personal ? t('shared.own') : choice.name,
      })),
      external: externalAccounts,
      externalAccounts: external.data,
    });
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
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    },
    [toast, t],
  );

  const load = useCallback(
    async (more: boolean) => {
      if (!inbox) return;
      setLoading(true);
      try {
        const result = await inbox.load(
          { accountIds: chosen, unreadOnly, search },
          more ? cursor.current : UNIFIED_START,
        );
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
  }, [load, revision]);

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggleSelected = (key: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };

  const actOn = async (entries: readonly UnifiedEntry[], action: UnifiedAction) => {
    if (!inbox || entries.length === 0) return;
    try {
      await inbox.act([...entries], action);
      toast.show({ title: t('tools.done'), tone: 'success' });
      void load(false);
    } catch (error) {
      fail(error);
    }
  };

  const open = async (entry: UnifiedEntry) => {
    try {
      if (entry.source === 'jmap') {
        if (entry.accountId === ownAccount.mail.accountId)
          router.push({ pathname: '/message/[id]', params: { id: entry.id } });
        else {
          switchMailbox(entry.accountId);
          router.navigate('/mail');
        }
      } else {
        const detail = await externalAccounts.message(entry.accountId, entry.folderId, entry.id);
        setOpened({ entry, detail });
        if (entry.unread)
          void inbox?.act([entry], 'mark-read').then(
            () => load(false),
            () => undefined,
          );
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

  if (external.status === 'loading' || !inbox)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );

  const needsSignIn = page?.failed.filter((problem) => problem.reason === 'auth') ?? [];

  return (
    <Screen>
      <ConnectionNotice />
      <View style={styles.bar}>
        <Input label={t('mail.search')} value={typed} onChangeText={setTyped} autoCapitalize="none" />
        <View style={styles.chips}>
          <Chip
            title={t('unified.unreadOnly')}
            selected={unreadOnly}
            onPress={() => {
              setUnreadOnly(!unreadOnly);
            }}
          />
          <Chip
            title={t('unified.all')}
            selected={chosen === null}
            onPress={() => {
              setChosen(null);
            }}
          />
          {accounts.map((account) => (
            <Chip
              key={account.id}
              title={account.name}
              selected={chosen === null || chosen.includes(account.id)}
              onPress={() => {
                toggleAccount(account.id);
              }}
            />
          ))}
        </View>
      </View>
      {page?.failed.length ? (
        <Text style={styles.problem} accessibilityRole="alert">
          {needsSignIn.length > 0
            ? t('unified.needsSignIn', { name: needsSignIn.map((problem) => problem.name).join(', ') })
            : t('unified.failed', { names: page.failed.map((problem) => problem.name).join(', ') })}
        </Text>
      ) : null}
      {!page ? (
        <LoadingState />
      ) : (
        <MessageList
          messages={page.entries.map((entry) => ({
            id: entry.key,
            sender: entry.from,
            subject: entry.subject,
            // The account the message belongs to leads the preview, so the combined list stays readable.
            preview: `${entry.account} · ${entry.snippet}`,
            dateLabel: translator.formatDate(entry.receivedAt, 'dateTime'),
            unread: entry.unread,
            flagged: entry.flagged,
            hasAttachment: entry.hasAttachments,
          }))}
          labels={uiLabels(translator).messageList}
          refreshing={loading}
          onRefresh={() => {
            void load(false);
          }}
          onEndReached={() => {
            if (page.hasMore && !loading) void load(true);
          }}
          onOpen={(key) => {
            const entry = page.entries.find((candidate) => candidate.key === key);
            if (entry) void open(entry);
          }}
          selection={{
            selectedIds: selected,
            onToggle: toggleSelected,
            onClear: () => {
              setSelected(new Set());
            },
            actions: [
              { id: 'mark-read', label: t('mail.markRead') },
              { id: 'mark-unread', label: t('mail.markUnread') },
              { id: 'archive', label: t('actions.archive') },
              { id: 'trash', label: t('actions.delete'), tone: 'danger' },
            ],
            onAction: (actionId, keys) => {
              const entries = page.entries.filter((candidate) => keys.includes(candidate.key));
              setSelected(new Set());
              void actOn(entries, actionId as UnifiedAction);
            },
            labels: selectionLabels(translator),
          }}
        />
      )}
      <Dialog
        visible={opened !== null}
        onClose={() => {
          setOpened(null);
        }}
        title={opened?.entry.subject || t('mail.noSubject')}
        closeLabel={t('actions.close')}
      >
        <Text style={styles.text}>{opened?.detail.text}</Text>
      </Dialog>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
