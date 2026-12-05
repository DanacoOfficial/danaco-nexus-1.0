// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/contact-picker.tsx
// Responsibility:   Implements contact-picker.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { isEmailAddress, personLabel } from '../web/format.js';
import { Chip } from './chip.js';
import { type NativeTheme, useStyles, useTheme } from './theme.js';

export { isEmailAddress };

export interface Contact {
  id: string;
  name: string | null;
  email: string;
}

export interface ContactPickerLabels {
  field: string;
  remove: (display: string) => string;
  noResults: string;
  invalid: (value: string) => string;
}

export interface ContactPickerProps {
  selected: readonly Contact[];
  suggestions: readonly Contact[];
  query: string;
  labels: ContactPickerLabels;
  onQueryChange: (query: string) => void;
  onChange: (selected: readonly Contact[]) => void;
  allowFreeform?: boolean;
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
    box: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[1],
      minHeight: theme.control.lg,
      paddingHorizontal: space[2],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.md,
      backgroundColor: color.surface,
    },
    invalid: { borderColor: color.textDanger },
    input: {
      flex: 1,
      minWidth: 120,
      minHeight: theme.control.lg,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
    },
    list: {
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.md,
      backgroundColor: color.raised,
    },
    option: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: space[3],
      minHeight: theme.control.lg,
      alignItems: 'center',
      paddingHorizontal: space[3],
    },
    name: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    email: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    empty: {
      padding: space[3],
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
    },
    error: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
  } as const;
}

/** Recipient field: chips for chosen contacts, a text field and a list of suggestions below it. */
export function ContactPicker({
  selected,
  suggestions,
  query,
  labels,
  onQueryChange,
  onChange,
  allowFreeform = true,
}: ContactPickerProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [error, setError] = useState<string | undefined>(undefined);
  const taken = new Set(selected.map((contact) => contact.email.toLowerCase()));
  const options = suggestions.filter((contact) => !taken.has(contact.email.toLowerCase()));
  const typed = query.trim();

  const add = (contact: Contact) => {
    onChange([...selected, contact]);
    onQueryChange('');
    setError(undefined);
  };

  const commit = (value: string) => {
    const candidate = value.trim();
    if (!candidate) return;
    if (!allowFreeform || !isEmailAddress(candidate)) {
      onQueryChange(candidate);
      setError(labels.invalid(candidate));
      return;
    }
    if (taken.has(candidate.toLowerCase())) onQueryChange('');
    else add({ id: candidate, name: null, email: candidate });
  };

  const change = (text: string) => {
    setError(undefined);
    if (/[,;]$/.test(text) && text.length > 1) commit(text.slice(0, -1));
    else onQueryChange(text);
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{labels.field}</Text>
      <View style={[styles.box, error !== undefined && styles.invalid]}>
        {selected.map((contact) => (
          <Chip
            key={contact.id}
            title={personLabel(contact)}
            removeLabel={labels.remove(personLabel(contact))}
            onRemove={() => {
              onChange(selected.filter((item) => item.id !== contact.id));
            }}
          />
        ))}
        <TextInput
          accessibilityLabel={labels.field}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={query}
          onChangeText={change}
          onSubmitEditing={() => {
            commit(query);
          }}
          submitBehavior="submit"
          placeholderTextColor={theme.color.textTertiary}
          style={styles.input}
        />
      </View>
      {typed ? (
        <View style={styles.list} accessibilityRole="list">
          {options.map((contact) => (
            <Pressable
              key={contact.id}
              accessibilityRole="button"
              accessibilityLabel={`${personLabel(contact)}, ${contact.email}`}
              onPress={() => {
                add(contact);
              }}
              style={styles.option}
            >
              <Text style={styles.name}>{personLabel(contact)}</Text>
              {contact.name ? <Text style={styles.email}>{contact.email}</Text> : null}
            </Pressable>
          ))}
          {options.length === 0 ? <Text style={styles.empty}>{labels.noResults}</Text> : null}
        </View>
      ) : null}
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
