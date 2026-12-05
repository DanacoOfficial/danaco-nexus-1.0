// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/input.tsx
// Responsibility:   Implements input.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type KeyboardTypeOptions, Text, TextInput, View } from 'react-native';
import { type NativeTheme, useStyles, useTheme } from './theme.js';

export interface InputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  editable?: boolean;
  onSubmitEditing?: () => void;
  testID?: string;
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
    input: {
      minHeight: theme.control.lg,
      paddingHorizontal: space[3],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.md,
      backgroundColor: color.surface,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
    },
    multiline: { minHeight: theme.control.lg * 2, paddingVertical: space[2], textAlignVertical: 'top' },
    invalid: { borderColor: color.textDanger },
    disabled: { backgroundColor: color.subtle, color: color.textTertiary },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    error: {
      color: color.textDanger,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.medium,
    },
  } as const;
}

/** Text field with a visible label; the label is also the accessible name and the error is announced. */
export function Input({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  multiline = false,
  secureTextEntry = false,
  keyboardType,
  autoCapitalize,
  editable = true,
  onSubmitEditing,
  testID,
}: InputProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.color.textTertiary}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        editable={editable}
        onSubmitEditing={onSubmitEditing}
        testID={testID}
        style={[
          styles.input,
          multiline && styles.multiline,
          error !== undefined && styles.invalid,
          !editable && styles.disabled,
        ]}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
