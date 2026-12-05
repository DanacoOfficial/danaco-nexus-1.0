// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/assistant-panel.tsx
// Responsibility:   Implements assistant-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { isEncrypted } from '@nexus-mail/domain';
import type { Email } from '@nexus-mail/jmap-client';
import { useEffect, useRef, useState } from 'react';
import {
  type AssistantCalendarItem,
  type AssistantEvent,
  type AssistantFailure,
  type AssistantMail,
  type AssistantRequest,
  type AssistantTone,
  type ProposedAction,
  runAssistant,
} from '../client/assistant';
import { toAssistantMail } from '@nexus-mail/client-core';
import type { MessageKey } from '../i18n/messages';

export { toAssistantMail } from '@nexus-mail/client-core';

/** What the panel needs from the app to gather material and to carry out what the person confirmed. */
export interface AssistantHost {
  /** The best matches in the whole mailbox for a question. */
  searchMailbox: (question: string) => Promise<AssistantMail[]>;
  /** The newest unread messages of the inbox. */
  unread: () => Promise<AssistantMail[]>;
  /** The coming week; null when the account has no calendar. */
  calendar: (() => Promise<AssistantCalendarItem[]>) | null;
  categories: { id: string; name: string }[];
  timeZone: string;
  now: () => Date;
  addEvent: (event: { title: string; start: string; durationMinutes: number }) => Promise<void>;
  addTask: (task: { title: string; due?: string | undefined; notes?: string | undefined }) => Promise<void>;
  reschedule: (move: { eventId: string; start: string; durationMinutes: number }) => Promise<void>;
  categorize: (emailId: string, categoryId: string) => Promise<void>;
}

export interface AssistantPanelProps {
  t: Record<MessageKey, string>;
  /** The opened conversation, oldest first; empty when the panel was opened without a message. */
  conversation: Email[];
  host: AssistantHost;
  onClose: () => void;
  /** Opens a proposed reply in the composer; the user reviews and sends it. */
  onDraft: (draft: { to: string[]; subject: string; text: string }) => void;
  run?: typeof runAssistant;
}

type Status = 'idle' | 'running' | 'done' | { failure: AssistantFailure };

const TONES: AssistantTone[] = ['formal', 'friendly', 'concise', 'confident'];
const LANGUAGES = ['English', 'Polski', 'Deutsch', 'Français', 'Español'];
const button = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover disabled:opacity-50';
const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

/**
 * The assistant ("Nexus" in the interface). It runs only when the person picks a task, sends only the
 * material that task needs, and turns proposals into changes only after the person confirms each one.
 */
export function AssistantPanel({
  t,
  conversation,
  host,
  onClose,
  onDraft,
  run = runAssistant,
}: AssistantPanelProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [text, setText] = useState('');
  const [actions, setActions] = useState<ProposedAction[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [mailboxQuestion, setMailboxQuestion] = useState('');
  const [threadQuestion, setThreadQuestion] = useState('');
  const [tone, setTone] = useState<AssistantTone>('formal');
  const [language, setLanguage] = useState(LANGUAGES[0] ?? 'English');
  const [duration, setDuration] = useState(30);
  const [meeting, setMeeting] = useState('');
  const [events, setEvents] = useState<AssistantCalendarItem[]>([]);
  const [moving, setMoving] = useState('');
  const [when, setWhen] = useState('');
  const [problem, setProblem] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const last = conversation[conversation.length - 1];
  // The content of an encrypted message never leaves the browser: it is left out of every request.
  const encrypted = conversation.some(isEncrypted);
  const material = conversation.filter((email) => !isEncrypted(email)).map(toAssistantMail);
  const running = status === 'running';
  const toneLabels: Record<AssistantTone, string> = {
    formal: t.assistantToneFormal,
    friendly: t.assistantToneFriendly,
    concise: t.assistantToneConcise,
    confident: t.assistantToneConfident,
  };

  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!host.calendar) return;
    host.calendar().then(setEvents, () => {
      setEvents([]);
    });
  }, [host]);

  async function start(request: AssistantRequest, gather?: () => Promise<Partial<AssistantRequest>>) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setStatus('running');
    setText('');
    setActions([]);
    setDone([]);
    setProblem(false);
    let full = request;
    try {
      if (gather) full = { ...request, ...(await gather()) };
    } catch {
      setStatus({ failure: 'failed' });
      return;
    }
    const base = { now: host.now().toISOString(), timeZone: host.timeZone };
    try {
      await run(
        { ...base, ...full },
        (event: AssistantEvent) => {
          if (event.type === 'text') setText((current) => current + event.text);
          if (event.type === 'actions') setActions(event.actions);
          if (event.type === 'done') {
            setText(event.text);
            setStatus('done');
          }
          if (event.type === 'error') setStatus({ failure: event.reason });
        },
        { signal: controller.signal },
      );
    } catch {
      if (!controller.signal.aborted) setStatus({ failure: 'failed' });
    }
  }

  const failure =
    typeof status === 'object'
      ? {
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
        }[status.failure]
      : null;

  async function confirm(index: number, work: () => Promise<void>) {
    setProblem(false);
    try {
      await work();
      setDone((current) => [...current, index]);
    } catch {
      setProblem(true);
    }
  }

  function card(action: ProposedAction, index: number) {
    const finished = done.includes(index);
    const wrap = (
      title: string,
      body: string,
      label: string,
      work: () => Promise<void> | void,
      warning?: string,
    ) => (
      <div key={index} className="flex flex-col gap-2 rounded-lg border border-line p-3">
        <p className="font-medium">{title}</p>
        <p className="whitespace-pre-wrap text-sm">{body}</p>
        {warning ? (
          <p role="alert" className="text-sm">
            {warning}
          </p>
        ) : null}
        <button
          type="button"
          className={`${button} self-start`}
          disabled={finished}
          onClick={() => {
            void confirm(index, async () => {
              await work();
            });
          }}
        >
          {finished ? t.assistantDone : label}
        </button>
      </div>
    );
    const when = (value: string) => value.replace('T', ' ').slice(0, 16);
    switch (action.type) {
      case 'draft_reply':
        return wrap(
          t.assistantDraftProposal,
          `${t.to}: ${action.to.join(', ')}\n${action.body}`,
          t.assistantUseDraft,
          () => {
            onDraft({ to: action.to, subject: action.subject, text: action.body });
          },
          action.unknownRecipients
            ? `${t.assistantUnknownRecipients}: ${action.unknownRecipients.join(', ')}`
            : undefined,
        );
      case 'quick_reply':
        return wrap(t.assistantQuickReply, action.text, t.assistantUseDraft, () => {
          if (last) {
            onDraft({
              to: [(last.replyTo?.[0] ?? last.from?.[0])?.email ?? ''].filter(Boolean),
              subject: `Re: ${last.subject ?? ''}`,
              text: action.text,
            });
          }
        });
      case 'create_event':
        return wrap(
          t.assistantEventProposal,
          `${action.title} — ${when(action.start)} (${String(action.durationMinutes)} min)`,
          t.assistantAddEvent,
          () => host.addEvent(action),
        );
      case 'create_task':
        return wrap(
          t.assistantTaskProposal,
          `${action.title}${action.due ? ` — ${when(action.due)}` : ''}`,
          t.assistantAddTask,
          () => host.addTask({ title: action.title, due: action.due, notes: action.notes }),
        );
      case 'set_reminder':
        return wrap(
          t.assistantReminderProposal,
          `${action.title} — ${when(action.at)}`,
          t.assistantAddReminder,
          () => host.addTask({ title: action.title, due: action.at }),
        );
      case 'classify': {
        const category = host.categories.find((entry) => entry.id === action.category);
        return wrap(
          t.assistantClassifyProposal,
          `${category?.name ?? action.category}${action.priority ? ` · ${action.priority}` : ''}`,
          t.assistantApplyCategory,
          () => (last ? host.categorize(last.id, action.category) : Promise.resolve()),
        );
      }
      case 'reschedule_event': {
        const event = events.find((entry) => entry.id === action.eventId);
        return wrap(
          t.assistantRescheduleProposal,
          `${event?.title ?? action.eventId}: ${event ? `${when(event.start)} → ` : ''}${when(action.start)}`,
          t.assistantMoveEvent,
          () => host.reschedule(action),
        );
      }
    }
  }

  return (
    <section
      role="dialog"
      aria-labelledby="nm-assistant-title"
      className="nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(560px,calc(100vw-2rem))] flex-col gap-4 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl"
    >
      <h2 id="nm-assistant-title" className="text-lg font-semibold">
        {t.assistant}
      </h2>
      <p className="text-sm text-muted">{t.assistantPrivacy}</p>

      {encrypted ? (
        <p role="status" className="rounded-lg border border-line p-3 text-sm">
          {t.assistantEncrypted}
        </p>
      ) : null}

      {last && !encrypted ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium">{t.assistantGroupMessage}</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['summarize', t.assistantSummarize],
                ['reply', t.assistantReply],
                ['quick_replies', t.assistantQuickReplies],
                ['event', t.assistantEvent],
                ['create_task', t.assistantTask],
                ['set_reminder', t.assistantReminder],
              ] as const
            ).map(([task, label]) => (
              <button
                key={task}
                type="button"
                className={button}
                disabled={running}
                onClick={() => void start({ task, messages: material })}
              >
                {label}
              </button>
            ))}
            {host.categories.length > 0 ? (
              <button
                type="button"
                className={button}
                disabled={running}
                onClick={() =>
                  void start({ task: 'classify', messages: material, categories: host.categories })
                }
              >
                {t.assistantClassify}
              </button>
            ) : null}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (threadQuestion.trim())
                void start({ task: 'ask', messages: material, question: threadQuestion.trim() });
            }}
          >
            <input
              aria-label={t.assistantQuestionThread}
              placeholder={t.assistantQuestionThread}
              className={`${field} flex-1`}
              value={threadQuestion}
              maxLength={2000}
              onChange={(event) => {
                setThreadQuestion(event.target.value);
              }}
            />
            <button type="submit" className={button} disabled={running || !threadQuestion.trim()}>
              {t.assistantAsk}
            </button>
          </form>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">{t.assistantGroupMailbox}</legend>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const question = mailboxQuestion.trim();
            if (question) {
              void start({ task: 'ask_mailbox', question }, async () => ({
                messages: await host.searchMailbox(question),
              }));
            }
          }}
        >
          <input
            aria-label={t.assistantQuestionMailbox}
            placeholder={t.assistantQuestionMailbox}
            className={`${field} flex-1`}
            value={mailboxQuestion}
            maxLength={2000}
            onChange={(event) => {
              setMailboxQuestion(event.target.value);
            }}
          />
          <button type="submit" className={button} disabled={running || !mailboxQuestion.trim()}>
            {t.assistantAsk}
          </button>
        </form>
        <button
          type="button"
          className={`${button} self-start`}
          disabled={running}
          onClick={() => void start({ task: 'digest' }, async () => ({ messages: await host.unread() }))}
        >
          {t.assistantDigest}
        </button>
      </fieldset>

      {host.calendar ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium">{t.assistantGroupCalendar}</legend>
          <button
            type="button"
            className={`${button} self-start`}
            disabled={running}
            onClick={() => {
              const load = host.calendar;
              if (load) void start({ task: 'agenda' }, async () => ({ calendar: await load() }));
            }}
          >
            {t.assistantAgenda}
          </button>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const load = host.calendar;
              if (load) {
                void start(
                  {
                    task: 'find_slot',
                    durationMinutes: duration,
                    question: meeting.trim() || t.assistantMeetingDefault,
                  },
                  async () => ({ calendar: await load() }),
                );
              }
            }}
          >
            <label className="flex flex-col gap-1">
              {t.assistantMeetingTitle}
              <input
                className={field}
                value={meeting}
                maxLength={200}
                onChange={(event) => {
                  setMeeting(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {t.assistantDuration}
              <select
                className={field}
                value={duration}
                onChange={(event) => {
                  setDuration(Number(event.target.value));
                }}
              >
                {[15, 30, 45, 60, 90].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} min
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={button} disabled={running}>
              {t.assistantFindSlot}
            </button>
          </form>
          {events.length > 0 ? (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (moving && when.trim()) {
                  void start({ task: 'reschedule', eventId: moving, question: when.trim() }, async () => ({
                    calendar: await (host.calendar?.() ?? Promise.resolve([])),
                  }));
                }
              }}
            >
              <label className="flex flex-col gap-1">
                {t.assistantEventToMove}
                <select
                  className={field}
                  value={moving}
                  onChange={(event) => {
                    setMoving(event.target.value);
                  }}
                >
                  <option value="">—</option>
                  {events
                    .filter((entry) => !entry.id.includes('#'))
                    .map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.start.replace('T', ' ').slice(0, 16)} {entry.title}
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                {t.assistantMoveWhen}
                <input
                  className={field}
                  value={when}
                  maxLength={200}
                  onChange={(event) => {
                    setWhen(event.target.value);
                  }}
                />
              </label>
              <button type="submit" className={button} disabled={running || !moving || !when.trim()}>
                {t.assistantReschedule}
              </button>
            </form>
          ) : null}
        </fieldset>
      ) : null}

      {last && !encrypted ? (
        <fieldset className="flex flex-wrap items-end gap-2">
          <legend className="font-medium">{t.assistantGroupRewrite}</legend>
          <label className="flex flex-col gap-1">
            {t.assistantTone}
            <select
              className={field}
              value={tone}
              onChange={(event) => {
                setTone(event.target.value as AssistantTone);
              }}
            >
              {TONES.map((entry) => (
                <option key={entry} value={entry}>
                  {toneLabels[entry]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={button}
            disabled={running}
            onClick={() =>
              void start({ task: 'tone', text: material[material.length - 1]?.text ?? '', tone })
            }
          >
            {t.assistantRewrite}
          </button>
          <label className="flex flex-col gap-1">
            {t.assistantLanguage}
            <select
              className={field}
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value);
              }}
            >
              {LANGUAGES.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={button}
            disabled={running}
            onClick={() =>
              void start({ task: 'translate', text: material[material.length - 1]?.text ?? '', language })
            }
          >
            {t.assistantTranslate}
          </button>
        </fieldset>
      ) : null}

      {running && !text ? <p aria-live="polite">{t.assistantThinking}</p> : null}
      {text ? (
        <div
          aria-live="polite"
          className="whitespace-pre-wrap rounded-lg bg-canvas p-3"
          data-testid="assistant-answer"
        >
          {text}
        </div>
      ) : null}
      {status === 'done' ? <p className="text-sm text-muted">{t.assistantAnsweredByNexus}</p> : null}
      {failure ? <p role="alert">{failure}</p> : null}
      {problem ? <p role="alert">{t.assistantActionFailed}</p> : null}
      {actions.map((action, index) => card(action, index))}
      <button type="button" className="self-end rounded-lg px-3 py-1.5 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
