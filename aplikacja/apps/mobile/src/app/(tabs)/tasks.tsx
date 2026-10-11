import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Chip,
  Input,
  type NativeTheme,
  TaskList,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  describeError,
  NeedsConnectionError,
  newTask,
  taskCompletion,
  taskRow,
  toLocalString,
  uiLabels,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { DateTimeField } from '../../components/date-time-field';
import { Screen } from '../../components/screen';
import { FailureState, LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  return {
    add: {
      gap: theme.space[3],
      padding: theme.space[4],
      borderBottomWidth: 1,
      borderBottomColor: theme.color.border,
    },
    row: { flexDirection: 'row', gap: theme.space[2], flexWrap: 'wrap' },
    list: { flex: 1, padding: theme.space[3] },
  } as const;
}

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function TasksScreen() {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { account } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<Date | null>(null);
  const [showDone, setShowDone] = useState(false);
  const loaded = useLoad(async () => {
    if (!account) throw new NeedsConnectionError();
    const api = await account.calendar();
    const [tasks, calendars] = await Promise.all([api.tasks(), api.calendars()]);
    return { tasks, calendars };
  }, [account]);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);

  const items = useMemo(() => {
    if (loaded.status !== 'ready') return [];
    const now = new Date();
    return loaded.data.tasks
      .map((task) => taskRow(task, now))
      .filter((row) => showDone || !row.done)
      .map((row) => ({
        id: row.id,
        title: row.title,
        done: row.done,
        overdue: row.overdue,
        ...(row.due ? { dueLabel: translator.formatDate(row.due, 'dateTime') } : {}),
        ...(row.note ? { note: row.note } : {}),
      }));
  }, [loaded, showDone, translator]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const add = async () => {
    if (!account || loaded.status !== 'ready' || title.trim() === '') return;
    const calendar = loaded.data.calendars.find((entry) => entry.isDefault) ?? loaded.data.calendars[0];
    if (!calendar) return;
    try {
      await (
        await account.calendar()
      ).save(newTask(title, due ? toLocalString(due).slice(0, 16) : null, calendar.id, DEVICE_ZONE));
      setTitle('');
      setDue(null);
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  const toggle = async (id: string, done: boolean) => {
    if (!account) return;
    try {
      await (await account.calendar()).update(id, taskCompletion(done));
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  return (
    <Screen>
      <View style={styles.add}>
        <Input label={t('tasks.taskTitle')} value={title} onChangeText={setTitle} />
        <View style={styles.row}>
          {due ? (
            <DateTimeField label={t('tasks.due')} value={due} onChange={setDue} />
          ) : (
            <Button
              title={t('tasks.due')}
              size="sm"
              onPress={() => {
                setDue(new Date());
              }}
            />
          )}
          {due ? (
            <Button
              title={t('actions.cancel')}
              size="sm"
              variant="ghost"
              onPress={() => {
                setDue(null);
              }}
            />
          ) : null}
        </View>
        <Button
          title={t('tasks.new')}
          variant="primary"
          disabled={title.trim() === ''}
          onPress={() => void add()}
        />
        <Chip
          title={t('tasks.showDone')}
          selected={showDone}
          onPress={() => {
            setShowDone((value) => !value);
          }}
        />
      </View>
      <View style={styles.list}>
        {loaded.status === 'loading' ? <LoadingState /> : null}
        {loaded.status === 'failed' ? <FailureState error={loaded.error} onRetry={loaded.reload} /> : null}
        {loaded.status === 'ready' ? (
          <TaskList tasks={items} labels={labels} onToggle={(id, done) => void toggle(id, done)} />
        ) : null}
      </View>
    </Screen>
  );
}
