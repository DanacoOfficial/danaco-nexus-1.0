// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/assistant.test.ts
// Responsibility:   Implements assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { type AssistantEvent, type AssistantRequest, askForText, runAssistant } from './assistant';

const MAIL = { from: 'anna@example.com', to: ['jan@example.com'], subject: 'S', date: 'D', text: 'T' };

function streamed(text: string, split = 9): Response {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, split));
        controller.enqueue(bytes.slice(split));
        controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

async function run(response: Response, request: AssistantRequest = { task: 'summarize', messages: [MAIL] }) {
  const events: AssistantEvent[] = [];
  const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(response),
  );
  await runAssistant(request, (event) => events.push(event), { fetch: fetchImpl as unknown as typeof fetch });
  return { events, fetchImpl };
}

const problem = (status: number, type: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ type: `https://docs.danaco-nexus.pl/nexus-mail/problems/${type}` }), {
    status,
    headers: { 'content-type': 'application/problem+json', ...headers },
  });

describe('runAssistant', () => {
  it('posts to the BFF with the CSRF marker and reads every event across chunk boundaries', async () => {
    const body = [
      'event: start\ndata: {}\n\n',
      'event: text\ndata: {"text":"Spotkanie "}\n\n',
      'event: text\ndata: {"text":"jutro."}\n\n',
      'event: actions\ndata: [{"type":"create_event","title":"S","start":"2026-10-01T10:00:00","durationMinutes":30,"requiresConfirmation":true}]\n\n',
      ': comment\n\n',
      'event: unknown\ndata: {}\n\n',
      'event: done\ndata: {"reason":"stop","text":"Spotkanie jutro."}\n\n',
    ].join('');
    const { events, fetchImpl } = await run(streamed(body, 13), {
      task: 'ask_mailbox',
      messages: [MAIL],
      question: 'Kiedy?',
      timeZone: 'Europe/Warsaw',
    });
    expect(events).toEqual([
      { type: 'start' },
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      {
        type: 'actions',
        actions: [expect.objectContaining({ type: 'create_event', requiresConfirmation: true })],
      },
      { type: 'done', reason: 'stop', text: 'Spotkanie jutro.' },
    ]);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/assistant/ask_mailbox');
    expect(new Headers(init.headers).get('x-requested-with')).toBe('nexus');
    expect(JSON.parse(init.body as string)).toEqual({
      messages: [MAIL],
      question: 'Kiedy?',
      timeZone: 'Europe/Warsaw',
    });
  });

  it('reports an interrupted stream', async () => {
    const { events } = await run(streamed('event: error\ndata: {"type":"interrupted"}\n\n'));
    expect(events).toEqual([{ type: 'error', reason: 'interrupted' }]);
  });

  it('maps HTTP failures to user-facing reasons', async () => {
    const status = async (response: Response) => (await run(response)).events[0];
    expect(await status(new Response(null, { status: 401 }))).toEqual({
      type: 'error',
      reason: 'signed-out',
    });
    expect(await status(problem(403, 'assistant-sign-in-required'))).toEqual({
      type: 'error',
      reason: 'sign-in-required',
    });
    expect(await status(new Response(null, { status: 403 }))).toEqual({ type: 'error', reason: 'failed' });
    expect(await status(problem(402, 'plan-required'))).toEqual({ type: 'error', reason: 'plan-required' });
    expect(await status(problem(402, 'credits-exhausted'))).toEqual({
      type: 'error',
      reason: 'credits-exhausted',
    });
    expect(await status(problem(409, 'assistant-busy'))).toEqual({ type: 'error', reason: 'busy' });
    expect(await status(problem(413, 'input-too-large'))).toEqual({ type: 'error', reason: 'too-large' });
    expect(await status(problem(429, 'rate-limited', { 'retry-after': '10' }))).toEqual({
      type: 'error',
      reason: 'rate-limited',
      retryAfter: 10,
    });
    expect(await status(problem(429, 'rate-limited'))).toEqual({ type: 'error', reason: 'rate-limited' });
    expect(await status(new Response(null, { status: 404 }))).toEqual({
      type: 'error',
      reason: 'unavailable',
    });
    expect(await status(problem(503, 'assistant-unavailable'))).toEqual({
      type: 'error',
      reason: 'unavailable',
    });
    expect(await status(new Response(null, { status: 500 }))).toEqual({ type: 'error', reason: 'failed' });
  });

  it('uses the platform fetch by default and passes the abort signal on', async () => {
    const original = globalThis.fetch;
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(streamed('event: done\ndata: {"reason":"stop","text":""}\n\n')),
    );
    globalThis.fetch = fetchImpl as unknown as typeof fetch;
    try {
      const controller = new AbortController();
      await runAssistant({ task: 'digest', messages: [MAIL] }, () => undefined, {
        signal: controller.signal,
      });
      const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
      expect(JSON.parse(init.body as string)).toEqual({ messages: [MAIL] });
      expect(init.signal).toBe(controller.signal);
      await runAssistant({ task: 'digest', messages: [MAIL] }, () => undefined);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('askForText', () => {
  const script =
    (...events: AssistantEvent[]): typeof runAssistant =>
    (_request, onEvent) => {
      for (const event of events) onEvent(event);
      return Promise.resolve();
    };

  it('collects the text, preferring the final text of the answer', async () => {
    const streamedOnly = await askForText(
      { task: 'improve', text: 'x' },
      script({ type: 'text', text: 'Do' }, { type: 'text', text: 'bry' }),
    );
    expect(streamedOnly).toEqual({ text: 'Dobry', failure: null });
    const final = await askForText(
      { task: 'improve', text: 'x' },
      script({ type: 'text', text: 'Do' }, { type: 'done', reason: 'stop', text: 'Dobry tekst.' }),
      new AbortController().signal,
    );
    expect(final).toEqual({ text: 'Dobry tekst.', failure: null });
  });

  it('reports why there is no text', async () => {
    expect(
      await askForText({ task: 'shorten', text: 'x' }, script({ type: 'error', reason: 'plan-required' })),
    ).toEqual({ text: null, failure: 'plan-required' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
