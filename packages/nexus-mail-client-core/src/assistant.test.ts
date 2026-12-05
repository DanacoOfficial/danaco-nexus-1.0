// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant.test.ts
// Responsibility:   Implements assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { type AssistantEvent, assistantMail, runAssistant } from './assistant.js';
import { AssistantError, describeError, EncryptedMessageError, SignedOutError } from './errors.js';
import type { MessageView } from './message-view.js';

function stream(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

const sse = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

function endpoint(response: Response | (() => Promise<Response>), token: string | null = 'home-token') {
  const fetchImpl = vi.fn(() => (typeof response === 'function' ? response() : Promise.resolve(response)));
  return {
    fetchImpl,
    value: {
      url: 'https://mail.example/v1/assistant/',
      token: () => Promise.resolve(token),
      fetch: fetchImpl as unknown as typeof fetch,
    },
  };
}

describe('runAssistant', () => {
  it('streams events, also when a block is split between chunks', async () => {
    const body = [
      sse('start', {}),
      sse('text', { text: 'Ala ' }).slice(0, 20),
      sse('text', { text: 'Ala ' }).slice(20) + sse('text', { text: 'ma kota' }),
      sse('actions', [
        { type: 'create_event', title: 'x', start: 's', durationMinutes: 30, requiresConfirmation: true },
      ]),
      sse('done', { reason: 'stop', text: 'Ala ma kota' }),
      'event: ping\ndata: not json\n\n',
    ];
    const { value, fetchImpl } = endpoint(stream(body));
    const events: AssistantEvent[] = [];
    await runAssistant(
      value,
      'ask',
      [{ from: 'a', to: [], subject: 's', date: 'd', text: 't' }],
      'Co?',
      (event) => events.push(event),
    );
    expect(events.map((event) => event.type)).toEqual(['start', 'text', 'text', 'actions', 'done']);
    expect(events[3]).toMatchObject({ actions: [{ type: 'create_event' }] });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://mail.example/v1/assistant/ask');
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer home-token');
    expect(JSON.parse(init.body as string)).toMatchObject({ question: 'Co?' });
  });

  it('omits the question when there is none', async () => {
    const { value, fetchImpl } = endpoint(stream([sse('done', { reason: 'stop', text: '' })]));
    await runAssistant(value, 'summarize', [], undefined, () => undefined);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty('question');
  });

  it('classifies refusals by status', async () => {
    for (const [status, reason] of [
      [401, 'signed-out'],
      [402, 'plan-required'],
      [409, 'busy'],
      [429, 'rate-limited'],
      [404, 'unavailable'],
      [503, 'unavailable'],
      [500, 'failed'],
    ] as const) {
      const { value } = endpoint(new Response('', { status }));
      await expect(runAssistant(value, 'ask', [], undefined, () => undefined)).rejects.toMatchObject({
        reason,
      });
    }
  });

  it('tells exhausted credits apart from a missing plan by the problem type', async () => {
    const body = JSON.stringify({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/credits-exhausted',
    });
    const { value } = endpoint(new Response(body, { status: 402 }));
    await expect(runAssistant(value, 'ask', [], undefined, () => undefined)).rejects.toMatchObject({
      reason: 'credits-exhausted',
    });
  });

  it('classifies every refusal of the service by its problem type', async () => {
    for (const [status, type, reason] of [
      [403, 'assistant-sign-in-required', 'signed-out'],
      [402, 'plan-required', 'plan-required'],
      [402, 'credits-exhausted', 'credits-exhausted'],
      [409, 'assistant-busy', 'busy'],
      [429, 'assistant-rate-limited', 'rate-limited'],
      [503, 'assistant-unavailable', 'unavailable'],
    ] as const) {
      const body = JSON.stringify({ type: `https://docs.danaco-nexus.pl/nexus-mail/problems/${type}` });
      const { value } = endpoint(new Response(body, { status }));
      await expect(runAssistant(value, 'ask', [], undefined, () => undefined)).rejects.toMatchObject({
        reason,
      });
    }
  });

  it('reports an unreachable service and a missing token', async () => {
    const { value } = endpoint(() => Promise.reject(new Error('offline')));
    await expect(runAssistant(value, 'ask', [], undefined, () => undefined)).rejects.toMatchObject({
      reason: 'unavailable',
    });
    const { value: signedOut } = endpoint(stream([]), null);
    await expect(runAssistant(signedOut, 'ask', [], undefined, () => undefined)).rejects.toBeInstanceOf(
      SignedOutError,
    );
  });

  it('reports a stream that the service ended with an error', async () => {
    const { value } = endpoint(stream([sse('text', { text: 'a' }), sse('error', { reason: 'x' })]));
    await expect(runAssistant(value, 'ask', [], undefined, () => undefined)).rejects.toBeInstanceOf(
      AssistantError,
    );
  });

  it('reports a broken stream, but stays quiet when the person stopped it', async () => {
    const broken = () =>
      Promise.resolve(new Response(new ReadableStream({ pull: () => Promise.reject(new Error('reset')) })));
    await expect(
      runAssistant(endpoint(broken).value, 'ask', [], undefined, () => undefined),
    ).rejects.toMatchObject({ reason: 'interrupted' });
    const controller = new AbortController();
    controller.abort();
    await expect(
      runAssistant(endpoint(broken).value, 'ask', [], undefined, () => undefined, controller.signal),
    ).resolves.toBeUndefined();
  });
});

describe('assistantMail', () => {
  it('hands over what the person opened', () => {
    const view = {
      from: { name: null, email: 'anna@x.pl' },
      to: [{ name: 'Jan', email: 'jan@x.pl' }],
      subject: null,
      sentAt: null,
      receivedAt: '2026-10-01T08:00:00Z',
      text: 'Treść',
      encryption: 'none',
    } as unknown as MessageView;
    expect(assistantMail(view)).toEqual({
      from: 'anna@x.pl',
      to: ['jan@x.pl'],
      subject: '',
      date: '2026-10-01T08:00:00Z',
      text: 'Treść',
    });
  });

  it('refuses an encrypted message, also after it was decrypted here, and a message of unknown protection', () => {
    const base = { from: null, to: [], subject: null, sentAt: null, receivedAt: 'x', text: 'jawny tekst' };
    for (const encryption of ['pgp-mime', 'pgp-inline', 'smime']) {
      expect(() => assistantMail({ ...base, encryption } as unknown as MessageView)).toThrow(
        EncryptedMessageError,
      );
    }
    expect(() => assistantMail(base as unknown as MessageView)).toThrow(EncryptedMessageError);
    expect(describeError(new EncryptedMessageError())).toMatchObject({
      key: 'errors.assistantEncrypted',
      signIn: false,
    });
  });

  it('does not send armor that got into the text by another path', async () => {
    const { value, fetchImpl } = endpoint(stream([]));
    const armored = {
      from: 'a',
      to: [],
      subject: '',
      date: 'x',
      text: '-----BEGIN PGP MESSAGE-----\nabc',
    };
    await expect(runAssistant(value, 'summarize', [armored], undefined, vi.fn())).rejects.toBeInstanceOf(
      EncryptedMessageError,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
