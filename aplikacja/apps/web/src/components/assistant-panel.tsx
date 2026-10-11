'use client';

import type { Email } from '@nexus-mail/jmap-client';
import { useEffect, useRef, useState } from 'react';
import {
  type AssistantEvent,
  type AssistantMail,
  type AssistantTask,
  type ProposedAction,
  runAssistant,
} from '../client/assistant';
import type { MessageKey } from '../i18n/messages';
import { messageText as bodyText } from '@nexus-mail/domain';

export interface AssistantPanelProps {
  t: Record<MessageKey, string>;
  /** The opened conversation, oldest first; nothing else is ever sent to the assistant. */
  conversation: Email[];
  onClose: () => void;
  /** Opens the proposed reply in the composer; the user reviews and sends it. */
  onDraft: (draft: { to: string[]; subject: string; text: string }) => void;
  /** Adds the proposed event after the user confirmed it; resolves when saved. */
  onEvent: (event: { title: string; start: string; durationMinutes: number }) => Promise<void>;
  run?: typeof runAssistant;
}

export function toAssistantMail(email: Email): AssistantMail {
  const address = (list: Email['from']) => (list ?? []).map((entry) => entry.email);
  return {
    from: address(email.from)[0] ?? '',
    to: address(email.to),
    subject: email.subject ?? '',
    date: email.receivedAt,
    text: bodyText(email),
  };
}

type Status = 'idle' | 'running' | 'done' | (AssistantEvent & { type: 'error' });

/**
 * The assistant ("Copilot" in the interface, ADR-0012/0024). It runs only when the user picks a task,
 * sends only the opened conversation, and turns proposals into actions only after confirmation.
 */
export function AssistantPanel({
  t,
  conversation,
  onClose,
  onDraft,
  onEvent,
  run = runAssistant,
}: AssistantPanelProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [text, setText] = useState('');
  const [actions, setActions] = useState<ProposedAction[]>([]);
  const [question, setQuestion] = useState('');
  const [added, setAdded] = useState<number[]>([]);
  const abort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  function start(task: AssistantTask) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setStatus('running');
    setText('');
    setActions([]);
    setAdded([]);
    run(
      task,
      conversation.map(toAssistantMail),
      task === 'ask' ? question.trim() : undefined,
      (event) => {
        if (event.type === 'text') setText((current) => current + event.text);
        if (event.type === 'actions') setActions(event.actions);
        if (event.type === 'done') {
          setText(event.text);
          setStatus('done');
        }
        if (event.type === 'error') setStatus(event);
      },
      { signal: controller.signal },
    ).catch(() => {
      if (!controller.signal.aborted) setStatus({ type: 'error', reason: 'failed' });
    });
  }

  const failure =
    typeof status === 'object'
      ? {
          interrupted: t.assistantInterrupted,
          unavailable: t.assistantUnavailable,
          'rate-limited': t.assistantRateLimited,
          'signed-out': t.assistantSignedOut,
          failed: t.assistantFailed,
        }[status.reason]
      : null;
  const button = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover disabled:opacity-50';
  return (
    <section
      role="dialog"
      aria-labelledby="nm-assistant-title"
      className="nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(520px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl"
    >
      <h2 id="nm-assistant-title" className="text-lg font-semibold">
        {t.assistant}
      </h2>
      <p className="text-sm text-muted">{t.assistantPrivacy}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          disabled={status === 'running'}
          onClick={() => {
            start('summarize');
          }}
        >
          {t.assistantSummarize}
        </button>
        <button
          type="button"
          className={button}
          disabled={status === 'running'}
          onClick={() => {
            start('reply');
          }}
        >
          {t.assistantReply}
        </button>
        <button
          type="button"
          className={button}
          disabled={status === 'running'}
          onClick={() => {
            start('event');
          }}
        >
          {t.assistantEvent}
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) start('ask');
        }}
      >
        <input
          aria-label={t.assistantQuestion}
          placeholder={t.assistantQuestion}
          className="flex-1 rounded-lg border border-line bg-canvas px-3 py-2"
          value={question}
          maxLength={2000}
          onChange={(event) => {
            setQuestion(event.target.value);
          }}
        />
        <button type="submit" className={button} disabled={status === 'running' || !question.trim()}>
          {t.assistantAsk}
        </button>
      </form>
      {status === 'running' && !text ? <p aria-live="polite">{t.assistantThinking}</p> : null}
      {text ? (
        <div
          aria-live="polite"
          className="whitespace-pre-wrap rounded-lg bg-canvas p-3"
          data-testid="assistant-answer"
        >
          {text}
        </div>
      ) : null}
      {failure ? <p role="alert">{failure}</p> : null}
      {actions.map((action, index) =>
        action.type === 'draft_reply' ? (
          <div key={index} className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <p className="font-medium">{t.assistantDraftProposal}</p>
            <p className="text-sm">
              {t.to}: {action.to.join(', ')}
            </p>
            {action.unknownRecipients ? (
              <p role="alert" className="text-sm">
                {t.assistantUnknownRecipients}: {action.unknownRecipients.join(', ')}
              </p>
            ) : null}
            <button
              type="button"
              className={button}
              onClick={() => {
                onDraft({ to: action.to, subject: action.subject, text: action.body });
              }}
            >
              {t.assistantUseDraft}
            </button>
          </div>
        ) : (
          <div key={index} className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <p className="font-medium">{t.assistantEventProposal}</p>
            <p className="text-sm">
              {action.title} — {action.start.replace('T', ' ').slice(0, 16)} ({action.durationMinutes} min)
            </p>
            <button
              type="button"
              className={button}
              disabled={added.includes(index)}
              onClick={() => {
                onEvent({
                  title: action.title,
                  start: action.start,
                  durationMinutes: action.durationMinutes,
                }).then(
                  () => {
                    setAdded((current) => [...current, index]);
                  },
                  () => {
                    setStatus({ type: 'error', reason: 'failed' });
                  },
                );
              }}
            >
              {added.includes(index) ? t.assistantEventAdded : t.assistantAddEvent}
            </button>
          </div>
        ),
      )}
      <button type="button" className="self-end rounded-lg px-3 py-1.5 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}
