// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-assistant.test.tsx
// Responsibility:   Implements compose-assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent, AssistantRequest, RunAssistant } from '../client/assistant';
import { messages } from '../i18n/messages';
import { ComposeAssistant } from './compose-assistant';

const t = messages('pl');

function runner(...scripts: (AssistantEvent[] | Error)[]) {
  return vi.fn(((_request: AssistantRequest, onEvent: (event: AssistantEvent) => void) => {
    const script = scripts.shift() ?? [];
    if (script instanceof Error) return Promise.reject(script);
    for (const event of script) onEvent(event);
    return Promise.resolve();
  }) as unknown as RunAssistant);
}

const answer = (text: string): AssistantEvent[] => [{ type: 'done', reason: 'stop', text }];
const requestOf = (run: RunAssistant, call = 0) =>
  (run as unknown as { mock: { calls: [AssistantRequest][] } }).mock.calls[call]?.[0];

function setup(
  run: RunAssistant,
  text = 'Szkic wiadomości',
  context: Parameters<typeof ComposeAssistant>[0]['context'] = [],
) {
  const apply = vi.fn();
  render(<ComposeAssistant t={t} run={run} currentText={() => text} apply={apply} context={context} />);
  return { apply };
}

afterEach(cleanup);

describe('ComposeAssistant', () => {
  it('writes from an instruction, with the conversation being answered, and applies the text only on request', async () => {
    const run = runner(answer('Dziękuję za wiadomość.'));
    const { apply } = setup(run, 'Dzień dobry,', [
      { from: 'a@b.pl', to: ['c@d.pl'], subject: 'Pytanie', date: 'D', text: 'Czy możesz?' },
    ]);
    expect((screen.getByText(t.assistantComposeHelp) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.assistantComposeInstruction), {
      target: { value: 'Podziękuj i potwierdź' },
    });
    fireEvent.click(screen.getByText(t.assistantComposeHelp));
    expect((await screen.findByTestId('compose-assistant-result')).textContent).toBe(
      'Dziękuję za wiadomość.',
    );
    expect(requestOf(run)).toEqual({
      task: 'compose_help',
      question: 'Podziękuj i potwierdź',
      text: 'Dzień dobry,',
      messages: [{ from: 'a@b.pl', to: ['c@d.pl'], subject: 'Pytanie', date: 'D', text: 'Czy możesz?' }],
    });
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(t.assistantInsertText));
    expect(apply).toHaveBeenCalledWith('Dziękuję za wiadomość.', 'insert');
    expect(screen.queryByTestId('compose-assistant-result')).toBeNull();
  });

  it('writes from nothing when the message is empty and there is no conversation', async () => {
    const run = runner(answer('Treść'));
    setup(run, '  ');
    fireEvent.change(screen.getByLabelText(t.assistantComposeInstruction), {
      target: { value: 'Zaproszenie' },
    });
    fireEvent.submit(screen.getByLabelText(t.assistantComposeInstruction).closest('form')!);
    await screen.findByTestId('compose-assistant-result');
    expect(requestOf(run)).toEqual({ task: 'compose_help', question: 'Zaproszenie' });
  });

  it('corrects and shortens the text and can replace it or discard the proposal', async () => {
    const run = runner(answer('Poprawiony'), answer('Krótki'));
    const { apply } = setup(run);
    fireEvent.click(screen.getByText(t.assistantComposeImprove));
    await screen.findByText('Poprawiony');
    expect(requestOf(run)).toEqual({ task: 'improve', text: 'Szkic wiadomości' });
    fireEvent.click(screen.getByText(t.assistantReplaceText));
    expect(apply).toHaveBeenCalledWith('Poprawiony', 'replace');
    fireEvent.click(screen.getByText(t.assistantComposeShorten));
    await screen.findByText('Krótki');
    expect(requestOf(run, 1)).toEqual({ task: 'shorten', text: 'Szkic wiadomości' });
    fireEvent.click(screen.getByText(t.assistantDiscard));
    expect(screen.queryByText('Krótki')).toBeNull();
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('asks for some text first when there is nothing to correct', async () => {
    const run = runner();
    setup(run, '');
    fireEvent.click(screen.getByText(t.assistantComposeImprove));
    expect((await screen.findByRole('alert')).textContent).toBe(t.assistantComposeEmpty);
    expect(run).not.toHaveBeenCalled();
  });

  it.each([
    ['plan-required', 'assistantPlanRequired'],
    ['credits-exhausted', 'assistantCreditsExhausted'],
    ['busy', 'assistantBusy'],
    ['sign-in-required', 'assistantSignInRequired'],
    ['rate-limited', 'assistantRateLimited'],
    ['too-large', 'assistantTooLarge'],
    ['unavailable', 'assistantUnavailable'],
    ['signed-out', 'assistantSignedOut'],
    ['interrupted', 'assistantInterrupted'],
    ['failed', 'assistantFailed'],
  ] as const)('explains the failure %s', async (reason, key) => {
    setup(runner([{ type: 'error', reason }]));
    fireEvent.click(screen.getByText(t.assistantComposeShorten));
    expect((await screen.findByRole('alert')).textContent).toBe(t[key]);
  });

  it('reports a broken call and stops waiting for an answer when closed', async () => {
    setup(runner(new Error('broken')));
    fireEvent.click(screen.getByText(t.assistantComposeShorten));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(t.assistantFailed);
    });
    cleanup();
    let signal: AbortSignal | undefined;
    const slow = vi.fn(((_request: AssistantRequest, _on: unknown, options?: { signal?: AbortSignal }) => {
      signal = options?.signal;
      return new Promise<void>(() => undefined);
    }) as unknown as RunAssistant);
    setup(slow);
    fireEvent.click(screen.getByText(t.assistantComposeImprove));
    await screen.findByText(t.assistantThinking);
    cleanup();
    expect(signal?.aborted).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
