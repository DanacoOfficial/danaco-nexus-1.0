// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/editor.tsx
// Responsibility:   Implements editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface EditorProps {
  label: string;
  fields: ReactNode;
  toolbar?: ReactNode;
  /** The editable surface; the editing engine stays in the application. */
  children: ReactNode;
  footer: ReactNode;
  status?: string;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    container: { flex: 1, backgroundColor: color.surface },
    fields: { gap: space[3], padding: space[4], borderBottomWidth: 1, borderBottomColor: color.border },
    toolbar: {
      padding: space[2],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      backgroundColor: color.subtle,
    },
    surface: { flexGrow: 1, minHeight: 192, padding: space[4] },
    footer: { gap: space[2], padding: space[3], borderTopWidth: 1, borderTopColor: color.border },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    status: {
      minHeight: fontSize.sm + 4,
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
    },
  } as const;
}

/** Compose layout. On iOS the footer rises above the keyboard. */
export function Editor({ label, fields, toolbar, children, footer, status }: EditorProps) {
  const styles = useStyles(createStyles);
  return (
    <KeyboardAvoidingView
      accessibilityLabel={label}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.fields}>{fields}</View>
        {toolbar ? <View style={styles.toolbar}>{toolbar}</View> : null}
        <View style={styles.surface}>{children}</View>
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.actions}>{footer}</View>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status ?? ''}
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
