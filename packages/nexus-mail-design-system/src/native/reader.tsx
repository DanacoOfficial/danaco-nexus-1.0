// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/reader.tsx
// Responsibility:   Implements reader.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { personLabel } from '../web/format.js';
import { type NativeTheme, useStyles } from './theme.js';

export interface ReaderPerson {
  name: string | null;
  email: string;
}

export interface ReaderAttachment {
  id: string;
  name: string;
  sizeLabel: string;
}

export interface ReaderLabels {
  noSubject: string;
  to: string;
  attachments: string;
}

export interface ReaderProps {
  subject: string | null;
  from: ReaderPerson;
  recipients: readonly ReaderPerson[];
  dateLabel: string;
  labels: ReaderLabels;
  actions?: ReactNode;
  notice?: ReactNode;
  attachments?: readonly ReaderAttachment[];
  onOpenAttachment?: (id: string) => void;
  /** Message body, already sanitised and isolated by the application. */
  children: ReactNode;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    container: { flex: 1, backgroundColor: color.surface },
    header: { gap: space[3], padding: space[4], borderBottomWidth: 1, borderBottomColor: color.border },
    subject: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize['2xl'],
      fontWeight: fontWeight.bold,
    },
    people: { gap: 2 },
    from: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
    },
    meta: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    notice: {
      padding: space[3],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.warningSubtle,
    },
    body: { padding: space[4] },
    attachments: { gap: space[2], padding: space[4], borderTopWidth: 1, borderTopColor: color.border },
    attachmentsTitle: {
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
    },
    attachment: {
      flexDirection: 'row',
      gap: space[2],
      alignItems: 'center',
      minHeight: theme.control.lg,
      paddingHorizontal: space[3],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.md,
      backgroundColor: color.raised,
    },
    attachmentName: { flex: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

/** Reading pane: header, actions, notice, scrollable body and attachments. */
export function Reader({
  subject,
  from,
  recipients,
  dateLabel,
  labels,
  actions,
  notice,
  attachments,
  onOpenAttachment,
  children,
}: ReaderProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.subject} accessibilityRole="header">
            {subject?.trim() || labels.noSubject}
          </Text>
          <View
            style={styles.people}
            accessible
            accessibilityLabel={`${personLabel(from)}, ${labels.to}: ${recipients.map(personLabel).join(', ')}, ${dateLabel}`}
          >
            <Text style={styles.from}>{personLabel(from)}</Text>
            <Text style={styles.meta}>{`${labels.to}: ${recipients.map(personLabel).join(', ')}`}</Text>
            <Text style={styles.meta}>{dateLabel}</Text>
          </View>
          {actions}
        </View>
        {notice ? <View style={styles.notice}>{notice}</View> : null}
        <View style={styles.body}>{children}</View>
        {attachments && attachments.length > 0 ? (
          <View style={styles.attachments}>
            <Text style={styles.attachmentsTitle} accessibilityRole="header">
              {labels.attachments}
            </Text>
            {attachments.map((attachment) => (
              <Pressable
                key={attachment.id}
                accessibilityRole="button"
                accessibilityLabel={`${attachment.name}, ${attachment.sizeLabel}`}
                onPress={() => {
                  onOpenAttachment?.(attachment.id);
                }}
                style={styles.attachment}
              >
                <Text style={styles.attachmentName}>{attachment.name}</Text>
                <Text style={styles.meta}>{attachment.sizeLabel}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
