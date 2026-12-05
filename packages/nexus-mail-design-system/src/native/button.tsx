// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/button.tsx
// Responsibility:   Implements button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { type NativeTheme, useStyles, useTheme } from './theme.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight, control } = theme;
  return {
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[2],
      borderWidth: 1,
      borderColor: 'transparent',
      borderRadius: radius.md,
      paddingHorizontal: space[4],
    },
    primary: { backgroundColor: color.accent },
    secondary: { backgroundColor: color.raised, borderColor: color.borderStrong },
    ghost: { backgroundColor: 'transparent' },
    danger: { backgroundColor: color.textDanger },
    sm: { minHeight: control.md },
    md: { minHeight: control.lg },
    lg: { minHeight: control.lg + space[2], paddingHorizontal: space[5] },
    pressed: { opacity: 0.85 },
    disabled: { opacity: 0.5 },
    label: { fontFamily: theme.fontFamily, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
    labelLarge: { fontSize: fontSize.lg },
  } as const;
}

/** Text colour of the label for a variant. */
export function labelColor(theme: NativeTheme, variant: ButtonVariant): string {
  return variant === 'primary' || variant === 'danger' ? theme.color.onAccent : theme.color.text;
}

export function Button({
  title,
  onPress,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  accessibilityLabel,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const inactive = disabled || loading;
  const color = labelColor(theme, variant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        styles[size],
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color={color} size="small" /> : icon}
      <Text style={[styles.label, size === 'lg' && styles.labelLarge, { color }]}>{title}</Text>
    </Pressable>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
