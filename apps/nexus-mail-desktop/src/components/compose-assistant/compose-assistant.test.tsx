// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/compose-assistant/compose-assistant.test.tsx
// Responsibility:   Implements compose-assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { AssistantError, type AssistantMail, describeError } from '@nexus-mail/client-core';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  button,
  cleanup,
  click,
  control,
  has,
  hasButton,
  enter,
  render,
  settle,
  t,
  translator,
} from '../../test-support/dom.js';

interface AssistantConnection {
  url: string;
  token: () => Promise<string>;
  fetch: unknown;
}

const mocks = vi.hoisted(() => ({
  askForText: vi.fn<(connection: AssistantConnection, request: unknown, signal: AbortSignal) => Promise<string>>(),
  accessToken: vi.fn(),
  http: vi.fn(),
}));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  askForText: mocks.askForText,
}));
vi.mock('../../runtime.js', () => ({
  auth: { accessToken: mocks.accessToken },
  endpoints: { assistantUrl: 'https://asystent.example.pl' },
  http: mocks.http,
}));

const { ComposeAssistant } = await import('./compose-assistant.js');

const signedOut = vi.fn();

async function show(over: { text?: string; context?: AssistantMail[] } = {}) {
  const apply = vi.fn();
  const currentText = vi.fn(() => over.text ?? '');
  await render(
    <ComposeAssistant
      currentText={currentText}
      apply={apply}
      context={over.context ?? []}
      translator={translator}
      onSignedOut={signedOut}
    />,
  );
  return { apply, currentText };
}

beforeEach(() => {
  mocks.askForText.mockReset();
  mocks.accessToken.mockReset().mockResolvedValue('token');
  signedOut.mockReset();
});

afterEach(async () => {
  await cleanup();
});

describe('help with writing', () => {
  it('asks for help only with an instruction, and sends it with the text and the conversation', async () => {
    mocks.askForText.mockResolvedValue('Szanowni Państwo,');
    const context = [{ id: 'm1' }] as unknown as AssistantMail[];
    await show({ text: ' Wstęp ', context });
    expect(button(t('assistant.composeHelp')).disabled).toBe(true);
    await enter(control(t('assistant.composeInstruction')), '  Napisz formalny list  ');
    await click(button(t('assistant.composeHelp')));
    await settle();
    const [connection, request, signal] = mocks.askForText.mock.calls[0]!;
    expect(connection.url).toBe('https://asystent.example.pl');
    expect(await connection.token()).toBe('token');
    expect(connection.fetch).toBe(mocks.http);
    expect(request).toEqual({ task: 'compose_help', question: 'Napisz formalny list', text: 'Wstęp', messages: context });
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(has('Szanowni Państwo,')).toBe(true);
  });

  it('leaves out the text and the conversation when there are none', async () => {
    mocks.askForText.mockResolvedValue('x');
    await show();
    await enter(control(t('assistant.composeInstruction')), 'Napisz');
    await click(button(t('assistant.composeHelp')));
    await settle();
    expect(mocks.askForText.mock.calls[0]![1]).toEqual({ task: 'compose_help', question: 'Napisz' });
  });

  it('corrects or shortens the text of the message, and wants a text to work on', async () => {
    mocks.askForText.mockResolvedValue('Poprawione');
    await show({ text: 'Tekst z bledami' });
    await click(button(t('assistant.composeImprove')));
    await settle();
    expect(mocks.askForText.mock.calls[0]![1]).toEqual({ task: 'improve', text: 'Tekst z bledami' });
    await click(button(t('assistant.composeShorten')));
    await settle();
    expect(mocks.askForText.mock.calls[1]![1]).toEqual({ task: 'shorten', text: 'Tekst z bledami' });
    await cleanup();
    await show({ text: '   ' });
    await click(button(t('assistant.composeImprove')));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('assistant.composeEmpty'));
    expect(mocks.askForText).toHaveBeenCalledTimes(2);
  });

  it('shows the answer first and applies it in place of the text, added to it, or not at all', async () => {
    mocks.askForText.mockResolvedValue('Odpowiedź');
    const { apply } = await show({ text: 'Tekst' });
    for (const [choice, mode] of [
      ['assistant.replaceText', 'replace'],
      ['assistant.insertText', 'insert'],
    ] as const) {
      await click(button(t('assistant.composeImprove')));
      await settle();
      expect(has('Odpowiedź')).toBe(true);
      await click(button(t(choice)));
      expect(apply).toHaveBeenLastCalledWith('Odpowiedź', mode);
      expect(has('Odpowiedź')).toBe(false);
    }
    await click(button(t('assistant.composeImprove')));
    await settle();
    await click(button(t('assistant.discard')));
    expect(has('Odpowiedź')).toBe(false);
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it('says the assistant is thinking while it waits, and disables the buttons', async () => {
    let finish: (text: string) => void = () => undefined;
    mocks.askForText.mockReturnValue(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    );
    await show({ text: 'Tekst' });
    await click(button(t('assistant.composeImprove')));
    expect(has(t('assistant.thinking'))).toBe(true);
    expect(button(t('assistant.composeShorten')).disabled).toBe(true);
    finish('gotowe');
    await settle();
    expect(has(t('assistant.thinking'))).toBe(false);
    expect(hasButton(t('assistant.replaceText'))).toBe(true);
  });

  it('explains a failure, and sends the person to sign in again when the session is gone', async () => {
    mocks.askForText.mockRejectedValueOnce(new AssistantError('busy'));
    await show({ text: 'Tekst' });
    await click(button(t('assistant.composeImprove')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('errors.assistantBusy'));
    expect(signedOut).not.toHaveBeenCalled();
    mocks.askForText.mockRejectedValueOnce(new AssistantError('signed-out'));
    await click(button(t('assistant.composeImprove')));
    await settle();
    expect(signedOut).toHaveBeenCalledTimes(1);
  });

  it('does not report a request that was cancelled because the screen went away', async () => {
    let fail: (error: Error) => void = () => undefined;
    mocks.askForText.mockImplementation(
      (_connection: unknown, _request: unknown, signal: AbortSignal) =>
        new Promise<string>((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
          fail = reject;
        }),
    );
    await show({ text: 'Tekst' });
    await click(button(t('assistant.composeImprove')));
    await click(button(t('assistant.composeShorten')));
    fail(new Error('late'));
    await cleanup();
    await settle();
    expect(signedOut).not.toHaveBeenCalled();
  });
});

describe('in the message window', () => {
  it('works without the services of the main window and explains an ended session', async () => {
    mocks.askForText.mockRejectedValueOnce(new AssistantError('signed-out'));
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <ComposeAssistant currentText={() => 'Tekst'} apply={vi.fn()} context={[]} translator={translator} />,
      );
      await Promise.resolve();
    });
    await click(button(t('assistant.composeImprove')));
    await settle();
    const human = describeError(new AssistantError('signed-out'));
    expect(human.signIn).toBe(true);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(t(human.key, human.params));
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    container.remove();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
