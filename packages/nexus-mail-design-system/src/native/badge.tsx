// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/badge.tsx
// Responsibility:   Implements badge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    badge: {
      alignSelf: 'flex-start',
      minHeight: 20,
      justifyContent: 'center',
      paddingHorizontal: space[2],
      borderRadius: radius.full,
    },
    count: { minWidth: 20, alignItems: 'center', paddingHorizontal: 6 },
    neutral: { backgroundColor: color.subtle, borderWidth: 1, borderColor: color.border },
    accent: { backgroundColor: color.selected },
    success: { backgroundColor: color.successSubtle },
    warning: { backgroundColor: color.warningSubtle },
    danger: { backgroundColor: color.dangerSubtle },
    text: { fontFamily: theme.fontFamily, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
    textNeutral: { color: color.textSecondary },
    textAccent: { color: color.textAccent },
    textSuccess: { color: color.textSuccess },
    textWarning: { color: color.textWarning },
    textDanger: { color: color.textDanger },
  } as const;
}

const TEXT = {
  neutral: 'textNeutral',
  accent: 'textAccent',
  success: 'textSuccess',
  warning: 'textWarning',
  danger: 'textDanger',
} as const;

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

/** Status label; the text always says the status, colour only reinforces it. */
export function Badge({ tone = 'neutral', children }: BadgeProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.badge, styles[tone]]}>
      <Text style={[styles.text, styles[TEXT[tone]]]}>{children}</Text>
    </View>
  );
}

export interface CountBadgeProps {
  count: number;
  max?: number;
  /** Spoken after the number, for example "nieprzeczytane wiadomości". */
  label: string;
  tone?: BadgeTone;
}

export function CountBadge({ count, max = 99, label, tone = 'accent' }: CountBadgeProps) {
  const styles = useStyles(createStyles);
  if (count <= 0) return null;
  return (
    <View
      accessible
      accessibilityLabel={`${count} ${label}`}
      style={[styles.badge, styles.count, styles[tone]]}
    >
      <Text importantForAccessibility="no" style={[styles.text, styles[TEXT[tone]]]}>
        {count > max ? `${max}+` : String(count)}
      </Text>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
