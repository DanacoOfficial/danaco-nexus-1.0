import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AssistantPanel,
  type AssistantMessage,
  Button,
  type NativeTheme,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  assistantMail,
  type AssistantTask,
  describeError,
  eventFromForm,
  type MessageView,
  type ProposedAction,
  runAssistant,
  toLocalString,
  toMessageView,
  uiLabels,
} from '@nexus-mail/client-core';
import { Screen } from '../components/screen';
import { auth, endpoints } from '../runtime/auth';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';
import { hand } from '../share/pending-compose';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], padding: space[3] },
    note: {
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      paddingHorizontal: space[3],
    },
    action: {
      gap: space[2],
      margin: space[3],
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
    row: { flexDirection: 'row', gap: space[2] },
    fill: { flex: 1 },
  } as const;
}

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
let counter = 0;
const nextId = () => `m${String((counter += 1))}`;

/** The assistant for the message that is open: only that message is sent, only when asked, and nothing is done without a tap. */
export default function AssistantScreen() {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { translator } = useUi();
  const t = translator.t;
  const { repository, account, streamingFetch } = useAccount();
  const labels = useMemo(() => uiLabels(translator).assistant, [translator]);
  const [view, setView] = useState<MessageView | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actions, setActions] = useState<ProposedAction[]>([]);
  const abort = useRef<AbortController | null>(null);
  const last = useRef<{ task: AssistantTask; question: string | undefined } | null>(null);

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

  const ask = useCallback(
    async (task: AssistantTask, question?: string) => {
      if (!view) {
        setError(t('assistant.openMessageFirst'));
        return;
      }
      last.current = { task, question };
      const assistantId = nextId();
      setError(null);
      setActions([]);
      setBusy(true);
      if (question) setMessages((current) => [...current, { id: nextId(), role: 'user', text: question }]);
      setMessages((current) => [
        ...current,
        { id: assistantId, role: 'assistant', text: '', streaming: true },
      ]);
      const controller = new AbortController();
      abort.current = controller;
      try {
        await runAssistant(
          { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: streamingFetch },
          task,
          [assistantMail(view)],
          question,
          (event) => {
            if (event.type === 'text')
              setMessages((current) =>
                current.map((entry) =>
                  entry.id === assistantId ? { ...entry, text: entry.text + event.text } : entry,
                ),
              );
            else if (event.type === 'actions') setActions(event.actions);
            else if (event.type === 'done')
              setMessages((current) =>
                current.map((entry) =>
                  entry.id === assistantId
                    ? { ...entry, text: event.text || entry.text, streaming: false }
                    : entry,
                ),
              );
          },
          controller.signal,
        );
      } catch (failure) {
        const human = describeError(failure);
        setError(t(human.key, human.params));
      } finally {
        setMessages((current) =>
          current.map((entry) => (entry.id === assistantId ? { ...entry, streaming: false } : entry)),
        );
        setBusy(false);
      }
    },
    [view, streamingFetch, t],
  );

  const createEvent = async (action: Extract<ProposedAction, { type: 'create_event' }>) => {
    if (!account) return;
    try {
      const api = await account.calendar();
      const calendars = await api.calendars();
      const calendar = calendars.find((entry) => entry.isDefault) ?? calendars[0];
      if (!calendar) return;
      const start = new Date(action.start);
      const end = new Date(start.getTime() + action.durationMinutes * 60_000);
      await api.save(
        eventFromForm(
          {
            title: action.title,
            start: toLocalString(start).slice(0, 16),
            end: toLocalString(end).slice(0, 16),
            allDay: false,
            location: '',
            description: '',
            guests: [],
            repeat: 'none',
          },
          calendar.id,
          DEVICE_ZONE,
        ),
      );
      toast.show({ title: t('calendar.added'), tone: 'success' });
      setActions((current) => current.filter((entry) => entry !== action));
    } catch (failure) {
      const human = describeError(failure);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.quick}>
        <Button
          title={t('assistant.summarize')}
          size="sm"
          disabled={busy || !view}
          onPress={() => void ask('summarize')}
        />
        <Button
          title={t('assistant.draftReply')}
          size="sm"
          disabled={busy || !view}
          onPress={() => void ask('reply')}
        />
        <Button
          title={t('assistant.findTime')}
          size="sm"
          disabled={busy || !view}
          onPress={() => void ask('event')}
        />
      </View>
      <View style={styles.fill}>
        <AssistantPanel
          messages={messages}
          busy={busy}
          {...(error ? { error } : {})}
          labels={labels}
          onSend={(text) => void ask('ask', text)}
          onStop={() => {
            abort.current?.abort();
          }}
          onRetry={() => {
            if (last.current) void ask(last.current.task, last.current.question);
          }}
        />
      </View>
      {actions.length > 0 ? <Text style={styles.note}>{t('assistant.confirmNote')}</Text> : null}
      {actions.map((action, index) => (
        <View key={index} style={styles.action}>
          {action.type === 'draft_reply' ? (
            <>
              <Text style={styles.actionTitle}>{t('assistant.actionReply')}</Text>
              <Text style={styles.actionText}>{action.subject}</Text>
              <View style={styles.row}>
                <Button
                  title={t('assistant.apply')}
                  variant="primary"
                  size="sm"
                  onPress={() => {
                    hand({ to: action.to.join(', '), subject: action.subject, text: action.body });
                    router.replace('/compose');
                  }}
                />
                <Button
                  title={t('assistant.dismiss')}
                  size="sm"
                  onPress={() => {
                    setActions((current) => current.filter((entry) => entry !== action));
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.actionTitle}>{t('assistant.actionEvent')}</Text>
              <Text
                style={styles.actionText}
              >{`${action.title} · ${translator.formatDate(action.start, 'dateTime')}`}</Text>
              <View style={styles.row}>
                <Button
                  title={t('calendar.addToCalendar')}
                  variant="primary"
                  size="sm"
                  disabled={!account}
                  onPress={() => void createEvent(action)}
                />
                <Button
                  title={t('assistant.dismiss')}
                  size="sm"
                  onPress={() => {
                    setActions((current) => current.filter((entry) => entry !== action));
                  }}
                />
              </View>
            </>
          )}
        </View>
      ))}
    </Screen>
  );
}
