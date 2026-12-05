// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/task-list.tsx
// Responsibility:   Implements task-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { FlatList, Pressable, Text, View } from 'react-native';
import { Badge } from './badge.js';
import { type NativeTheme, useStyles } from './theme.js';

export type TaskPriority = 'high' | 'normal' | 'low';

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  dueLabel?: string;
  overdue?: boolean;
  priority?: TaskPriority;
  note?: string;
}

export interface TaskListLabels {
  list: string;
  empty: string;
  overdue: string;
  highPriority: string;
}

export interface TaskListProps {
  tasks: readonly TaskItem[];
  labels: TaskListLabels;
  onToggle: (id: string, done: boolean) => void;
  onOpen?: (id: string) => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space[3],
      paddingRight: space[4],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.surface,
    },
    check: {
      alignItems: 'center',
      justifyContent: 'center',
      width: theme.control.lg,
      height: theme.control.lg,
    },
    box: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 22,
      height: 22,
      borderWidth: 2,
      borderColor: color.borderStrong,
      borderRadius: radius.sm,
    },
    boxDone: { borderColor: color.accent, backgroundColor: color.accent },
    tick: { color: color.onAccent, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
    body: { flex: 1, gap: 2, justifyContent: 'center', minHeight: theme.control.lg },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
      fontWeight: fontWeight.medium,
    },
    titleDone: { color: color.textSecondary, textDecorationLine: 'line-through' },
    note: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    meta: { alignItems: 'flex-end', gap: space[1], minHeight: theme.control.lg, justifyContent: 'center' },
    due: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    overdue: { color: color.textDanger, fontWeight: fontWeight.semibold },
    empty: {
      padding: space[6],
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      textAlign: 'center',
    },
  } as const;
}

export function TaskList({ tasks, labels, onToggle, onOpen }: TaskListProps) {
  const styles = useStyles(createStyles);
  return (
    <FlatList
      accessibilityLabel={labels.list}
      data={tasks}
      keyExtractor={(task) => task.id}
      ListEmptyComponent={<Text style={styles.empty}>{labels.empty}</Text>}
      renderItem={({ item: task }) => {
        const late = task.overdue === true && !task.done;
        return (
          <View style={styles.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={task.title}
              accessibilityState={{ checked: task.done }}
              onPress={() => {
                onToggle(task.id, !task.done);
              }}
              style={styles.check}
            >
              <View style={[styles.box, task.done && styles.boxDone]}>
                {task.done ? <Text style={styles.tick}>✓</Text> : null}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole={onOpen ? 'button' : 'text'}
              accessibilityLabel={onOpen ? task.title : undefined}
              disabled={!onOpen}
              onPress={() => {
                onOpen?.(task.id);
              }}
              style={styles.body}
            >
              <Text style={[styles.title, task.done && styles.titleDone]}>{task.title}</Text>
              {task.note ? <Text style={styles.note}>{task.note}</Text> : null}
            </Pressable>
            <View style={styles.meta}>
              {task.priority === 'high' ? <Badge tone="warning">{labels.highPriority}</Badge> : null}
              {task.dueLabel ? (
                <Text style={[styles.due, late && styles.overdue]}>
                  {late ? `${labels.overdue}: ${task.dueLabel}` : task.dueLabel}
                </Text>
              ) : null}
            </View>
          </View>
        );
      }}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
