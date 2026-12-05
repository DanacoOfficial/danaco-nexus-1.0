// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/empty-state.tsx
// Responsibility:   Implements empty-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    container: { alignItems: 'center', gap: space[2], padding: space[8] },
    icon: {
      alignItems: 'center',
      justifyContent: 'center',
      width: space[12],
      height: space[12],
      marginBottom: space[2],
      borderRadius: radius.full,
      backgroundColor: color.subtle,
    },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      textAlign: 'center',
    },
    description: {
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      lineHeight: 22,
      textAlign: 'center',
    },
    action: { marginTop: space[3] },
  } as const;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  const styles = useStyles(createStyles);
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={description ? `${title}. ${description}` : title}
    >
      {icon ? (
        <View style={styles.icon} importantForAccessibility="no-hide-descendants">
          {icon}
        </View>
      ) : null}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
