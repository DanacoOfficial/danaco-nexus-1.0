// @vitest-environment jsdom
import type { Email } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent, runAssistant } from '../client/assistant';
import { messages } from '../i18n/messages';
import { AssistantPanel, toAssistantMail } from './assistant-panel';
import { addProposedEvent } from './mail-app';

const t = messages('pl');

const mail = {
  id: 'e1',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [{ name: null, email: 'jan@example.com' }],
  subject: 'Spotkanie',
  receivedAt: '2026-09-30T08:00:00Z',
  preview: 'Jutro',
  textBody: [{ partId: '1' }],
  bodyValues: { '1': { value: 'Jutro o 10.' } },
} as unknown as Email;

type Script = AssistantEvent[] | Error;

function runner(...scripts: Script[]) {
  return vi.fn(((_task, _mail, _question, onEvent) => {
    const script = scripts.shift() ?? [];
    if (script instanceof Error) return Promise.reject(script);
    for (const event of script) onEvent(event);
    return Promise.resolve();
  }) as typeof runAssistant);
}

function panel(
  run: ReturnType<typeof runner>,
  overrides: Partial<Parameters<typeof AssistantPanel>[0]> = {},
) {
  const props = {
    t,
    conversation: [mail],
    onClose: vi.fn(),
    onDraft: vi.fn(),
    onEvent: vi.fn(() => Promise.resolve()),
    run,
    ...overrides,
  };
  render(<AssistantPanel {...props} />);
  return props;
}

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
  it('does nothing until the user picks a task, then streams the answer', async () => {
    const run = runner([
      { type: 'start', provider: 'ollama' },
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      { type: 'actions', actions: [] },
      { type: 'done', reason: 'stop', text: 'Spotkanie jutro.' },
    ]);
    const props = panel(run);
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByText(t.assistantPrivacy)).toBeTruthy();
    fireEvent.click(screen.getByText(t.assistantSummarize));
    expect((await screen.findByTestId('assistant-answer')).textContent).toBe('Spotkanie jutro.');
    expect(run.mock.calls[0]?.[0]).toBe('summarize');
    expect(run.mock.calls[0]?.[1]).toEqual([toAssistantMail(mail)]);
    expect(run.mock.calls[0]?.[2]).toBeUndefined();
    fireEvent.click(screen.getByText(t.close));
    expect(props.onClose).toHaveBeenCalled();
  });

  it('asks a question and shows the thinking state', async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(
      (_task: string, _mail: unknown, _question: unknown, onEvent: (event: AssistantEvent) => void) =>
        new Promise<void>((resolve) => {
          finish = () => {
            onEvent({ type: 'done', reason: 'stop', text: 'O 10.' });
            resolve();
          };
        }),
    ) as unknown as ReturnType<typeof runner>;
    panel(run);
    const ask = screen.getByText(t.assistantAsk);
    expect((ask as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.assistantQuestion), { target: { value: ' Kiedy? ' } });
    fireEvent.submit(ask.closest('form')!);
    expect(screen.getByText(t.assistantThinking)).toBeTruthy();
    expect(run.mock.calls[0]?.[2]).toBe('Kiedy?');
    finish();
    expect((await screen.findByTestId('assistant-answer')).textContent).toBe('O 10.');
  });

  it('ignores an empty question', () => {
    const run = runner();
    panel(run);
    fireEvent.submit(screen.getByLabelText(t.assistantQuestion).closest('form')!);
    expect(run).not.toHaveBeenCalled();
  });

  it('turns a proposed reply into a draft only on request and warns about outside recipients', async () => {
    const run = runner([
      {
        type: 'actions',
        actions: [
          {
            type: 'draft_reply',
            to: ['x@evil.example'],
            subject: 'Re: Spotkanie',
            body: 'Pasuje.',
            requiresConfirmation: true,
            unknownRecipients: ['x@evil.example'],
          },
          {
            type: 'draft_reply',
            to: ['anna@example.com'],
            subject: 'Re',
            body: 'OK',
            requiresConfirmation: true,
          },
        ],
      },
      { type: 'done', reason: 'stop', text: '' },
    ]);
    const props = panel(run);
    fireEvent.click(screen.getByText(t.assistantReply));
    expect(await screen.findByText(`${t.assistantUnknownRecipients}: x@evil.example`)).toBeTruthy();
    expect(props.onDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByText(t.assistantUseDraft)[0]!);
    expect(props.onDraft).toHaveBeenCalledWith({
      to: ['x@evil.example'],
      subject: 'Re: Spotkanie',
      text: 'Pasuje.',
    });
  });

  it('adds a proposed event only after confirmation and reports a failed save', async () => {
    const proposal: AssistantEvent = {
      type: 'actions',
      actions: [
        {
          type: 'create_event',
          title: 'Spotkanie',
          start: '2026-10-01T10:00:00',
          durationMinutes: 30,
          requiresConfirmation: true,
        },
      ],
    };
    const done: AssistantEvent = { type: 'done', reason: 'stop', text: '' };
    const run = runner([proposal, done], [proposal, done]);
    const onEvent = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('quota'));
    panel(run, { onEvent });
    fireEvent.click(screen.getByText(t.assistantEvent));
    expect(await screen.findByText('Spotkanie — 2026-10-01 10:00 (30 min)')).toBeTruthy();
    expect(onEvent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(t.assistantAddEvent));
    expect(await screen.findByText(t.assistantEventAdded)).toBeTruthy();
    expect(onEvent).toHaveBeenCalledWith({
      title: 'Spotkanie',
      start: '2026-10-01T10:00:00',
      durationMinutes: 30,
    });
    fireEvent.click(screen.getByText(t.assistantEvent));
    fireEvent.click(await screen.findByText(t.assistantAddEvent));
    expect((await screen.findByRole('alert')).textContent).toBe(t.assistantFailed);
  });

  it('explains every failure', async () => {
    const reasons = ['interrupted', 'unavailable', 'rate-limited', 'signed-out', 'failed'] as const;
    const texts = [
      t.assistantInterrupted,
      t.assistantUnavailable,
      t.assistantRateLimited,
      t.assistantSignedOut,
      t.assistantFailed,
    ];
    const run = runner(
      ...reasons.map((reason): AssistantEvent[] => [{ type: 'error', reason }]),
      new Error('network'),
    );
    panel(run);
    for (const text of texts) {
      fireEvent.click(screen.getByText(t.assistantSummarize));
      expect((await screen.findByRole('alert')).textContent).toBe(text);
    }
    fireEvent.click(screen.getByText(t.assistantSummarize));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.assistantFailed);
    });
  });

  it('stops a running answer when the panel closes', async () => {
    const signals: AbortSignal[] = [];
    const run = vi.fn(
      (
        _task: string,
        _mail: unknown,
        _question: unknown,
        _onEvent: unknown,
        options: { signal: AbortSignal },
      ) => {
        signals.push(options.signal);
        return new Promise<void>((_resolve, reject) => {
          options.signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        });
      },
    ) as unknown as ReturnType<typeof runner>;
    const { unmount } = render(
      <AssistantPanel
        t={t}
        conversation={[mail]}
        onClose={vi.fn()}
        onDraft={vi.fn()}
        onEvent={vi.fn()}
        run={run}
      />,
    );
    fireEvent.click(screen.getByText(t.assistantSummarize));
    unmount();
    expect(signals[0]?.aborted).toBe(true);
    await Promise.resolve();
  });
});

describe('addProposedEvent', () => {
  it('saves to the default calendar with the local time zone', async () => {
    const calendar = {
      calendars: vi.fn().mockResolvedValue([{ id: 'c2' }, { id: 'c1', isDefault: true }]),
      save: vi.fn().mockResolvedValue('ev1'),
    };
    await addProposedEvent(
      calendar as never,
      { title: 'S', start: '2026-10-01T10:00:00+02:00', durationMinutes: 45 },
      'Europe/Warsaw',
    );
    expect(calendar.save).toHaveBeenCalledWith({
      calendarIds: { c1: true },
      title: 'S',
      start: '2026-10-01T10:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT45M',
    });
  });

  it('uses the first calendar without a default and fails without any', async () => {
    const first = {
      calendars: vi.fn().mockResolvedValue([{ id: 'c9' }]),
      save: vi.fn().mockResolvedValue('e'),
    };
    await addProposedEvent(
      first as never,
      { title: 'S', start: '2026-10-01T10:00:00', durationMinutes: 30 },
      'UTC',
    );
    expect(first.save).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c9: true } }));
    const none = { calendars: vi.fn().mockResolvedValue([]), save: vi.fn() };
    await expect(
      addProposedEvent(none as never, { title: 'S', start: 'x', durationMinutes: 1 }, 'UTC'),
    ).rejects.toThrow('no calendar');
  });
});
