// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/compose-assistant/compose-assistant.tsx
// Responsibility:   Implements compose-assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useRef, useState } from 'react';
import { Button, Input } from '@nexus-mail/design-system/web';
import { askForText, type AssistantMail, type ClientTranslator, describeError } from '@nexus-mail/client-core';
import './compose-assistant.css';
import { auth, endpoints, http } from '../../runtime.js';

export interface ComposeAssistantProps {
  /** The text of the message being written, as plain text. */
  currentText: () => string;
  /** Puts the assistant's text into the message: in place of what is there, or added to it. */
  apply: (text: string, mode: 'replace' | 'insert') => void;
  /** The conversation this message answers; empty for a new message. */
  context: AssistantMail[];
  translator: ClientTranslator;
  /** Called when the server no longer accepts the session; the message about it is shown in any case. */
  onSignedOut?: () => void;
}

/**
 * "Help me write", "Correct" and "Shorten" in the editor; the result is shown first and applied only on request.
 * The message window has no services of the main window, so everything comes in through the properties.
 */
export function ComposeAssistant({ currentText, apply, context, translator, onSignedOut }: ComposeAssistantProps) {
  const t = translator.t;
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
    const text = currentText().trim();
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
        { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: http },
        task === 'compose_help'
          ? {
              task,
              question: instruction.trim(),
              ...(text ? { text } : {}),
              ...(context.length > 0 ? { messages: context } : {}),
            }
          : { task, text },
        controller.signal,
      );
      setResult(answer);
    } catch (error) {
      if (controller.signal.aborted) return;
      const human = describeError(error);
      if (human.signIn) onSignedOut?.();
      setProblem(t(human.key, human.params));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="compose-assistant" aria-label={t('assistant.name')}>
      <Input
        label={t('assistant.composeInstruction')}
        value={instruction}
        maxLength={2000}
        onChange={(event) => {
          setInstruction(event.target.value);
        }}
      />
      <Button size="sm" disabled={busy || !instruction.trim()} onClick={() => void ask('compose_help')}>
        {t('assistant.composeHelp')}
      </Button>
      <Button size="sm" disabled={busy} onClick={() => void ask('improve')}>
        {t('assistant.composeImprove')}
      </Button>
      <Button size="sm" disabled={busy} onClick={() => void ask('shorten')}>
        {t('assistant.composeShorten')}
      </Button>
      {busy ? <p role="status">{t('assistant.thinking')}</p> : null}
      {problem ? (
        <p role="alert" className="compose-assistant-problem">
          {problem}
        </p>
      ) : null}
      {result ? (
        <div className="compose-assistant-result">
          <p className="compose-assistant-text">{result}</p>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              apply(result, 'replace');
              setResult(null);
            }}
          >
            {t('assistant.replaceText')}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              apply(result, 'insert');
              setResult(null);
            }}
          >
            {t('assistant.insertText')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setResult(null);
            }}
          >
            {t('assistant.discard')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
