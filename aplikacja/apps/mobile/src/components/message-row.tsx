import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import type { Email } from '@nexus-mail/jmap-client';
import { displayName } from '@nexus-mail/client-core';
import { useUi } from '../runtime/ui-context';

export interface MessageRowProps {
  email: Email;
  selected: boolean;
  selecting: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      minHeight: theme.control.lg + space[8],
      paddingHorizontal: space[4],
      paddingVertical: space[3],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
    },
    selected: { backgroundColor: color.selected },
    mark: {
      width: space[5],
      height: space[5],
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: color.borderStrong,
    },
    markOn: { backgroundColor: color.accent, borderColor: color.accent },
    dot: {
      width: space[2],
      height: space[2],
      borderRadius: theme.radius.full,
      backgroundColor: color.accent,
    },
    dotSpace: { width: space[2] },
    body: { flex: 1, gap: 2 },
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: space[2] },
    from: { flexShrink: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    unread: { fontWeight: fontWeight.bold },
    date: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    subject: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    preview: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    tags: { flexDirection: 'row', gap: space[2] },
  } as const;
}

/** One message of the list: sender, subject, a line of preview and the date; unread messages are bold and carry a dot. */
export const MessageRow = memo(function MessageRow({
  email,
  selected,
  selecting,
  onPress,
  onLongPress,
}: MessageRowProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const unread = email.keywords['$seen'] !== true;
  const flagged = email.keywords['$flagged'] === true;
  const sender = displayName(email.from?.[0] ?? null);
  const subject = email.subject ?? t('mail.noSubject');
  const date = translator.formatRelativeTime(email.receivedAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        unread ? t('mail.unread') : '',
        sender,
        subject,
        date,
        email.hasAttachment ? t('mail.attachment') : '',
        flagged ? t('mail.flagged') : '',
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.row, selected && styles.selected]}
    >
      {selecting ? (
        <View style={[styles.mark, selected && styles.markOn]} />
      ) : (
        <View style={unread ? styles.dot : styles.dotSpace} />
      )}
      <View style={styles.body}>
        <View style={styles.top}>
          <Text numberOfLines={1} style={[styles.from, unread && styles.unread]}>
            {sender}
          </Text>
          <Text style={styles.date}>{date}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.subject, unread && styles.unread]}>
          {subject}
        </Text>
        <Text numberOfLines={2} style={styles.preview}>
          {email.preview}
        </Text>
        {email.hasAttachment || flagged ? (
          <View style={styles.tags}>
            {email.hasAttachment ? <Badge>{t('mail.attachment')}</Badge> : null}
            {flagged ? <Badge tone="warning">{t('mail.flagged')}</Badge> : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});
