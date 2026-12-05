// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/select.tsx
// Responsibility:   Implements select.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Dialog } from './dialog.js';
import { type NativeTheme, useStyles } from './theme.js';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label: string;
  value: string | null;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  /** Accessible name of the close button of the option list. */
  closeLabel: string;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    field: { gap: space[1] },
    label: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.semibold,
    },
    control: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: theme.control.lg,
      paddingHorizontal: space[3],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.md,
      backgroundColor: color.surface,
    },
    invalid: { borderColor: color.textDanger },
    value: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.lg },
    placeholder: { color: color.textTertiary },
    error: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    option: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: theme.control.lg,
      alignItems: 'center',
      paddingHorizontal: space[2],
      borderRadius: radius.sm,
    },
    selected: { backgroundColor: color.selected },
    optionText: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.lg },
    disabled: { opacity: 0.5 },
  } as const;
}

/** Field that opens a list of options in a sheet; options are radio buttons for assistive technology. */
export function Select({ label, value, options, onChange, placeholder, error, closeLabel }: SelectProps) {
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: current?.label ?? placeholder ?? '' }}
        onPress={() => {
          setOpen(true);
        }}
        style={[styles.control, error !== undefined && styles.invalid]}
      >
        <Text style={[styles.value, !current && styles.placeholder]}>
          {current?.label ?? placeholder ?? ''}
        </Text>
        <Text style={styles.placeholder}>▾</Text>
      </Pressable>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Dialog
        visible={open}
        placement="bottom"
        title={label}
        closeLabel={closeLabel}
        onClose={() => {
          setOpen(false);
        }}
      >
        {options.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: option.value === value, disabled: option.disabled === true }}
            disabled={option.disabled}
            onPress={() => {
              onChange(option.value);
              setOpen(false);
            }}
            style={[
              styles.option,
              option.value === value && styles.selected,
              option.disabled === true && styles.disabled,
            ]}
          >
            <Text style={styles.optionText}>{option.label}</Text>
            {option.value === value ? <Text style={styles.optionText}>✓</Text> : null}
          </Pressable>
        ))}
      </Dialog>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
