// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/assistant-panel.test.tsx
// Responsibility:   Implements assistant-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent, AssistantRequest, runAssistant } from '../client/assistant';
import { messages } from '../i18n/messages';
import { type AssistantHost, AssistantPanel, toAssistantMail } from './assistant-panel';

const t = messages('pl');

const mail = {
  id: 'e1',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [{ name: null, email: 'jan@example.com' }],
  replyTo: null,
  subject: 'Spotkanie',
  receivedAt: '2026-09-30T08:00:00Z',
  preview: 'Jutro',
  textBody: [{ partId: '1', type: 'text/plain' }],
  bodyValues: { '1': { value: 'Jutro o 10.' } },
} as unknown as Email;

const EVENT = { id: 'ev-1', title: 'Przegląd', start: '2026-10-12T09:00:00', end: '2026-10-12T10:00:00' };

type Script = AssistantEvent[] | Error;

function runner(...scripts: Script[]) {
  return vi.fn(((_request: AssistantRequest, onEvent: (event: AssistantEvent) => void) => {
    const script = scripts.shift() ?? [];
    if (script instanceof Error) return Promise.reject(script);
    for (const event of script) onEvent(event);
    return Promise.resolve();
  }) as unknown as typeof runAssistant);
}

function makeHost(overrides: Partial<AssistantHost> = {}): AssistantHost {
  return {
    searchMailbox: vi.fn(() =>
      Promise.resolve([{ from: 'k@x.pl', to: [], subject: 'Faktura', date: 'D', text: 'Kwota 100' }]),
    ),
    unread: vi.fn(() => Promise.resolve([{ from: 'n@x.pl', to: [], subject: 'Nowa', date: 'D', text: 'x' }])),
    calendar: vi.fn(() => Promise.resolve([EVENT])),
    categories: [{ id: 'work', name: 'Praca' }],
    timeZone: 'Europe/Warsaw',
    now: () => new Date('2026-10-11T08:00:00Z'),
    addEvent: vi.fn(() => Promise.resolve()),
    addTask: vi.fn(() => Promise.resolve()),
    reschedule: vi.fn(() => Promise.resolve()),
    categorize: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

function panel(
  run: ReturnType<typeof runner>,
  overrides: Partial<Parameters<typeof AssistantPanel>[0]> = {},
  host = makeHost(),
) {
  const props = { t, conversation: [mail], host, onClose: vi.fn(), onDraft: vi.fn(), run, ...overrides };
  render(<AssistantPanel {...props} />);
  return props;
}

const DONE: AssistantEvent = { type: 'done', reason: 'stop', text: 'Gotowe.' };
const requestOf = (run: ReturnType<typeof runner>, call = 0) =>
  (run as unknown as { mock: { calls: [AssistantRequest][] } }).mock.calls[call]?.[0];

afterEach(cleanup);

describe('toAssistantMail', () => {
  it('sends addresses, subject, date and the plain text only', () => {
    expect(toAssistantMail(mail)).toEqual({
      from: 'anna@example.com',
      to: ['jan@example.com'],
      subject: 'Spotkanie',
      date: '2026-09-30T08:00:00Z',
      text: 'Jutro o 10.',
    });
    expect(
      toAssistantMail({ ...mail, from: null, to: null, subject: null } as unknown as Email),
    ).toMatchObject({
      from: '',
      to: [],
      subject: '',
    });
  });
});

describe('AssistantPanel', () => {
  it('does nothing until a task is picked, then streams the answer and says the Nexus assistant wrote it', async () => {
    const run = runner([
      { type: 'start' },
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      { type: 'actions', actions: [] },
      { type: 'done', reason: 'stop', text: 'Spotkanie jutro.' },
    ]);
    panel(run);
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByText(t.assistantPrivacy)).toBeTruthy();
    fireEvent.click(screen.getByText(t.assistantSummarize));
    expect((await screen.findByTestId('assistant-answer')).textContent).toBe('Spotkanie jutro.');
    expect(requestOf(run)).toMatchObject({
      task: 'summarize',
      timeZone: 'Europe/Warsaw',
      now: '2026-10-11T08:00:00.000Z',
      messages: [{ from: 'anna@example.com', text: 'Jutro o 10.' }],
    });
    expect(screen.getByText(t.assistantAnsweredByNexus)).toBeTruthy();
  });

  it('runs the message tasks with the right requests', async () => {
    const run = runner([DONE], [DONE], [DONE], [DONE], [DONE], [DONE], [DONE], [DONE], [DONE]);
    panel(run);
    for (const label of [
      t.assistantReply,
      t.assistantQuickReplies,
      t.assistantEvent,
      t.assistantTask,
      t.assistantReminder,
      t.assistantClassify,
      t.assistantRewrite,
      t.assistantTranslate,
    ]) {
      fireEvent.click(screen.getByText(label));
      await waitFor(() => {
        expect(screen.getByText(t.assistantReply).hasAttribute('disabled')).toBe(false);
      });
    }
    const tasks = [0, 1, 2, 3, 4, 5, 6, 7].map((call) => requestOf(run, call)?.task);
    expect(tasks).toEqual([
      'reply',
      'quick_replies',
      'event',
      'create_task',
      'set_reminder',
      'classify',
      'tone',
      'translate',
    ]);
    expect(requestOf(run, 5)).toMatchObject({ categories: [{ id: 'work', name: 'Praca' }] });
    expect(requestOf(run, 6)).toMatchObject({ text: 'Jutro o 10.', tone: 'formal' });
    expect(requestOf(run, 7)).toMatchObject({ text: 'Jutro o 10.', language: 'English' });
  });

  it('asks about the open conversation with the typed question', async () => {
    const run = runner([DONE]);
    panel(run);
    fireEvent.change(screen.getByLabelText(t.assistantQuestionThread), { target: { value: 'Gdzie?' } });
    fireEvent.submit(screen.getByLabelText(t.assistantQuestionThread).closest('form')!);
    await waitFor(() => {
      expect(requestOf(run)).toMatchObject({ task: 'ask', question: 'Gdzie?' });
    });
  });

  it('searches the whole mailbox for the question, and sends what the search found', async () => {
    const run = runner([DONE]);
    const host = makeHost();
    panel(run, { conversation: [] }, host);
    expect(screen.queryByText(t.assistantSummarize)).toBeNull();
    fireEvent.change(screen.getByLabelText(t.assistantQuestionMailbox), {
      target: { value: 'Jaka kwota faktury?' },
    });
    fireEvent.click(screen.getAllByText(t.assistantAsk)[0]!);
    await waitFor(() => {
      expect(requestOf(run)).toMatchObject({
        task: 'ask_mailbox',
        question: 'Jaka kwota faktury?',
        messages: [{ subject: 'Faktura' }],
      });
    });
    expect(host.searchMailbox).toHaveBeenCalledWith('Jaka kwota faktury?');
  });

  it('digests the unread messages and plans the week and a meeting from the calendar', async () => {
    const run = runner([DONE], [DONE], [DONE]);
    const host = makeHost();
    panel(run, { conversation: [] }, host);
    fireEvent.click(screen.getByText(t.assistantDigest));
    await waitFor(() => {
      expect(requestOf(run, 0)).toMatchObject({ task: 'digest', messages: [{ subject: 'Nowa' }] });
    });
    fireEvent.click(screen.getByText(t.assistantAgenda));
    await waitFor(() => {
      expect(requestOf(run, 1)).toMatchObject({ task: 'agenda', calendar: [EVENT] });
    });
    fireEvent.change(screen.getByLabelText(t.assistantMeetingTitle), { target: { value: 'Rozmowa' } });
    fireEvent.change(screen.getByLabelText(t.assistantDuration), { target: { value: '60' } });
    fireEvent.click(screen.getByText(t.assistantFindSlot));
    await waitFor(() => {
      expect(requestOf(run, 2)).toMatchObject({
        task: 'find_slot',
        durationMinutes: 60,
        question: 'Rozmowa',
        calendar: [EVENT],
      });
    });
  });

  it('proposes moving a chosen event', async () => {
    const run = runner([DONE]);
    panel(run, { conversation: [] });
    const select = await screen.findByLabelText(t.assistantEventToMove);
    fireEvent.change(select, { target: { value: 'ev-1' } });
    fireEvent.change(screen.getByLabelText(t.assistantMoveWhen), { target: { value: 'na wtorek rano' } });
    fireEvent.click(screen.getByText(t.assistantReschedule));
    await waitFor(() => {
      expect(requestOf(run)).toMatchObject({
        task: 'reschedule',
        eventId: 'ev-1',
        question: 'na wtorek rano',
      });
    });
  });

  it('offers no calendar tasks when the account has no calendar', () => {
    panel(runner(), {}, makeHost({ calendar: null, categories: [] }));
    expect(screen.queryByText(t.assistantAgenda)).toBeNull();
    expect(screen.queryByText(t.assistantClassify)).toBeNull();
  });

  it('turns confirmed proposals into changes, one at a time', async () => {
    const actions: AssistantEvent = {
      type: 'actions',
      actions: [
        {
          type: 'draft_reply',
          to: ['anna@example.com'],
          subject: 'Re: Spotkanie',
          body: 'Pasuje.',
          requiresConfirmation: true,
          unknownRecipients: ['obcy@example.com'],
        },
        { type: 'quick_reply', text: 'Dziękuję.', requiresConfirmation: true },
        {
          type: 'create_event',
          title: 'Spotkanie',
          start: '2026-10-12T10:00:00',
          durationMinutes: 30,
          requiresConfirmation: true,
        },
        {
          type: 'create_task',
          title: 'Odpisać',
          due: '2026-10-13T09:00:00',
          notes: 'Pilne',
          requiresConfirmation: true,
        },
        { type: 'set_reminder', title: 'Zadzwonić', at: '2026-10-13T09:00:00', requiresConfirmation: true },
        { type: 'classify', category: 'work', priority: 'high', requiresConfirmation: true },
        {
          type: 'reschedule_event',
          eventId: 'ev-1',
          start: '2026-10-13T09:00:00',
          durationMinutes: 45,
          requiresConfirmation: true,
        },
      ],
    };
    const host = makeHost();
    const props = panel(runner([actions, DONE]), {}, host);
    fireEvent.click(screen.getByText(t.assistantSummarize));
    expect(await screen.findByText(t.assistantUnknownRecipients + ': obcy@example.com')).toBeTruthy();
    expect(host.addEvent).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByText(t.assistantUseDraft)[0]!);
    expect(props.onDraft).toHaveBeenLastCalledWith({
      to: ['anna@example.com'],
      subject: 'Re: Spotkanie',
      text: 'Pasuje.',
    });
    // A used proposal turns into "done" once its work has finished; then the next one is first.
    await waitFor(() => {
      expect(screen.getAllByText(t.assistantDone)).toHaveLength(1);
    });
    fireEvent.click(screen.getAllByText(t.assistantUseDraft)[0]!);
    expect(props.onDraft).toHaveBeenLastCalledWith({
      to: ['anna@example.com'],
      subject: 'Re: Spotkanie',
      text: 'Dziękuję.',
    });
    fireEvent.click(screen.getByText(t.assistantAddEvent));
    fireEvent.click(screen.getByText(t.assistantAddTask));
    fireEvent.click(screen.getByText(t.assistantAddReminder));
    fireEvent.click(screen.getByText(t.assistantApplyCategory));
    fireEvent.click(screen.getByText(t.assistantMoveEvent));
    await waitFor(() => {
      expect(screen.getAllByText(t.assistantDone)).toHaveLength(7);
    });
    expect(host.addEvent).toHaveBeenCalledWith(expect.objectContaining({ title: 'Spotkanie' }));
    expect(host.addTask).toHaveBeenCalledWith({
      title: 'Odpisać',
      due: '2026-10-13T09:00:00',
      notes: 'Pilne',
    });
    expect(host.addTask).toHaveBeenCalledWith({ title: 'Zadzwonić', due: '2026-10-13T09:00:00' });
    expect(host.categorize).toHaveBeenCalledWith('e1', 'work');
    expect(host.reschedule).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'ev-1', durationMinutes: 45 }),
    );
  });

  it('reports a change that failed and lets the person try again', async () => {
    const host = makeHost({ addTask: vi.fn(() => Promise.reject(new Error('no calendar'))) });
    panel(
      runner([
        { type: 'actions', actions: [{ type: 'create_task', title: 'X', requiresConfirmation: true }] },
        DONE,
      ]),
      {},
      host,
    );
    fireEvent.click(screen.getByText(t.assistantSummarize));
    fireEvent.click(await screen.findByText(t.assistantAddTask));
    expect((await screen.findByText(t.assistantActionFailed)).getAttribute('role')).toBe('alert');
    expect(screen.queryByText(t.assistantDone)).toBeNull();
  });

  it.each([
    ['interrupted', 'assistantInterrupted'],
    ['unavailable', 'assistantUnavailable'],
    ['rate-limited', 'assistantRateLimited'],
    ['signed-out', 'assistantSignedOut'],
    ['sign-in-required', 'assistantSignInRequired'],
    ['plan-required', 'assistantPlanRequired'],
    ['credits-exhausted', 'assistantCreditsExhausted'],
    ['busy', 'assistantBusy'],
    ['too-large', 'assistantTooLarge'],
    ['failed', 'assistantFailed'],
  ] as const)('explains the failure %s', async (reason, key) => {
    panel(runner([{ type: 'error', reason }]));
    fireEvent.click(screen.getByText(t.assistantSummarize));
    expect((await screen.findByRole('alert')).textContent).toBe(t[key]);
  });

  it('fails cleanly when the material cannot be gathered or the call breaks', async () => {
    panel(runner(), {}, makeHost({ searchMailbox: vi.fn(() => Promise.reject(new Error('offline'))) }));
    fireEvent.change(screen.getByLabelText(t.assistantQuestionMailbox), { target: { value: 'Co?' } });
    // With an open conversation the question about it comes first; this is the one about the mailbox.
    fireEvent.submit(screen.getByLabelText(t.assistantQuestionMailbox).closest('form')!);
    expect((await screen.findByRole('alert')).textContent).toBe(t.assistantFailed);
    cleanup();
    panel(runner(new Error('broken')));
    fireEvent.click(screen.getByText(t.assistantSummarize));
    expect((await screen.findByRole('alert')).textContent).toBe(t.assistantFailed);
  });

  it('closes on request', () => {
    const props = panel(runner());
    fireEvent.click(screen.getByText(t.close));
    expect(props.onClose).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
