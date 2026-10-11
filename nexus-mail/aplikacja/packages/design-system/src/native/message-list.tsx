import type { ReactNode } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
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
  /** The mailbox the message belongs to, for lists that join several (shown before the date). */
  account?: string;
}

export interface MessageListLabels {
  list: string;
  noSubject: string;
  unread: string;
  flagged: string;
  attachment: string;
  empty: string;
}

export interface MessageListProps {
  messages: readonly MessageRow[];
  labels: MessageListLabels;
  onOpen: (id: string) => void;
  /** Called when the end of the list is near (paging). */
  onEndReached?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Actions under a row (archive, delete …); the application supplies the buttons. */
  renderActions?: (id: string) => ReactNode;
  /** Shown below the last row ("load more"). */
  footer?: ReactNode;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    row: {
      minHeight: theme.control.lg,
      gap: 2,
      paddingVertical: space[3],
      paddingHorizontal: space[4],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.surface,
    },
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
 */
export function MessageList({
  messages,
  labels,
  onOpen,
  onEndReached,
  refreshing,
  onRefresh,
  renderActions,
  footer,
}: MessageListProps) {
  const styles = useStyles(createStyles);
  return (
    <FlatList
      accessibilityLabel={labels.list}
      data={messages}
      keyExtractor={(message) => message.id}
      {...(onEndReached ? { onEndReached } : {})}
      {...(onRefresh ? { onRefresh, refreshing: refreshing === true } : {})}
      ListEmptyComponent={<Text style={styles.empty}>{labels.empty}</Text>}
      {...(footer ? { ListFooterComponent: <>{footer}</> } : {})}
      renderItem={({ item: message }) => {
        const subject = message.subject?.trim() || labels.noSubject;
        return (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[
                message.unread ? labels.unread : '',
                message.sender,
                subject,
                message.account ?? '',
                message.dateLabel,
                message.flagged ? labels.flagged : '',
                message.hasAttachment ? labels.attachment : '',
              ]
                .filter(Boolean)
                .join(', ')}
              onPress={() => {
                onOpen(message.id);
              }}
              style={styles.row}
            >
              <View style={styles.line}>
                <Text numberOfLines={1} style={[styles.sender, message.unread && styles.unread]}>
                  {message.sender}
                </Text>
                {message.threadSize && message.threadSize > 1 ? (
                  <Text style={styles.meta}>{message.threadSize}</Text>
                ) : null}
                <Text style={styles.meta}>
                  {message.account ? `${message.account} · ` : ''}
                  {message.dateLabel}
                </Text>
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
            {renderActions?.(message.id)}
          </View>
        );
      }}
    />
  );
}
