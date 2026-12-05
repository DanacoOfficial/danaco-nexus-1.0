// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/assistant-panel-proposals.test.tsx
// Responsibility:   Implements assistant-panel-proposals.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent, AssistantRequest, ProposedAction, runAssistant } from '../client/assistant';
import { messages } from '../i18n/messages';
import { type AssistantHost, AssistantPanel } from './assistant-panel';

const t = messages('pl');

const mail = (over: Record<string, unknown> = {}) =>
  ({
    id: 'e1',
    from: [{ name: 'Anna', email: 'anna@example.com' }],
    to: [{ name: null, email: 'jan@example.com' }],
    replyTo: null,
    subject: 'Spotkanie',
    receivedAt: '2026-09-30T08:00:00Z',
    preview: 'Jutro',
    textBody: [{ partId: '1', type: 'text/plain' }],
    htmlBody: [],
    attachments: [],
    bodyValues: { '1': { value: 'Jutro o 10.' } },
    ...over,
  }) as unknown as Email;

const EVENT = { id: 'ev-1', title: 'Przegląd', start: '2026-10-12T09:00:00', end: '2026-10-12T10:00:00' };

function runner(...scripts: (AssistantEvent[] | Error)[]) {
  return vi.fn(((_request: AssistantRequest, onEvent: (event: AssistantEvent) => void) => {
    const script = scripts.shift() ?? [];
    if (script instanceof Error) return Promise.reject(script);
    for (const event of script) onEvent(event);
    return Promise.resolve();
  }) as unknown as typeof runAssistant);
}

function makeHost(over: Partial<AssistantHost> = {}): AssistantHost {
  return {
    searchMailbox: vi.fn(() => Promise.resolve([])),
    unread: vi.fn(() => Promise.resolve([])),
    calendar: vi.fn(() => Promise.resolve([EVENT])),
    categories: [{ id: 'work', name: 'Praca' }],
    timeZone: 'Europe/Warsaw',
    now: () => new Date('2026-10-11T08:00:00Z'),
    addEvent: vi.fn(() => Promise.resolve()),
    addTask: vi.fn(() => Promise.resolve()),
    reschedule: vi.fn(() => Promise.resolve()),
    categorize: vi.fn(() => Promise.resolve()),
    ...over,
  };
}

function panel(run: ReturnType<typeof runner>, conversation: Email[] = [mail()], host = makeHost()) {
  const props = { t, conversation, host, onClose: vi.fn(), onDraft: vi.fn(), run };
  render(<AssistantPanel {...props} />);
  return { ...props };
}

const proposing = (...actions: ProposedAction[]): AssistantEvent[] => [
  { type: 'actions', actions },
  { type: 'done', reason: 'stop', text: 'Gotowe.' },
];

const requestOf = (run: ReturnType<typeof runner>, call = 0) =>
  (run as unknown as { mock: { calls: [AssistantRequest][] } }).mock.calls[call]![0];

afterEach(cleanup);

describe('proposals of the assistant', () => {
  it('warns about the recipients of a draft it could not find among the people of the conversation', async () => {
    const run = runner(
      proposing({ type: 'draft_reply', to: ['anna@example.com'], subject: 'Re: Spotkanie', body: 'Dzięki.', unknownRecipients: ['obcy@example.com'] } as ProposedAction),
    );
    const { onDraft } = panel(run);
    fireEvent.click(screen.getByRole('button', { name: t.assistantReply }));
    expect((await screen.findByRole('alert')).textContent).toBe(`${t.assistantUnknownRecipients}: obcy@example.com`);
    fireEvent.click(screen.getByRole('button', { name: t.assistantUseDraft }));
    await waitFor(() => {
      expect(onDraft).toHaveBeenCalledWith({ to: ['anna@example.com'], subject: 'Re: Spotkanie', text: 'Dzięki.' });
    });
    expect((await screen.findByRole('button', { name: t.assistantDone })).hasAttribute('disabled')).toBe(true);
  });

  it('turns a quick reply into a draft to the reply address of the last message, or to its sender', async () => {
    const run = runner(proposing({ type: 'quick_reply', text: 'Zgoda.' } as ProposedAction), proposing({ type: 'quick_reply', text: 'Zgoda.' } as ProposedAction));
    const { onDraft } = panel(run, [mail({ replyTo: [{ name: null, email: 'ola@example.com' }] })]);
    fireEvent.click(screen.getByRole('button', { name: t.assistantQuickReplies }));
    fireEvent.click(await screen.findByRole('button', { name: t.assistantUseDraft }));
    await waitFor(() => {
      expect(onDraft).toHaveBeenLastCalledWith({ to: ['ola@example.com'], subject: 'Re: Spotkanie', text: 'Zgoda.' });
    });
    cleanup();
    const second = panel(runner(proposing({ type: 'quick_reply', text: 'Dobrze.' } as ProposedAction)), [mail({ from: null, subject: null })]);
    fireEvent.click(screen.getByRole('button', { name: t.assistantQuickReplies }));
    fireEvent.click(await screen.findByRole('button', { name: t.assistantUseDraft }));
    await waitFor(() => {
      expect(second.onDraft).toHaveBeenCalledWith({ to: [], subject: 'Re: ', text: 'Dobrze.' });
    });
  });

  it('does nothing with a quick reply when the panel was opened without a message', async () => {
    const run = runner(proposing({ type: 'quick_reply', text: 'Zgoda.' } as ProposedAction));
    const { onDraft } = panel(run, []);
    fireEvent.click(screen.getByRole('button', { name: t.assistantDigest }));
    fireEvent.click(await screen.findByRole('button', { name: t.assistantUseDraft }));
    expect((await screen.findByRole('button', { name: t.assistantDone })).hasAttribute('disabled')).toBe(true);
    expect(onDraft).not.toHaveBeenCalled();
  });

  it('proposes a category by its name, or by its id when it is unknown, with the priority', async () => {
    const run = runner(
      proposing({ type: 'classify', category: 'work', priority: 'high' } as ProposedAction),
      proposing({ type: 'classify', category: 'nieznana' } as ProposedAction),
    );
    const host = makeHost();
    panel(run, [mail()], host);
    fireEvent.click(screen.getByRole('button', { name: t.assistantClassify }));
    expect(await screen.findByText('Praca · high')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.assistantApplyCategory }));
    await waitFor(() => {
      expect(host.categorize).toHaveBeenCalledWith('e1', 'work');
    });
    fireEvent.click(screen.getByRole('button', { name: t.assistantClassify }));
    expect(await screen.findByText('nieznana')).toBeTruthy();
  });

  it('applies a category to nothing when the panel was opened without a message', async () => {
    const run = runner(proposing({ type: 'classify', category: 'work' } as ProposedAction));
    const host = makeHost();
    panel(run, [], host);
    fireEvent.click(screen.getByRole('button', { name: t.assistantDigest }));
    fireEvent.click(await screen.findByRole('button', { name: t.assistantApplyCategory }));
    expect((await screen.findByRole('button', { name: t.assistantDone })).hasAttribute('disabled')).toBe(true);
    expect(host.categorize).not.toHaveBeenCalled();
  });

  it('shows the event to be moved by its title, or by its id when the calendar no longer has it', async () => {
    const run = runner(
      proposing({ type: 'reschedule_event', eventId: 'ev-1', start: '2026-10-14T09:00:00', durationMinutes: 60 } as ProposedAction),
      proposing({ type: 'reschedule_event', eventId: 'ev-9', start: '2026-10-14T09:00:00', durationMinutes: 60 } as ProposedAction),
    );
    panel(run);
    fireEvent.click(screen.getByRole('button', { name: t.assistantAgenda }));
    expect(await screen.findByText(/Przegląd: 2026-10-12 09:00 → 2026-10-14 09:00/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.assistantAgenda }));
    expect(await screen.findByText(/ev-9: 2026-10-14 09:00/)).toBeTruthy();
  });

  it('says a proposal failed and lets the person press it again', async () => {
    const host = makeHost({ addEvent: vi.fn(() => Promise.reject(new Error('x'))) });
    panel(runner(proposing({ type: 'create_event', title: 'Szkolenie', start: '2026-10-20T10:00:00', durationMinutes: 45 } as ProposedAction)), [mail()], host);
    fireEvent.click(screen.getByRole('button', { name: t.assistantEvent }));
    fireEvent.click(await screen.findByRole('button', { name: t.assistantAddEvent }));
    await waitFor(() => {
      expect(host.addEvent).toHaveBeenCalled();
    });
    expect(screen.getByRole('button', { name: t.assistantAddEvent })).toBeTruthy();
  });
});

describe('what the person can ask for', () => {
  it('says an encrypted conversation is not sent to the assistant, and offers only the questions about the mailbox', () => {
    panel(runner(), [mail({ attachments: [{ partId: '2', type: 'application/pgp-encrypted' }] })]);
    expect(screen.getByText(t.assistantEncrypted)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.assistantSummarize })).toBeNull();
    expect(screen.queryByRole('button', { name: t.assistantRewrite })).toBeNull();
    expect(screen.getByRole('button', { name: t.assistantDigest })).toBeTruthy();
  });

  it('does not ask a question that is empty', () => {
    const run = runner();
    panel(run);
    const thread = screen.getByLabelText(t.assistantQuestionThread);
    fireEvent.change(thread, { target: { value: '   ' } });
    fireEvent.submit(thread.closest('form')!);
    const mailbox = screen.getByLabelText(t.assistantQuestionMailbox);
    fireEvent.change(mailbox, { target: { value: '  ' } });
    fireEvent.submit(mailbox.closest('form')!);
    expect(run).not.toHaveBeenCalled();
  });

  it('asks for a free slot with a title that has a default, and does not move an event without a time', async () => {
    const run = runner([], []);
    panel(run);
    fireEvent.click(screen.getByRole('button', { name: t.assistantFindSlot }));
    await waitFor(() => {
      expect(run).toHaveBeenCalledTimes(1);
    });
    expect(requestOf(run)).toMatchObject({ task: 'find_slot', durationMinutes: 30, question: t.assistantMeetingDefault });
    const form = (await screen.findByLabelText(t.assistantEventToMove)).closest('form')!;
    fireEvent.submit(form);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('offers no classification without categories', () => {
    panel(runner(), [mail()], makeHost({ categories: [] }));
    expect(screen.queryByRole('button', { name: t.assistantClassify })).toBeNull();
  });

  it('does not report a request that was cancelled because the panel closed', async () => {
    let fail: (error: Error) => void = () => undefined;
    const run = vi.fn(
      (_request: AssistantRequest) =>
        new Promise<void>((_resolve, reject) => {
          fail = reject;
        }),
    ) as unknown as typeof runAssistant;
    const view = render(<AssistantPanel t={t} conversation={[mail()]} host={makeHost()} onClose={vi.fn()} onDraft={vi.fn()} run={run} />);
    fireEvent.click(screen.getByRole('button', { name: t.assistantSummarize }));
    await waitFor(() => {
      expect(run).toHaveBeenCalled();
    });
    view.unmount();
    fail(new Error('aborted'));
    await Promise.resolve();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
