// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/compose-assistant.tsx
// Responsibility:   Implements compose-assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Input, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { askForText, describeError } from '@nexus-mail/client-core';
import { auth, endpoints } from '../runtime/auth';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

export interface ComposeAssistantProps {
  /** The text of the message being written. */
  currentText: string;
  /** Puts the assistant's text into the message: in place of what is there, or added to it. */
  apply: (text: string, mode: 'replace' | 'insert') => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    box: { gap: space[2], paddingHorizontal: space[4], paddingBottom: space[3] },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    result: {
      padding: space[3],
      borderRadius: theme.radius.md,
      backgroundColor: color.subtle,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
    },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

/** "Help me write", "Correct" and "Shorten" in the editor; the result is shown first and applied only on request. */
export function ComposeAssistant({ currentText, apply }: ComposeAssistantProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const { streamingFetch } = useAccount();
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  const ask = async (task: 'compose_help' | 'improve' | 'shorten') => {
    const text = currentText.trim();
    if (task !== 'compose_help' && !text) {
      setProblem(t('assistant.composeEmpty'));
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setProblem(null);
    setResult(null);
    try {
      const answer = await askForText(
        { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: streamingFetch },
        task === 'compose_help'
          ? { task, question: instruction.trim(), ...(text ? { text } : {}) }
          : { task, text },
        controller.signal,
      );
      setResult(answer);
    } catch (error) {
      if (controller.signal.aborted) return;
      const human = describeError(error);
      setProblem(t(human.key, human.params));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.box}>
      <Input label={t('assistant.composeInstruction')} value={instruction} onChangeText={setInstruction} />
      <View style={styles.row}>
        <Button
          title={t('assistant.composeHelp')}
          size="sm"
          disabled={busy || !instruction.trim()}
          onPress={() => void ask('compose_help')}
        />
        <Button
          title={t('assistant.composeImprove')}
          size="sm"
          disabled={busy}
          onPress={() => void ask('improve')}
        />
        <Button
          title={t('assistant.composeShorten')}
          size="sm"
          disabled={busy}
          onPress={() => void ask('shorten')}
        />
      </View>
      {busy ? <Text style={styles.result}>{t('assistant.thinking')}</Text> : null}
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      {result ? (
        <>
          <Text style={styles.result} selectable>
            {result}
          </Text>
          <View style={styles.row}>
            <Button
              title={t('assistant.replaceText')}
              variant="primary"
              size="sm"
              onPress={() => {
                apply(result, 'replace');
                setResult(null);
              }}
            />
            <Button
              title={t('assistant.insertText')}
              size="sm"
              onPress={() => {
                apply(result, 'insert');
                setResult(null);
              }}
            />
            <Button
              title={t('assistant.discard')}
              size="sm"
              onPress={() => {
                setResult(null);
              }}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
