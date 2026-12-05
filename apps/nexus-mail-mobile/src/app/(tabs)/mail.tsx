// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/mail.tsx
// Responsibility:   Implements mail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Button,
  EmptyState,
  Input,
  MessageList,
  type NativeTheme,
  Sheet,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  bulkChange,
  bulkNotice,
  type BulkAction,
  describeError,
  displayName,
  ensureSnoozedFolder,
  folderEntries,
  folderLabelKey,
  mailboxWithRole,
  moveTargets,
  moveTo,
  SEARCH_HELP,
  snoozeChange,
  uiLabels,
} from '@nexus-mail/client-core';
import { useMessageList } from '@nexus-mail/client-core/react';
import { labelKeyword } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { FolderManager } from '../../components/folder-manager';
import { MessageTools } from '../../components/message-tools';
import { Screen } from '../../components/screen';
import { selectionLabels } from '../../components/selection-labels';
import { FailureState, LoadingState, OfflineBanner } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space[2],
      paddingHorizontal: space[4],
      paddingTop: space[3],
    },
    title: {
      flex: 1,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
    },
    tools: { flexDirection: 'row', gap: space[1] },
    search: { paddingHorizontal: space[4], paddingBottom: space[2] },
    bulk: { gap: space[2], padding: space[3], backgroundColor: color.selected },
    bulkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    fill: { flex: 1 },
    compose: { position: 'absolute', right: space[4], bottom: space[4] },
    folder: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: theme.control.lg,
      paddingVertical: space[2],
    },
    example: { minHeight: theme.control.lg, justifyContent: 'center' },
    folderName: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.lg },
    folderCount: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

type Picker = 'folders' | 'move' | 'mailboxes' | null;

export default function MailScreen() {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { translator } = useUi();
  const t = translator.t;
  const {
    repository,
    mailboxes,
    online,
    revision,
    refresh,
    account,
    mailboxChoices,
    shownId,
    switchMailbox,
    waiting,
    categories,
    userSettings,
  } = useAccount();
  const entries = useMemo(() => folderEntries(mailboxes), [mailboxes]);
  const inbox = mailboxWithRole(mailboxes, 'inbox');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [picker, setPicker] = useState<Picker>(null);
  const [managing, setManaging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // A link from a note opens this screen with the title of the message in the search.
  const { q: requested } = useLocalSearchParams<{ q?: string }>();
  useEffect(() => {
    if (requested) {
      setTyped(requested);
      setSearching(true);
    }
  }, [requested]);
  const selecting = selected.size > 0;

  const activeId = folderId ?? inbox?.id ?? null;
  const active = entries.find((entry) => entry.id === activeId);
  const query = useMemo(
    () => ({
      mailboxId: search.trim() === '' ? activeId : null,
      search,
      unreadOnly,
      conversations: userSettings.conversations,
    }),
    [activeId, search, unreadOnly, userSettings.conversations],
  );
  const backend = useMemo(
    () => ({
      source: repository.pageSource(),
      applyChange: (change: Parameters<typeof repository.change>[0]) => repository.change(change),
    }),
    [repository],
  );
  const categoryByName = useCallback((name: string) => labelKeyword(name, categories), [categories]);
  const list = useMessageList(backend, mailboxes, query, revision, categoryByName);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed);
    }, 350);
    return () => {
      clearTimeout(timer);
    };
  }, [typed]);

  const problem = useCallback(
    (error: unknown) => {
      const human = describeError(error);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    },
    [toast, t],
  );

  const run = useCallback(
    async (action: BulkAction, targets: Email[]) => {
      const change = bulkChange(action, targets, mailboxes);
      if (!change) return;
      try {
        await list.apply(change);
        const notice = bulkNotice(action);
        if (notice) toast.show({ title: t(notice), tone: 'success' });
        void refresh();
      } catch (error) {
        problem(error);
      }
    },
    [mailboxes, list, toast, t, refresh, problem],
  );

  const chosen = () => list.state.items.filter((email) => selected.has(email.id));

  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const open = useCallback(
    (email: Email) => {
      const drafts = mailboxWithRole(mailboxes, 'drafts');
      if (drafts && email.mailboxIds[drafts.id] === true)
        router.push({ pathname: '/compose', params: { draft: email.id } });
      else router.push({ pathname: '/message/[id]', params: { id: email.id, threadId: email.threadId } });
    },
    [mailboxes, router],
  );

  const title =
    search.trim() !== ''
      ? t('mail.search')
      : active
        ? folderLabelKey(active.role)
          ? t(folderLabelKey(active.role) ?? 'folders.inbox')
          : active.name
        : t('modules.mail');
  const items = list.state.items;
  const rows = useMemo(
    () =>
      items.map((email) => ({
        id: email.id,
        sender: displayName(email.from?.[0] ?? null),
        subject: email.subject,
        preview: email.preview,
        dateLabel: translator.formatRelativeTime(email.receivedAt),
        unread: email.keywords['$seen'] !== true,
        flagged: email.keywords['$flagged'] === true,
        hasAttachment: email.hasAttachment,
      })),
    [items, translator],
  );

  return (
    <Screen edges={['top']}>
      {!online ? <OfflineBanner /> : null}
      {waiting > 0 ? (
        <Text style={styles.folderCount} accessibilityLiveRegion="polite">
          {t('offline.waiting', { count: waiting })}
        </Text>
      ) : null}
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.tools}>
          {mailboxChoices.length > 1 ? (
            <Button
              title={t('shared.mailbox')}
              variant="ghost"
              size="sm"
              onPress={() => {
                setPicker('mailboxes');
              }}
            />
          ) : null}
          <Button
            title={t('folders.title')}
            variant="ghost"
            size="sm"
            onPress={() => {
              setPicker('folders');
            }}
          />
          <Button
            title={t('actions.search')}
            variant="ghost"
            size="sm"
            onPress={() => {
              setSearching((value) => !value);
            }}
          />
          <Button
            title={t('modules.settings')}
            variant="ghost"
            size="sm"
            onPress={() => {
              router.push('/settings');
            }}
          />
        </View>
      </View>
      {searching ? (
        <View style={styles.search}>
          <Input
            label={t('mail.search')}
            value={typed}
            placeholder={t('mail.searchPlaceholder')}
            onChangeText={setTyped}
            autoCapitalize="none"
          />
          <Button
            title={t('search.syntax')}
            variant="ghost"
            size="sm"
            onPress={() => {
              setHelpOpen((open) => !open);
            }}
          />
          {helpOpen
            ? SEARCH_HELP.map(([example, meaning]) => (
                <Pressable
                  key={example}
                  accessibilityRole="button"
                  accessibilityLabel={`${example}: ${t(meaning)}`}
                  onPress={() => {
                    setTyped(example);
                  }}
                  style={styles.example}
                >
                  <Text style={styles.folderCount}>{`${example} — ${t(meaning)}`}</Text>
                </Pressable>
              ))
            : null}
          <Button
            title={t('mail.unreadOnly')}
            variant={unreadOnly ? 'primary' : 'secondary'}
            size="sm"
            onPress={() => {
              setUnreadOnly((value) => !value);
            }}
          />
        </View>
      ) : null}
      {selecting ? (
        <View style={styles.bulk}>
          <MessageTools
            targets={chosen()}
            onChange={(change) => {
              setSelected(new Set());
              void list.apply(change).then(() => {
                toast.show({ title: t('tools.done'), tone: 'success' });
                void refresh();
              }, problem);
            }}
            onSnooze={(at) => {
              const targets = chosen();
              setSelected(new Set());
              void (async () => {
                try {
                  const folder = await ensureSnoozedFolder(account.mail, mailboxes);
                  await list.apply(snoozeChange(targets, folder, at));
                  toast.show({
                    title: t('tools.snoozed', { time: translator.formatDate(at.toISOString(), 'dateTime') }),
                    tone: 'success',
                  });
                  void refresh();
                } catch (error) {
                  problem(error);
                }
              })();
            }}
          />
        </View>
      ) : null}
      <View style={styles.fill}>
        {list.state.error && items.length === 0 ? (
          <FailureState error={list.state.error} onRetry={list.reload} />
        ) : list.state.loading && items.length === 0 ? (
          <LoadingState />
        ) : items.length === 0 ? (
          <EmptyState
            title={search || unreadOnly ? t('mail.noResults') : t('mail.emptyTitle')}
            {...(search || unreadOnly ? {} : { description: t('mail.emptyDescription') })}
          />
        ) : (
          <MessageList
            messages={rows}
            labels={uiLabels(translator).messageList}
            onOpen={(id) => {
              const email = items.find((candidate) => candidate.id === id);
              if (email) open(email);
            }}
            onEndReached={list.loadMore}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => {
                setRefreshing(false);
              });
            }}
            rowActions={{
              start: { id: 'archive', label: t('actions.archive'), tone: 'accent' },
              end: { id: 'delete', label: t('actions.delete'), tone: 'danger' },
              onAction: (actionId, id) => {
                const email = items.find((candidate) => candidate.id === id);
                if (email) void run(actionId as BulkAction, [email]);
              },
            }}
            selection={{
              selectedIds: selected,
              onToggle: toggle,
              onClear: () => {
                setSelected(new Set());
              },
              actions: [
                { id: 'read', label: t('mail.markRead') },
                { id: 'unread', label: t('mail.markUnread') },
                { id: 'star', label: t('mail.star') },
                { id: 'archive', label: t('actions.archive') },
                { id: 'move', label: t('mail.moveTo') },
                { id: 'spam', label: t('mail.reportSpam') },
                { id: 'delete', label: t('actions.delete'), tone: 'danger' },
              ],
              onAction: (actionId, ids) => {
                if (actionId === 'move') {
                  setPicker('move');
                  return;
                }
                const targets = items.filter((email) => ids.includes(email.id));
                setSelected(new Set());
                void run(actionId as BulkAction, targets);
              },
              labels: selectionLabels(translator),
            }}
          />
        )}
      </View>
      <View style={styles.compose} pointerEvents="box-none">
        <Button
          title={t('actions.compose')}
          variant="primary"
          size="lg"
          onPress={() => {
            router.push('/compose');
          }}
        />
      </View>
      <Sheet
        visible={picker !== null}
        onClose={() => {
          setPicker(null);
        }}
        title={
          picker === 'move'
            ? t('mail.moveTo')
            : picker === 'mailboxes'
              ? t('shared.mailbox')
              : t('folders.title')
        }
        closeLabel={t('actions.close')}
      >
        {(picker === 'mailboxes' ? [] : picker === 'move' ? moveTargets(entries, []) : entries).map(
          (entry) => (
            <View key={entry.id} style={[styles.folder, { paddingLeft: entry.depth * 16 }]}>
              <Button
                title={
                  folderLabelKey(entry.role) ? t(folderLabelKey(entry.role) ?? 'folders.inbox') : entry.name
                }
                variant="ghost"
                onPress={() => {
                  if (picker === 'move') {
                    const targets = chosen();
                    setSelected(new Set());
                    void list.apply(moveTo(targets, entry.id)).then(() => {
                      toast.show({ title: t('mail.moved'), tone: 'success' });
                      void refresh();
                    }, problem);
                  } else {
                    setFolderId(entry.id);
                    setSearch('');
                    setTyped('');
                    setSelected(new Set());
                  }
                  setPicker(null);
                }}
              />
              {picker === 'folders' && entry.unread > 0 ? (
                <Text style={styles.folderCount}>{entry.unread}</Text>
              ) : null}
            </View>
          ),
        )}
        {picker === 'mailboxes'
          ? mailboxChoices.map((choice) => (
              <Button
                key={choice.id}
                title={choice.personal ? t('shared.own') : choice.name}
                variant={choice.id === shownId ? 'primary' : 'ghost'}
                onPress={() => {
                  setPicker(null);
                  setFolderId(null);
                  setSelected(new Set());
                  switchMailbox(choice.id);
                }}
              />
            ))
          : null}
        {picker === 'folders' ? (
          <Button
            title={t('folders.manage')}
            variant="secondary"
            onPress={() => {
              setPicker(null);
              setManaging(true);
            }}
          />
        ) : null}
      </Sheet>
      <FolderManager
        visible={managing}
        onClose={() => {
          setManaging(false);
        }}
        entries={entries}
        api={account.mail}
        translator={translator}
        onChanged={() => void refresh()}
        onProblem={problem}
      />
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
