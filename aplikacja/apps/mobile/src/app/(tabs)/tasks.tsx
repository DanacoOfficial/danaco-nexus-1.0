import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Chip,
  EmptyState,
  Input,
  type NativeTheme,
  TaskList,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  type CalendarController,
  describeError,
  newTask,
  taskRow,
  toLocalString,
  uiLabels,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { DateTimeField } from '../../components/date-time-field';
import { Screen } from '../../components/screen';
import { LoadingState } from '../../components/states';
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
  const { collaboration } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const planner = collaboration.planner;
  if (!planner) return <EmptyState title={t('errors.moduleUnavailable')} />;
  return <Tasks planner={planner} />;
}

function Tasks({ planner }: { planner: CalendarController }) {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { translator } = useUi();
  const t = translator.t;
  const state = useObservable(planner);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<Date | null>(null);
  const [showDone, setShowDone] = useState(false);
  const tasks = useMemo(() => state.objects.filter((object) => object['@type'] === 'Task'), [state.objects]);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);

  const items = useMemo(() => {
    const now = new Date();
    return tasks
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
  }, [tasks, showDone, translator]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const add = async () => {
    const calendar = state.calendars.find((entry) => entry.isDefault) ?? state.calendars[0];
    if (!calendar || title.trim() === '') return;
    try {
      await planner.saveEvent(newTask(title, due ? toLocalString(due).slice(0, 16) : null, calendar.id, DEVICE_ZONE));
      setTitle('');
      setDue(null);
    } catch (error) {
      fail(error);
    }
  };

  const toggle = async (id: string) => {
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return;
    try {
      await planner.toggleTask(task, DEVICE_ZONE);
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
        {state.loaded ? (
          <TaskList tasks={items} labels={labels} onToggle={(id) => void toggle(id)} />
        ) : (
          <LoadingState />
        )}
      </View>
    </Screen>
  );
}
