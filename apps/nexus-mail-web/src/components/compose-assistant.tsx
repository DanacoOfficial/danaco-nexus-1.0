// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-assistant.tsx
// Responsibility:   Implements compose-assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  type AssistantFailure,
  type AssistantMail,
  askForText,
  type RunAssistant,
  runAssistant,
} from '../client/assistant';
import type { MessageKey } from '../i18n/messages';

export interface ComposeAssistantProps {
  t: Record<MessageKey, string>;
  /** The text of the message being written, as plain text. */
  currentText: () => string;
  /** Puts the assistant's text into the message: in place of what is there, or added to it. */
  apply: (text: string, mode: 'replace' | 'insert') => void;
  /** The conversation this message answers; empty for a new message. */
  context: AssistantMail[];
  run?: RunAssistant;
}

const button = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover disabled:opacity-50';

/** "Help me write", "Correct" and "Shorten" in the editor; the result is shown first and applied only on request. */
export function ComposeAssistant({
  t,
  currentText,
  apply,
  context,
  run = runAssistant,
}: ComposeAssistantProps) {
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

  const failures: Record<AssistantFailure, string> = {
    interrupted: t.assistantInterrupted,
    unavailable: t.assistantUnavailable,
    'rate-limited': t.assistantRateLimited,
    'signed-out': t.assistantSignedOut,
    'sign-in-required': t.assistantSignInRequired,
    'plan-required': t.assistantPlanRequired,
    'credits-exhausted': t.assistantCreditsExhausted,
    busy: t.assistantBusy,
    'too-large': t.assistantTooLarge,
    failed: t.assistantFailed,
  };

  async function ask(task: 'compose_help' | 'improve' | 'shorten') {
    const text = currentText().trim();
    if (task !== 'compose_help' && !text) {
      setProblem(t.assistantComposeEmpty);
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
        task === 'compose_help'
          ? {
              task,
              question: instruction.trim(),
              ...(text ? { text } : {}),
              ...(context.length > 0 ? { messages: context } : {}),
            }
          : { task, text },
        run,
        controller.signal,
      );
      if (answer.failure) setProblem(failures[answer.failure]);
      else setResult(answer.text);
    } catch {
      if (!controller.signal.aborted) setProblem(t.assistantFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={t.assistant} className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (instruction.trim()) void ask('compose_help');
        }}
      >
        <input
          aria-label={t.assistantComposeInstruction}
          placeholder={t.assistantComposeInstruction}
          className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5"
          value={instruction}
          maxLength={2000}
          onChange={(event) => {
            setInstruction(event.target.value);
          }}
        />
        <button type="submit" className={button} disabled={busy || !instruction.trim()}>
          {t.assistantComposeHelp}
        </button>
        <button
          type="button"
          className={button}
          disabled={busy}
          onClick={() => {
            void ask('improve');
          }}
        >
          {t.assistantComposeImprove}
        </button>
        <button
          type="button"
          className={button}
          disabled={busy}
          onClick={() => {
            void ask('shorten');
          }}
        >
          {t.assistantComposeShorten}
        </button>
      </form>
      {busy ? <p aria-live="polite">{t.assistantThinking}</p> : null}
      {problem ? <p role="alert">{problem}</p> : null}
      {result !== null ? (
        <div className="flex flex-col gap-2">
          <div
            className="whitespace-pre-wrap rounded-lg bg-canvas p-3"
            data-testid="compose-assistant-result"
          >
            {result}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                apply(result, 'replace');
                setResult(null);
              }}
            >
              {t.assistantReplaceText}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                apply(result, 'insert');
                setResult(null);
              }}
            >
              {t.assistantInsertText}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setResult(null);
              }}
            >
              {t.assistantDiscard}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
