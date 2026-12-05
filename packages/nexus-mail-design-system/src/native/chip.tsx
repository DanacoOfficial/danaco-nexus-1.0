// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/chip.tsx
// Responsibility:   Implements chip.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Pressable, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface ChipProps {
  title: string;
  onPress?: () => void;
  /** Toggle state for filter chips; omit for an action chip. */
  selected?: boolean;
  /** Adds a remove button with this accessible name. */
  removeLabel?: string;
  onRemove?: () => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: theme.control.lg,
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.full,
      backgroundColor: color.surface,
    },
    selected: { borderColor: color.accent, backgroundColor: color.selected },
    body: { justifyContent: 'center', minHeight: theme.control.lg, paddingHorizontal: space[3] },
    label: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.medium,
    },
    labelSelected: { color: color.textAccent },
    remove: {
      alignItems: 'center',
      justifyContent: 'center',
      width: theme.control.lg,
      height: theme.control.lg,
    },
    removeText: { color: color.textSecondary, fontSize: fontSize.lg },
  } as const;
}

export function Chip({ title, onPress, selected, removeLabel, onRemove }: ChipProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.chip, selected === true && styles.selected]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ selected }}
        onPress={onPress}
        style={styles.body}
      >
        <Text style={[styles.label, selected === true && styles.labelSelected]}>{title}</Text>
      </Pressable>
      {removeLabel && onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeLabel}
          onPress={onRemove}
          style={styles.remove}
        >
          <Text style={styles.removeText}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
