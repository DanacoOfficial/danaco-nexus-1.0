// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-stream.test.ts
// Responsibility:   Implements assistant-stream.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { type AssistantEvent, askForText, runAssistantRequest } from './assistant.js';
import { AssistantError, EncryptedMessageError, SignedOutError } from './errors.js';

const stream = (...blocks: string[]) => new Response(blocks.join(''), { status: 200 });
const block = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

function endpoint(response: () => Response | Promise<Response>, token: string | null = 'token', url = 'https://asystent.example.pl/') {
  const fetchMock = vi.fn((_input: string, _init?: RequestInit) => Promise.resolve(response()));
  return { endpoint: { url, token: () => Promise.resolve(token), fetch: fetchMock as unknown as typeof fetch }, fetchMock };
}

const run = async (response: () => Response | Promise<Response>, extra: Partial<Parameters<typeof runAssistantRequest>[1]> = {}) => {
  const events: AssistantEvent[] = [];
  const { endpoint: target, fetchMock } = endpoint(response);
  await runAssistantRequest(target, { task: 'summarize', messages: [], ...extra }, (event) => events.push(event));
  return { events, fetchMock };
};

const failure = async (response: Response) => {
  const { endpoint: target } = endpoint(() => response);
  return runAssistantRequest(target, { task: 'summarize', messages: [] }, vi.fn()).then(
    () => null,
    (error: unknown) => error,
  );
};

describe('the stream of the assistant', () => {
  it('posts the task to the address without a trailing slash, with the token', async () => {
    const { fetchMock } = await run(() => stream(block('done', { reason: 'stop', text: '' })), { question: 'o co chodzi?' });
    const [address, init] = fetchMock.mock.calls[0]!;
    expect(address).toBe('https://asystent.example.pl/summarize');
    expect(init).toMatchObject({ method: 'POST', headers: { authorization: 'Bearer token' } });
    expect(JSON.parse(init?.body as string)).toMatchObject({ messages: [], question: 'o co chodzi?' });
  });

  it('reports the events in order and skips what it does not know', async () => {
    const { events } = await run(() =>
      stream(
        block('start', {}),
        block('text', { text: 'Ala ' }),
        block('actions', [{ type: 'addTask' }]),
        block('actions', { not: 'a list' }),
        block('weird', {}),
        'event: text\ndata: {broken\n\n',
        'event: text\n\n',
        block('done', { reason: 'stop', text: 'Ala ma kota' }),
      ),
    );
    expect(events).toEqual([
      { type: 'start' },
      { type: 'text', text: 'Ala ' },
      { type: 'actions', actions: [{ type: 'addTask' }] },
      { type: 'actions', actions: [] },
      { type: 'done', reason: 'stop', text: 'Ala ma kota' },
    ]);
  });

  it('reads a block that arrives in pieces', async () => {
    const pieces = ['event: te', 'xt\ndata: {"text":"A"}\n', '\n'];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece));
        controller.close();
      },
    });
    const { events } = await run(() => new Response(body, { status: 200 }));
    expect(events).toEqual([{ type: 'text', text: 'A' }]);
  });

  it('takes a block without a name as a message the client does not know', async () => {
    const { events } = await run(() => stream('data: {"text":"x"}\n\n'));
    expect(events).toEqual([]);
  });

  it('fails when the service says the answer was interrupted', async () => {
    const error = await failure(stream(block('text', { text: 'A' }), 'event: error\ndata: {}\n\n'));
    expect(error).toMatchObject({ reason: 'interrupted' });
  });

  it('fails as interrupted when the stream breaks, and ends quietly when the person cancelled', async () => {
    const broken = {
      ok: true,
      status: 200,
      body: { getReader: () => ({ read: () => Promise.reject(new Error('reset')) }) },
    } as unknown as Response;
    expect(await failure(broken)).toMatchObject({ reason: 'interrupted' });
    const controller = new AbortController();
    controller.abort();
    const { endpoint: target } = endpoint(() => broken);
    await expect(runAssistantRequest(target, { task: 'summarize', messages: [] }, vi.fn(), controller.signal)).resolves.toBeUndefined();
  });
});

describe('what the assistant refuses', () => {
  it('needs a token of the person', async () => {
    const { endpoint: target } = endpoint(() => stream(), null);
    await expect(runAssistantRequest(target, { task: 'summarize', messages: [] }, vi.fn())).rejects.toBeInstanceOf(SignedOutError);
  });

  it('does not read an encrypted message', async () => {
    const { endpoint: target, fetchMock } = endpoint(() => stream());
    const messages = [{ text: '-----BEGIN PGP MESSAGE-----\nabc' }] as never;
    await expect(runAssistantRequest(target, { task: 'summarize', messages }, vi.fn())).rejects.toBeInstanceOf(EncryptedMessageError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a service that cannot be reached', async () => {
    const target = { url: 'https://a.pl', token: () => Promise.resolve('t'), fetch: (() => Promise.reject(new Error('down'))) as unknown as typeof fetch };
    await expect(runAssistantRequest(target, { task: 'summarize', messages: [] }, vi.fn())).rejects.toMatchObject({ reason: 'unavailable' });
  });

  it('names the problem by its type', async () => {
    const reasons: [string, string][] = [
      ['assistant-sign-in-required', 'signed-out'],
      ['credits-exhausted', 'credits-exhausted'],
      ['plan-required', 'plan-required'],
      ['assistant-busy', 'busy'],
      ['assistant-rate-limited', 'rate-limited'],
      ['assistant-unavailable', 'unavailable'],
    ];
    for (const [type, reason] of reasons) {
      expect(await failure(Response.json({ type: `https://errors.example.pl/${type}` }, { status: 500 }))).toMatchObject({ reason });
    }
  });

  it('falls back to the status when the body names no problem', async () => {
    const statuses: [number, string][] = [
      [401, 'signed-out'],
      [403, 'signed-out'],
      [402, 'plan-required'],
      [409, 'busy'],
      [429, 'rate-limited'],
      [413, 'too-large'],
      [404, 'unavailable'],
      [503, 'unavailable'],
      [500, 'failed'],
    ];
    for (const [status, reason] of statuses) {
      const error = await failure(new Response('not json', { status }));
      expect(error).toBeInstanceOf(AssistantError);
      expect(error).toMatchObject({ reason });
    }
    expect(await failure(Response.json({ type: 5 }, { status: 429 }))).toMatchObject({ reason: 'rate-limited' });
  });

  it('refuses an answer without a body', async () => {
    expect(await failure({ ok: true, status: 200, body: null, json: () => Promise.resolve({}) } as unknown as Response)).toMatchObject({ reason: 'failed' });
  });
});

describe('help in the editor', () => {
  it('gives the text the assistant wrote, the final text replacing what streamed', async () => {
    const { endpoint: target } = endpoint(() => stream(block('text', { text: 'Dzień ' }), block('text', { text: 'dobry' }), block('done', { reason: 'stop', text: '' })));
    await expect(askForText(target, { task: 'improve', text: 'x' })).resolves.toBe('Dzień dobry');
    const { endpoint: other } = endpoint(() => stream(block('text', { text: 'Dzień ' }), block('done', { reason: 'stop', text: 'Dzień dobry!' })));
    await expect(askForText(other, { task: 'improve', text: 'x' })).resolves.toBe('Dzień dobry!');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
