// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/message-list.tsx
// Responsibility:   Implements message-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { FlatList, Pressable, Text, View } from 'react-native';
import { Button } from './button.js';
import { SwipeRow } from './swipe-row.js';
import { type NativeTheme, useStyles } from './theme.js';

export interface MessageRow {
  id: string;
  /** Sender as it should be shown, already resolved from name and address. */
  sender: string;
  subject: string | null;
  preview: string;
  /** Date as shown in a list ("14:32", "wczoraj", "8 paź"), formatted by the application for its language. */
  dateLabel: string;
  unread: boolean;
  flagged: boolean;
  hasAttachment: boolean;
  /** Messages in the conversation when the list shows threads. */
  threadSize?: number;
}

export interface MessageListLabels {
  list: string;
  noSubject: string;
  unread: string;
  flagged: string;
  attachment: string;
  empty: string;
}

/** An action on a message (archive, delete, mark…); `id` is returned to the application, `label` is its text. */
export interface MessageAction {
  id: string;
  label: string;
  tone?: 'accent' | 'danger';
}

/** Actions of one message: the two swipe directions, offered also as accessibility actions of the row. */
export interface MessageRowActions {
  /** Swipe to the right. */
  start?: MessageAction;
  /** Swipe to the left. */
  end?: MessageAction;
  onAction: (actionId: string, messageId: string) => void;
}

export interface MessageSelectionLabels {
  /** "3 selected". */
  count: (count: number) => string;
  clear: string;
  /** Names of the accessibility actions of a row. */
  select: string;
  deselect: string;
}

/**
 * Multiple selection. The application owns the selected set: a long press (or the accessibility action "select")
 * toggles a message, and while anything is selected a press toggles instead of opening. The bar with `actions`
 * and the clear button show while the selection is not empty, so every action is reachable without a gesture.
 */
export interface MessageSelection {
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  /** Actions on all selected messages (move to archive, delete, mark…). */
  actions: readonly MessageAction[];
  onAction: (actionId: string, ids: readonly string[]) => void;
  labels: MessageSelectionLabels;
}

export interface MessageListProps {
  messages: readonly MessageRow[];
  labels: MessageListLabels;
  onOpen: (id: string) => void;
  selection?: MessageSelection;
  rowActions?: MessageRowActions;
  /** Called when the end of the list is near (paging). */
  onEndReached?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    fill: { flex: 1 },
    row: {
      minHeight: theme.control.lg,
      gap: 2,
      paddingVertical: space[3],
      paddingHorizontal: space[4],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.surface,
    },
    selected: { backgroundColor: color.selected },
    mark: {
      width: space[4],
      height: space[4],
      alignSelf: 'center',
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: color.borderStrong,
    },
    markOn: { backgroundColor: color.accent, borderColor: color.accent },
    bar: {
      gap: space[2],
      padding: space[3],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.raised,
    },
    barRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    count: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    line: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
    sender: {
      flex: 1,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
    },
    subject: {
      flex: 1,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
    },
    unread: { fontWeight: fontWeight.bold },
    meta: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.xs },
    flag: { color: color.textDanger, fontSize: fontSize.sm },
    preview: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    empty: {
      padding: space[6],
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      textAlign: 'center',
    },
  } as const;
}

/**
 * Message list for phones. It uses `FlatList`, so only the rows near the screen are mounted, which keeps
 * a mailbox of 10 000 messages as smooth as a short one. The unread state and flags are read out as words.
 * With `selection` a message is selected by a long press and a bar offers the actions on the selected ones;
 * with `rowActions` a swipe archives or deletes one message. No action needs a gesture: each is also an
 * accessibility action of the row or a button of the bar.
 */
export function MessageList({
  messages,
  labels,
  onOpen,
  selection,
  rowActions,
  onEndReached,
  refreshing,
  onRefresh,
}: MessageListProps) {
  const styles = useStyles(createStyles);
  const selecting = (selection?.selectedIds.size ?? 0) > 0;
  const swipeable = rowActions
    ? [rowActions.start, rowActions.end].filter((action): action is MessageAction => action !== undefined)
    : [];
  return (
    <View style={styles.fill}>
      {selection && selecting ? (
        <View style={styles.bar}>
          <Text accessibilityLiveRegion="polite" style={styles.count}>
            {selection.labels.count(selection.selectedIds.size)}
          </Text>
          <View style={styles.barRow}>
            {selection.actions.map((action) => (
              <Button
                key={action.id}
                title={action.label}
                size="sm"
                variant={action.tone === 'danger' ? 'danger' : 'secondary'}
                onPress={() => {
                  selection.onAction(action.id, [...selection.selectedIds]);
                }}
              />
            ))}
            <Button title={selection.labels.clear} size="sm" variant="ghost" onPress={selection.onClear} />
          </View>
        </View>
      ) : null}
      <FlatList
        accessibilityLabel={labels.list}
        data={messages}
        extraData={selection?.selectedIds}
        keyExtractor={(message) => message.id}
        {...(onEndReached ? { onEndReached } : {})}
        {...(onRefresh ? { onRefresh, refreshing: refreshing === true } : {})}
        ListEmptyComponent={<Text style={styles.empty}>{labels.empty}</Text>}
        renderItem={({ item: message }) => {
          const subject = message.subject?.trim() || labels.noSubject;
          const selected = selection?.selectedIds.has(message.id) === true;
          const rowActionList = [
            ...swipeable.map((action) => ({ name: action.id, label: action.label })),
            ...(selection
              ? [
                  {
                    name: selected ? 'deselect' : 'select',
                    label: selected ? selection.labels.deselect : selection.labels.select,
                  },
                ]
              : []),
          ];
          const row = (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[
                message.unread ? labels.unread : '',
                message.sender,
                subject,
                message.dateLabel,
                message.flagged ? labels.flagged : '',
                message.hasAttachment ? labels.attachment : '',
              ]
                .filter(Boolean)
                .join(', ')}
              {...(selection ? { accessibilityState: { selected } } : {})}
              {...(rowActionList.length > 0
                ? {
                    accessibilityActions: rowActionList,
                    onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
                      const name = event.nativeEvent.actionName;
                      if (name === 'select' || name === 'deselect') selection?.onToggle(message.id);
                      else rowActions?.onAction(name, message.id);
                    },
                  }
                : {})}
              onPress={() => {
                if (selection && selecting) selection.onToggle(message.id);
                else onOpen(message.id);
              }}
              {...(selection
                ? {
                    onLongPress: () => {
                      selection.onToggle(message.id);
                    },
                  }
                : {})}
              style={[styles.row, selected && styles.selected]}
            >
              <View style={styles.line}>
                {selecting ? <View style={[styles.mark, selected && styles.markOn]} /> : null}
                <Text numberOfLines={1} style={[styles.sender, message.unread && styles.unread]}>
                  {message.sender}
                </Text>
                {message.threadSize && message.threadSize > 1 ? (
                  <Text style={styles.meta}>{message.threadSize}</Text>
                ) : null}
                <Text style={styles.meta}>{message.dateLabel}</Text>
              </View>
              <View style={styles.line}>
                <Text numberOfLines={1} style={[styles.subject, message.unread && styles.unread]}>
                  {subject}
                </Text>
                {message.hasAttachment ? <Text style={styles.meta}>📎</Text> : null}
                {message.flagged ? <Text style={styles.flag}>⚑</Text> : null}
              </View>
              <Text numberOfLines={1} style={styles.preview}>
                {message.preview}
              </Text>
            </Pressable>
          );
          // While selecting, a swipe would compete with the toggle, so the row stays still.
          if (!rowActions || selecting || swipeable.length === 0) return row;
          const swipe = (action: MessageAction | undefined) =>
            action
              ? {
                  label: action.label,
                  tone: action.tone ?? ('accent' as const),
                  onTrigger: () => {
                    rowActions.onAction(action.id, message.id);
                  },
                }
              : undefined;
          const start = swipe(rowActions.start);
          const end = swipe(rowActions.end);
          return (
            <SwipeRow {...(start ? { start } : {})} {...(end ? { end } : {})}>
              {row}
            </SwipeRow>
          );
        }}
      />
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
