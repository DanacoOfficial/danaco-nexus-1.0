// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/assistant.tsx
// Responsibility:   Implements assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Input, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  actionCard,
  type AssistantCalendarItem,
  AssistantSession,
  type AssistantTone,
  assistantMail,
  calendarZone,
  createAssistantHost,
  mailboxWithRole,
  type MessageView,
  runAssistantRequest,
  toMessageView,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { categoryKeyword } from '@nexus-mail/domain';
import { Screen } from '../components/screen';
import { auth, endpoints } from '../runtime/auth';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';
import { hand } from '../share/pending-compose';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[3], padding: space[3] },
    group: { gap: space[2] },
    legend: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: theme.fontWeight.semibold,
    },
    note: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    answer: {
      padding: space[3],
      borderRadius: theme.radius.md,
      backgroundColor: color.subtle,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
    },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    action: {
      gap: space[2],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
      backgroundColor: color.raised,
    },
    actionTitle: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: theme.fontWeight.semibold,
    },
    actionText: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  } as const;
}

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const TONES: AssistantTone[] = ['formal', 'friendly', 'concise', 'confident'];
const LANGUAGES = ['English', 'Polski', 'Deutsch', 'Français', 'Español'];

/**
 * The assistant: it runs only when a task is picked, sends only the material that task needs (the open message, a
 * mailbox search, the coming week) and changes nothing without a tap on the proposal. Only the Nexus assistant service answers.
 */
export default function AssistantScreen() {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { translator } = useUi();
  const t = translator.t;
  const { repository, ownAccount, account, mailboxes, categories, streamingFetch, refresh, userSettings } =
    useAccount();
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const [view, setView] = useState<MessageView | null>(null);
  const [threadQuestion, setThreadQuestion] = useState('');
  const [mailboxQuestion, setMailboxQuestion] = useState('');
  const [tone, setTone] = useState<AssistantTone>('formal');
  const [language, setLanguage] = useState(LANGUAGES[0] ?? 'English');
  const [duration, setDuration] = useState(30);
  const [meeting, setMeeting] = useState('');
  const [moving, setMoving] = useState('');
  const [when, setWhen] = useState('');
  const [events, setEvents] = useState<AssistantCalendarItem[]>([]);

  useEffect(() => {
    if (!id) return;
    void repository.message(id).then(
      (email) => {
        setView(email ? toMessageView(email) : null);
      },
      () => {
        setView(null);
      },
    );
  }, [repository, id]);

  const session = useMemo(() => {
    const host = createAssistantHost({
      mail: account.mail,
      calendar: () => ownAccount.calendar(),
      inboxId: mailboxWithRole(mailboxes, 'inbox')?.id,
      categories,
      timeZone: zone,
      categorize: async (emailId, categoryId) => {
        await repository.change({
          update: { [emailId]: { [`keywords/${categoryKeyword(categoryId)}`]: true } },
          destroy: [],
        });
        await refresh();
      },
    });
    return new AssistantSession(
      (request, onEvent, signal) =>
        runAssistantRequest(
          { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: streamingFetch },
          request,
          onEvent,
          signal,
        ),
      host,
    );
  }, [account, ownAccount, mailboxes, categories, repository, streamingFetch, refresh, zone]);
  const state = useObservable(session);
  const running = state.status === 'running';
  // The content of an encrypted message never leaves the device: it is left out of every task (ADR-0011).
  const encrypted = view !== null && view.encryption !== 'none';
  const readable = encrypted ? null : view;
  const material = readable ? [assistantMail(readable)] : [];

  useEffect(
    () => () => {
      session.stop();
    },
    [session],
  );
  useEffect(() => {
    void session.host.calendar?.().then(setEvents, () => {
      setEvents([]);
    });
  }, [session]);

  const toneLabels: Record<AssistantTone, string> = {
    formal: t('assistant.toneFormal'),
    friendly: t('assistant.toneFriendly'),
    concise: t('assistant.toneConcise'),
    confident: t('assistant.toneConfident'),
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.note}>{t('assistant.privacy')}</Text>
        {readable ? (
          <View style={styles.group}>
            <Text style={styles.legend}>{t('assistant.groupMessage')}</Text>
            <View style={styles.row}>
              {(
                [
                  ['summarize', t('assistant.summarize')],
                  ['reply', t('assistant.draftReply')],
                  ['quick_replies', t('assistant.quickReplies')],
                  ['event', t('assistant.findTime')],
                  ['create_task', t('assistant.task')],
                  ['set_reminder', t('assistant.reminder')],
                ] as const
              ).map(([task, label]) => (
                <Button
                  key={task}
                  title={label}
                  size="sm"
                  disabled={running}
                  onPress={() => void session.start({ task, messages: material })}
                />
              ))}
              {categories.length > 0 ? (
                <Button
                  title={t('assistant.classify')}
                  size="sm"
                  disabled={running}
                  onPress={() =>
                    void session.start({
                      task: 'classify',
                      messages: material,
                      categories: session.host.categories,
                    })
                  }
                />
              ) : null}
            </View>
            <Input
              label={t('assistant.questionThread')}
              value={threadQuestion}
              onChangeText={setThreadQuestion}
              onSubmitEditing={() => {
                if (threadQuestion.trim())
                  void session.start({ task: 'ask', messages: material, question: threadQuestion.trim() });
              }}
            />
            <Button
              title={t('assistant.askButton')}
              size="sm"
              disabled={running || !threadQuestion.trim()}
              onPress={() =>
                void session.start({ task: 'ask', messages: material, question: threadQuestion.trim() })
              }
            />
          </View>
        ) : (
          <Text style={styles.note}>
            {encrypted ? t('errors.assistantEncrypted') : t('assistant.openMessageFirst')}
          </Text>
        )}

        <View style={styles.group}>
          <Text style={styles.legend}>{t('assistant.groupMailbox')}</Text>
          <Input
            label={t('assistant.questionMailbox')}
            value={mailboxQuestion}
            onChangeText={setMailboxQuestion}
          />
          <View style={styles.row}>
            <Button
              title={t('assistant.askButton')}
              size="sm"
              disabled={running || !mailboxQuestion.trim()}
              onPress={() => {
                const question = mailboxQuestion.trim();
                void session.start({ task: 'ask_mailbox', question }, async () => ({
                  messages: await session.host.searchMailbox(question),
                }));
              }}
            />
            <Button
              title={t('assistant.digest')}
              size="sm"
              disabled={running}
              onPress={() =>
                void session.start({ task: 'digest' }, async () => ({
                  messages: await session.host.unread(),
                }))
              }
            />
          </View>
        </View>

        {session.host.calendar ? (
          <View style={styles.group}>
            <Text style={styles.legend}>{t('assistant.groupCalendar')}</Text>
            <View style={styles.row}>
              <Button
                title={t('assistant.agenda')}
                size="sm"
                disabled={running}
                onPress={() => {
                  const load = session.host.calendar;
                  if (load) void session.start({ task: 'agenda' }, async () => ({ calendar: await load() }));
                }}
              />
            </View>
            <Input label={t('assistant.meetingTitle')} value={meeting} onChangeText={setMeeting} />
            <Select
              label={t('assistant.duration')}
              value={String(duration)}
              closeLabel={t('actions.close')}
              options={[15, 30, 45, 60, 90].map((minutes) => ({
                value: String(minutes),
                label: `${String(minutes)} min`,
              }))}
              onChange={(value) => {
                setDuration(Number(value));
              }}
            />
            <Button
              title={t('assistant.findSlot')}
              size="sm"
              disabled={running}
              onPress={() => {
                const load = session.host.calendar;
                if (load)
                  void session.start(
                    {
                      task: 'find_slot',
                      durationMinutes: duration,
                      question: meeting.trim() || t('assistant.meetingDefault'),
                    },
                    async () => ({ calendar: await load() }),
                  );
              }}
            />
            {events.length > 0 ? (
              <>
                <Select
                  label={t('assistant.eventToMove')}
                  value={moving}
                  closeLabel={t('actions.close')}
                  options={[
                    { value: '', label: '—' },
                    ...events
                      .filter((entry) => !entry.id.includes('#'))
                      .map((entry) => ({
                        value: entry.id,
                        label: `${entry.start.replace('T', ' ').slice(0, 16)} ${entry.title}`,
                      })),
                  ]}
                  onChange={setMoving}
                />
                <Input label={t('assistant.moveWhen')} value={when} onChangeText={setWhen} />
                <Button
                  title={t('assistant.reschedule')}
                  size="sm"
                  disabled={running || !moving || !when.trim()}
                  onPress={() => {
                    const load = session.host.calendar;
                    if (load)
                      void session.start(
                        { task: 'reschedule', eventId: moving, question: when.trim() },
                        async () => ({ calendar: await load() }),
                      );
                  }}
                />
              </>
            ) : null}
          </View>
        ) : null}

        {readable ? (
          <View style={styles.group}>
            <Text style={styles.legend}>{t('assistant.groupRewrite')}</Text>
            <Select
              label={t('assistant.tone')}
              value={tone}
              closeLabel={t('actions.close')}
              options={TONES.map((entry) => ({ value: entry, label: toneLabels[entry] }))}
              onChange={(value) => {
                setTone(value as AssistantTone);
              }}
            />
            <Button
              title={t('assistant.rewrite')}
              size="sm"
              disabled={running}
              onPress={() => void session.start({ task: 'tone', text: assistantMail(readable).text, tone })}
            />
            <Select
              label={t('assistant.language')}
              value={language}
              closeLabel={t('actions.close')}
              options={LANGUAGES.map((entry) => ({ value: entry, label: entry }))}
              onChange={setLanguage}
            />
            <Button
              title={t('assistant.translate')}
              size="sm"
              disabled={running}
              onPress={() =>
                void session.start({ task: 'translate', text: assistantMail(readable).text, language })
              }
            />
          </View>
        ) : null}

        {running && !state.text ? <Text style={styles.note}>{t('assistant.thinking')}</Text> : null}
        {state.text ? (
          <Text style={styles.answer} accessibilityLiveRegion="polite" selectable>
            {state.text}
          </Text>
        ) : null}
        {running ? (
          <Button
            title={t('actions.cancel')}
            size="sm"
            onPress={() => {
              session.stop();
            }}
          />
        ) : null}
        {state.status === 'done' ? <Text style={styles.note}>{t('assistant.answeredByNexus')}</Text> : null}
        {state.failure ? (
          <Text style={styles.problem}>{t(state.failure.key, state.failure.params)}</Text>
        ) : null}
        {state.problem ? <Text style={styles.problem}>{t('assistant.actionFailed')}</Text> : null}
        {state.actions.length > 0 ? <Text style={styles.note}>{t('assistant.confirmNote')}</Text> : null}
        {state.actions.map((action, index) => {
          const card = actionCard(action, {
            t,
            host: session.host,
            last: view
              ? { id: view.id, subject: view.subject, replyTo: (view.replyTo[0] ?? view.from)?.email ?? null }
              : null,
            events,
            onDraft: (draft) => {
              hand({ to: draft.to.join(', '), subject: draft.subject, text: draft.text });
              router.replace('/compose');
            },
          });
          const finished = state.done.includes(index);
          return (
            <View key={index} style={styles.action}>
              <Text style={styles.actionTitle}>{card.title}</Text>
              <Text style={styles.actionText}>{card.body}</Text>
              {card.warning ? <Text style={styles.problem}>{card.warning}</Text> : null}
              <View style={styles.row}>
                <Button
                  title={finished ? t('assistant.done') : card.label}
                  variant="primary"
                  size="sm"
                  disabled={finished}
                  onPress={() => void session.confirm(index, card.work)}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
