// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/toolbar.tsx
// Responsibility:   Implements toolbar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface ToolbarProps {
  label: string;
  children: ReactNode;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    toolbar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[1],
      padding: space[1],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.md,
      backgroundColor: color.surface,
    },
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: theme.control.lg,
      minHeight: theme.control.lg,
      paddingHorizontal: space[2],
      borderRadius: radius.sm,
    },
    pressed: { backgroundColor: color.selected },
    hover: { backgroundColor: color.hover },
    label: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.medium,
    },
    labelPressed: { color: color.textAccent },
    disabled: { opacity: 0.5 },
    separator: { alignSelf: 'stretch', width: 1, marginVertical: space[1], backgroundColor: color.border },
  } as const;
}

export function Toolbar({ label, children }: ToolbarProps) {
  const styles = useStyles(createStyles);
  return (
    <View accessibilityRole="toolbar" accessibilityLabel={label} style={styles.toolbar}>
      {children}
    </View>
  );
}

export interface ToolbarButtonProps {
  title: string;
  onPress: () => void;
  /** Accessible name when the title is only a symbol. */
  label?: string;
  /** Toggle state; omit for a plain action. */
  pressed?: boolean;
  disabled?: boolean;
}

export function ToolbarButton({ title, onPress, label, pressed, disabled = false }: ToolbarButtonProps) {
  const styles = useStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected: pressed, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed: touching }) => [
        styles.button,
        pressed === true && styles.pressed,
        touching && styles.hover,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, pressed === true && styles.labelPressed]}>{title}</Text>
    </Pressable>
  );
}

export function ToolbarSeparator() {
  const styles = useStyles(createStyles);
  return (
    <View
      style={styles.separator}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
