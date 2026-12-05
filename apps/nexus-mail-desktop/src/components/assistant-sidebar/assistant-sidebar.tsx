// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/assistant-sidebar/assistant-sidebar.tsx
// Responsibility:   Implements assistant-sidebar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Select } from '@nexus-mail/design-system/web';
import {
  actionCard,
  type AssistantCalendarItem,
  AssistantSession,
  type AssistantTone,
  assistantMail,
  createAssistantHost,
  mailboxWithRole,
  type MessageView,
  runAssistantRequest,
  calendarZone,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { categoryKeyword } from '@nexus-mail/domain';
import { useApp } from '../../app-context.js';
import { auth, endpoints, http } from '../../runtime.js';
import './assistant-sidebar.css';

export interface AssistantSidebarProps {
  /** The message the person has open; the assistant sees only this one and only when asked. */
  message: MessageView | null;
  onClose: () => void;
}

const TONES: AssistantTone[] = ['formal', 'friendly', 'concise', 'confident'];
const LANGUAGES = ['English', 'Polski', 'Deutsch', 'Français', 'Español'];
const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The assistant ("Nexus"): it runs only when the person picks a task, sends only the material that task needs, and
 * carries out a proposal only after the person confirms that one. It talks to the Nexus assistant service and to nothing else.
 */
export function AssistantSidebar({ message, onClose }: AssistantSidebarProps) {
  const {
    translator,
    openCompose,
    signedOut,
    ownAccount,
    account,
    mailboxes,
    categories,
    replica,
    refreshMailboxes,
    userSettings,
  } = useApp();
  const t = translator.t;
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const [threadQuestion, setThreadQuestion] = useState('');
  const [mailboxQuestion, setMailboxQuestion] = useState('');
  const [tone, setTone] = useState<AssistantTone>('formal');
  const [language, setLanguage] = useState(LANGUAGES[0] ?? 'English');
  const [duration, setDuration] = useState(30);
  const [meeting, setMeeting] = useState('');
  const [moving, setMoving] = useState('');
  const [when, setWhen] = useState('');
  const [events, setEvents] = useState<AssistantCalendarItem[]>([]);

  const session = useMemo(() => {
    const host = createAssistantHost({
      mail: account.mail,
      calendar: () => ownAccount.calendar(),
      inboxId: mailboxWithRole(mailboxes, 'inbox')?.id,
      categories,
      timeZone: zone,
      categorize: async (emailId, categoryId) => {
        await replica.repository.change({
          update: { [emailId]: { [`keywords/${categoryKeyword(categoryId)}`]: true } },
          destroy: [],
        });
        refreshMailboxes();
      },
    });
    return new AssistantSession(
      (request, onEvent, signal) =>
        runAssistantRequest(
          { url: endpoints.assistantUrl, token: () => auth.accessToken(), fetch: http },
          request,
          onEvent,
          signal,
        ),
      host,
    );
  }, [account, ownAccount, mailboxes, categories, replica, refreshMailboxes, zone]);
  const state = useObservable(session);
  const running = state.status === 'running';
  // The content of an encrypted message never leaves the device: it is left out of every task (ADR-0011).
  const encrypted = message !== null && message.encryption !== 'none';
  const readable = encrypted ? null : message;
  const material = readable ? [assistantMail(readable)] : [];

  useEffect(
    () => () => {
      session.stop();
    },
    [session],
  );
  useEffect(() => {
    void session.host.calendar?.().then(setEvents, () => {
      setEvents([]);
    });
  }, [session]);
  useEffect(() => {
    if (state.failure?.signIn) signedOut();
  }, [state.failure, signedOut]);

  const toneLabels: Record<AssistantTone, string> = {
    formal: t('assistant.toneFormal'),
    friendly: t('assistant.toneFriendly'),
    concise: t('assistant.toneConcise'),
    confident: t('assistant.toneConfident'),
  };

  return (
    <aside className="assistant-sidebar">
      <div className="assistant-sidebar-panel">
        <p className="assistant-sidebar-note">{t('assistant.privacy')}</p>
        {readable ? (
          <fieldset className="assistant-sidebar-group">
            <legend>{t('assistant.groupMessage')}</legend>
            {(
              [
                ['summarize', t('assistant.summarize')],
                ['reply', t('assistant.draftReply')],
                ['quick_replies', t('assistant.quickReplies')],
                ['event', t('assistant.findTime')],
                ['create_task', t('assistant.task')],
                ['set_reminder', t('assistant.reminder')],
              ] as const
            ).map(([task, label]) => (
              <Button
                key={task}
                size="sm"
                disabled={running}
                onClick={() => void session.start({ task, messages: material })}
              >
                {label}
              </Button>
            ))}
            {categories.length > 0 ? (
              <Button
                size="sm"
                disabled={running}
                onClick={() =>
                  void session.start({
                    task: 'classify',
                    messages: material,
                    categories: session.host.categories,
                  })
                }
              >
                {t('assistant.classify')}
              </Button>
            ) : null}
            <form
              className="assistant-sidebar-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (threadQuestion.trim())
                  void session.start({ task: 'ask', messages: material, question: threadQuestion.trim() });
              }}
            >
              <Input
                label={t('assistant.questionThread')}
                value={threadQuestion}
                maxLength={2000}
                onChange={(event) => {
                  setThreadQuestion(event.target.value);
                }}
              />
              <Button type="submit" size="sm" disabled={running || !threadQuestion.trim()}>
                {t('assistant.askButton')}
              </Button>
            </form>
          </fieldset>
        ) : (
          <p className="assistant-sidebar-note" role="status">
            {encrypted ? t('errors.assistantEncrypted') : t('assistant.openMessageFirst')}
          </p>
        )}

        <fieldset className="assistant-sidebar-group">
          <legend>{t('assistant.groupMailbox')}</legend>
          <form
            className="assistant-sidebar-form"
            onSubmit={(event) => {
              event.preventDefault();
              const question = mailboxQuestion.trim();
              if (question)
                void session.start({ task: 'ask_mailbox', question }, async () => ({
                  messages: await session.host.searchMailbox(question),
                }));
            }}
          >
            <Input
              label={t('assistant.questionMailbox')}
              value={mailboxQuestion}
              maxLength={2000}
              onChange={(event) => {
                setMailboxQuestion(event.target.value);
              }}
            />
            <Button type="submit" size="sm" disabled={running || !mailboxQuestion.trim()}>
              {t('assistant.askButton')}
            </Button>
          </form>
          <Button
            size="sm"
            disabled={running}
            onClick={() =>
              void session.start({ task: 'digest' }, async () => ({ messages: await session.host.unread() }))
            }
          >
            {t('assistant.digest')}
          </Button>
        </fieldset>

        {session.host.calendar ? (
          <fieldset className="assistant-sidebar-group">
            <legend>{t('assistant.groupCalendar')}</legend>
            <Button
              size="sm"
              disabled={running}
              onClick={() => {
                const load = session.host.calendar;
                if (load) void session.start({ task: 'agenda' }, async () => ({ calendar: await load() }));
              }}
            >
              {t('assistant.agenda')}
            </Button>
            <form
              className="assistant-sidebar-form"
              onSubmit={(event) => {
                event.preventDefault();
                const load = session.host.calendar;
                if (load)
                  void session.start(
                    {
                      task: 'find_slot',
                      durationMinutes: duration,
                      question: meeting.trim() || t('assistant.meetingDefault'),
                    },
                    async () => ({ calendar: await load() }),
                  );
              }}
            >
              <Input
                label={t('assistant.meetingTitle')}
                value={meeting}
                maxLength={200}
                onChange={(event) => {
                  setMeeting(event.target.value);
                }}
              />
              <Select
                label={t('assistant.duration')}
                value={String(duration)}
                options={[15, 30, 45, 60, 90].map((minutes) => ({
                  value: String(minutes),
                  label: `${String(minutes)} min`,
                }))}
                onChange={(event) => {
                  setDuration(Number(event.target.value));
                }}
              />
              <Button type="submit" size="sm" disabled={running}>
                {t('assistant.findSlot')}
              </Button>
            </form>
            {events.length > 0 ? (
              <form
                className="assistant-sidebar-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const load = session.host.calendar;
                  if (moving && when.trim() && load)
                    void session.start(
                      { task: 'reschedule', eventId: moving, question: when.trim() },
                      async () => ({
                        calendar: await load(),
                      }),
                    );
                }}
              >
                <Select
                  label={t('assistant.eventToMove')}
                  value={moving}
                  options={[
                    { value: '', label: '—' },
                    ...events
                      .filter((entry) => !entry.id.includes('#'))
                      .map((entry) => ({
                        value: entry.id,
                        label: `${entry.start.replace('T', ' ').slice(0, 16)} ${entry.title}`,
                      })),
                  ]}
                  onChange={(event) => {
                    setMoving(event.target.value);
                  }}
                />
                <Input
                  label={t('assistant.moveWhen')}
                  value={when}
                  maxLength={200}
                  onChange={(event) => {
                    setWhen(event.target.value);
                  }}
                />
                <Button type="submit" size="sm" disabled={running || !moving || !when.trim()}>
                  {t('assistant.reschedule')}
                </Button>
              </form>
            ) : null}
          </fieldset>
        ) : null}

        {readable ? (
          <fieldset className="assistant-sidebar-group">
            <legend>{t('assistant.groupRewrite')}</legend>
            <Select
              label={t('assistant.tone')}
              value={tone}
              options={TONES.map((entry) => ({ value: entry, label: toneLabels[entry] }))}
              onChange={(event) => {
                setTone(event.target.value as AssistantTone);
              }}
            />
            <Button
              size="sm"
              disabled={running}
              onClick={() => void session.start({ task: 'tone', text: assistantMail(readable).text, tone })}
            >
              {t('assistant.rewrite')}
            </Button>
            <Select
              label={t('assistant.language')}
              value={language}
              options={LANGUAGES.map((entry) => ({ value: entry, label: entry }))}
              onChange={(event) => {
                setLanguage(event.target.value);
              }}
            />
            <Button
              size="sm"
              disabled={running}
              onClick={() =>
                void session.start({ task: 'translate', text: assistantMail(readable).text, language })
              }
            >
              {t('assistant.translate')}
            </Button>
          </fieldset>
        ) : null}

        {running && !state.text ? (
          <p role="status" className="assistant-sidebar-note">
            {t('assistant.thinking')}
          </p>
        ) : null}
        {state.text ? (
          <div
            role="status"
            aria-live="polite"
            className="assistant-sidebar-answer"
            data-testid="assistant-answer"
          >
            <p className="assistant-sidebar-text">{state.text}</p>
          </div>
        ) : null}
        {running ? (
          <Button
            size="sm"
            onClick={() => {
              session.stop();
            }}
          >
            {t('actions.cancel')}
          </Button>
        ) : null}
        {state.status === 'done' ? (
          <p className="assistant-sidebar-note">{t('assistant.answeredByNexus')}</p>
        ) : null}
        {state.failure ? (
          <p role="alert" className="assistant-sidebar-problem">
            {t(state.failure.key, state.failure.params)}
          </p>
        ) : null}
        {state.problem ? (
          <p role="alert" className="assistant-sidebar-problem">
            {t('assistant.actionFailed')}
          </p>
        ) : null}
        {state.actions.length > 0 ? (
          <div className="assistant-sidebar-actions">
            <p className="assistant-sidebar-note">{t('assistant.confirmNote')}</p>
            {state.actions.map((action, index) => {
              const card = actionCard(action, {
                t,
                host: session.host,
                last: message
                  ? {
                      id: message.id,
                      subject: message.subject,
                      replyTo: (message.replyTo[0] ?? message.from)?.email ?? null,
                    }
                  : null,
                events,
                onDraft: (draft) => {
                  openCompose({
                    kind: 'fields',
                    fields: { to: draft.to.join(', '), subject: draft.subject, text: draft.text },
                  });
                },
              });
              const finished = state.done.includes(index);
              return (
                <div key={index} className="assistant-sidebar-action">
                  <strong>{card.title}</strong>
                  <p className="assistant-sidebar-text">{card.body}</p>
                  {card.warning ? (
                    <p role="alert" className="assistant-sidebar-problem">
                      {card.warning}
                    </p>
                  ) : null}
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={finished}
                    onClick={() => void session.confirm(index, card.work)}
                  >
                    {finished ? t('assistant.done') : card.label}
                  </Button>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      <div className="assistant-sidebar-quick">
        <Button size="sm" onClick={onClose}>
          {t('actions.close')}
        </Button>
      </div>
    </aside>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
