// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/assistant-panel.tsx
// Responsibility:   Implements assistant-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { Button } from './button.js';
import { Chip } from './chip.js';
import { type NativeTheme, useStyles, useTheme } from './theme.js';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  streaming?: boolean;
}

export interface AssistantPanelLabels {
  title: string;
  composer: string;
  placeholder: string;
  send: string;
  stop: string;
  empty: string;
  you: string;
  assistant: string;
  retry: string;
}

export interface AssistantPanelProps {
  messages: readonly AssistantMessage[];
  suggestions?: readonly string[];
  busy?: boolean;
  error?: string;
  labels: AssistantPanelLabels;
  onSend: (text: string) => void;
  onStop?: () => void;
  onRetry?: () => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    container: { flex: 1, backgroundColor: color.surface },
    title: {
      padding: space[4],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
    },
    log: { flexGrow: 1, gap: space[3], padding: space[4] },
    empty: {
      alignSelf: 'center',
      maxWidth: 320,
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      textAlign: 'center',
    },
    bubble: {
      maxWidth: '90%',
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderRadius: radius.lg,
    },
    user: { alignSelf: 'flex-end', backgroundColor: color.accent },
    assistant: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.raised,
    },
    text: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md, lineHeight: 22 },
    userText: { color: color.onAccent },
    error: {
      gap: space[2],
      alignItems: 'flex-start',
      padding: space[3],
      borderWidth: 1,
      borderColor: color.textDanger,
      borderRadius: radius.md,
      backgroundColor: color.dangerSubtle,
    },
    errorText: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    suggestions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space[2],
      paddingHorizontal: space[4],
      paddingBottom: space[3],
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: space[2],
      padding: space[3],
      borderTopWidth: 1,
      borderTopColor: color.border,
    },
    input: {
      flex: 1,
      minHeight: theme.control.lg,
      maxHeight: 120,
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderWidth: 1,
      borderColor: color.borderStrong,
      borderRadius: radius.md,
      backgroundColor: color.surface,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
    },
  } as const;
}

/** Assistant conversation: log, suggestions and composer. Requests go through the callbacks. */
export function AssistantPanel({
  messages,
  suggestions = [],
  busy = false,
  error,
  labels,
  onSend,
  onStop,
  onRetry,
}: AssistantPanelProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [draft, setDraft] = useState('');
  const log = useRef<ScrollView>(null);

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    onSend(text);
    setDraft('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {labels.title}
      </Text>
      <ScrollView
        ref={log}
        contentContainerStyle={styles.log}
        onContentSizeChange={() => log.current?.scrollToEnd({ animated: false })}
        accessibilityLiveRegion="polite"
      >
        {messages.length === 0 ? <Text style={styles.empty}>{labels.empty}</Text> : null}
        {messages.map((message) => (
          <View
            key={message.id}
            accessible
            accessibilityLabel={`${message.role === 'user' ? labels.you : labels.assistant}: ${message.text}`}
            style={[styles.bubble, styles[message.role]]}
          >
            <Text style={[styles.text, message.role === 'user' && styles.userText]}>
              {message.streaming ? `${message.text}…` : message.text}
            </Text>
          </View>
        ))}
        {error ? (
          <View style={styles.error} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            {onRetry ? <Button title={labels.retry} size="sm" onPress={onRetry} /> : null}
          </View>
        ) : null}
      </ScrollView>
      {messages.length === 0 && suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <Chip
              key={suggestion}
              title={suggestion}
              onPress={() => {
                onSend(suggestion);
              }}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.composer}>
        <TextInput
          accessibilityLabel={labels.composer}
          placeholder={labels.placeholder}
          placeholderTextColor={theme.color.textTertiary}
          multiline
          value={draft}
          onChangeText={setDraft}
          style={styles.input}
        />
        {busy && onStop ? (
          <Button title={labels.stop} onPress={onStop} />
        ) : (
          <Button title={labels.send} variant="primary" disabled={!draft.trim() || busy} onPress={send} />
        )}
      </View>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
