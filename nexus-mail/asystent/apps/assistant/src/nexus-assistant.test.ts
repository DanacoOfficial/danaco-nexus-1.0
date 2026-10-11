import { describe, expect, it, vi } from 'vitest';
import { type AssistantRequest, NexusAssistantClient, NexusAssistantError } from './nexus-assistant.js';
import { all, streamResponse } from './test-support/streams.js';

const PLAIN_REQUEST: AssistantRequest = {
  messages: [
    { role: 'system', content: 'Jesteś asystentem.' },
    { role: 'user', content: 'Cześć' },
    { role: 'assistant', content: 'Dzień dobry' },
    { role: 'user', content: 'Streść' },
  ],
  bearerToken: 't',
};

const DATA_REQUEST: AssistantRequest = {
  messages: [
    { role: 'system', content: 'Zasady.' },
    { role: 'user', content: 'Streść rozmowę.\n\nDATA-abc\nFrom: a@b.pl\n\nTreść\nEND-abc' },
  ],
  bearerToken: 'home-token',
};

interface Recorded {
  method: string;
  url: string;
  authorization: string | null;
  body: Record<string, unknown> | null;
}

/** The Nexus API: conversations, messages and the event stream of a run, answered by route. */
function nexus(events: string, overrides: Record<string, () => Response> = {}) {
  const requests: Recorded[] = [];
  const answers: Record<string, () => Response> = {
    'POST /api/conversations': () => Response.json({ id: 'c1' }, { status: 201 }),
    'POST /api/conversations/c1/messages': () => Response.json({ run_id: 'r1' }, { status: 202 }),
    'GET /api/runs/r1/events': () => streamResponse(events),
    'DELETE /api/conversations/c1': () => Response.json({ ok: true }),
    ...overrides,
  };
  const fetchImpl = ((input: string | URL | Request, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const url = new URL(String(input));
    requests.push({
      method,
      url: url.pathname,
      authorization: new Headers(init.headers).get('authorization'),
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null,
    });
    const answer = answers[`${method} ${url.pathname}`];
    return answer ? Promise.resolve(answer()) : Promise.reject(new TypeError('unexpected request'));
  }) as typeof fetch;
  return { fetch: fetchImpl, requests };
}

const sse = (...events: [string, unknown][]) =>
  events.map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join('');

const client = (fetch: typeof globalThis.fetch, extra: { timeoutMs?: number } = {}) =>
  new NexusAssistantClient({ baseUrl: 'https://nexus.example/', fetch, ...extra });

describe('NexusAssistantClient', () => {
  it('asks the Nexus assistant in an incognito conversation, streams its text and deletes the conversation', async () => {
    const { fetch, requests } = nexus(
      sse(
        ['run.started', {}],
        ['text.delta', { text: 'Spotkanie ' }],
        ['text.delta', { text: 'narzędzia', parent_tool_use_id: 'tool-1' }],
        ['text.delta', { text: 'jutro.' }],
        ['run.completed', {}],
      ),
    );
    expect(await all(client(fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      { type: 'done', reason: 'stop' },
    ]);
    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'POST /api/conversations',
      'POST /api/conversations/c1/messages',
      'GET /api/runs/r1/events',
      'DELETE /api/conversations/c1',
    ]);
    expect(requests.every((request) => request.authorization === 'Bearer home-token')).toBe(true);
    expect(requests[0]?.body).toEqual({ incognito: true });
    expect(requests[1]?.body).toEqual({
      text: 'Zasady.\n\nStreść rozmowę.',
      kontekst_strony: {
        adres: 'nexus-mail://assistant',
        tytul: 'Nexus Mail',
        tekst: 'DATA-abc\nFrom: a@b.pl\n\nTreść\nEND-abc',
      },
    });
  });

  it('sends a request without a data block as plain text', async () => {
    const { fetch, requests } = nexus(sse(['run.completed', {}]));
    await all(client(fetch).stream(PLAIN_REQUEST));
    expect(requests[1]?.body).toEqual({ text: 'Jesteś asystentem.\n\nCześć\n\nDzień dobry\n\nStreść' });
  });

  it('ends on a cancelled run and on a stream that stops without a final event', async () => {
    const cancelled = nexus(sse(['run.cancelled', {}]));
    expect(await all(client(cancelled.fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'done', reason: 'other' },
    ]);
    const cut = nexus(sse(['text.delta', { text: 'a' }]));
    expect(await all(client(cut.fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'text', text: 'a' },
      { type: 'done', reason: 'other' },
    ]);
  });

  it('refuses a request with too much text before calling Nexus', async () => {
    const { fetch, requests } = nexus('');
    const huge: AssistantRequest = {
      messages: [
        { role: 'system', content: 'R' },
        { role: 'user', content: `x\n\nDATA-a\n${'y'.repeat(60_001)}\nEND-a` },
      ],
      bearerToken: 't',
    };
    await expect(all(client(fetch).stream(huge))).rejects.toMatchObject({ status: 413 });
    expect(requests).toEqual([]);
  });

  it('reports the status Nexus refused with, without echoing its text', async () => {
    const refuse = (status: number) =>
      all(
        client(nexus('', { 'POST /api/conversations': () => new Response('x', { status }) }).fetch).stream(
          DATA_REQUEST,
        ),
      ).catch((error: unknown) => error as NexusAssistantError);
    for (const status of [401, 402, 409, 429, 503]) {
      const error = await refuse(status);
      expect(error).toBeInstanceOf(NexusAssistantError);
      expect(error).toMatchObject({ status, message: `nexus: HTTP ${String(status)}` });
    }
  });

  it('reads the refusal code of a 402 and the wait of a 429, ignoring anything unknown', async () => {
    const refuse = (response: () => Response) =>
      all(client(nexus('', { 'POST /api/conversations': response }).fetch).stream(DATA_REQUEST)).then(
        () => {
          throw new Error('the request was expected to be refused');
        },
        (error: unknown) => error as NexusAssistantError,
      );
    expect(await refuse(() => Response.json({ kod: 'brak_kredytow' }, { status: 402 }))).toMatchObject({
      status: 402,
      refusal: 'brak_kredytow',
    });
    expect(
      await refuse(() => Response.json({ kod: 'wymagany_plan_z_asystentem' }, { status: 402 })),
    ).toMatchObject({ refusal: 'wymagany_plan_z_asystentem' });
    expect(
      (await refuse(() => Response.json({ kod: 'cos_innego' }, { status: 402 }))).refusal,
    ).toBeUndefined();
    expect((await refuse(() => new Response('nie json', { status: 402 }))).refusal).toBeUndefined();
    expect(
      await refuse(() => new Response('x', { status: 429, headers: { 'retry-after': '5' } })),
    ).toMatchObject({ status: 429, retryAfterSeconds: 5 });
  });

  it('fails on a failed run without echoing it, and still deletes the conversation', async () => {
    const failed = nexus(sse(['run.failed', { error: 'secret prompt echoed' }]));
    const failure = (await all(client(failed.fetch).stream(DATA_REQUEST)).then(
      () => null,
      (error: unknown) => error,
    )) as NexusAssistantError;
    expect(failure).toMatchObject({ status: 502 });
    expect(failure.message).not.toContain('secret');
    expect(failed.requests.at(-1)?.method).toBe('DELETE');
  });

  it('fails on a malformed stream and on malformed answers', async () => {
    const malformed = nexus('event: text.delta\ndata: {oops\n\n');
    await expect(all(client(malformed.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
    const noConversation = nexus('', { 'POST /api/conversations': () => Response.json({}) });
    await expect(all(client(noConversation.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({
      status: 502,
    });
    const noRun = nexus('', { 'POST /api/conversations/c1/messages': () => Response.json({}) });
    await expect(all(client(noRun.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
    const noBody = nexus('', { 'GET /api/runs/r1/events': () => new Response(null, { status: 200 }) });
    await expect(all(client(noBody.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
  });

  it('reports a conversation that could not be deleted without failing the answer', async () => {
    const warn = vi.fn();
    const { fetch } = nexus(sse(['run.completed', {}]), {
      'DELETE /api/conversations/c1': () => new Response('', { status: 500 }),
    });
    await all(
      new NexusAssistantClient({ baseUrl: 'https://n', fetch, onWarning: warn }).stream(DATA_REQUEST),
    );
    expect(warn).toHaveBeenCalledWith('nexus-conversation-not-deleted');
  });

  it('reports a lost connection as status 0 and lets a cancellation through', async () => {
    const lost = (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch;
    await expect(all(client(lost).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 0 });
    const controller = new AbortController();
    controller.abort();
    const aborted = ((_input: string | URL | Request, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return Promise.resolve(new Response(''));
    }) as typeof fetch;
    await expect(
      all(client(aborted).stream({ ...DATA_REQUEST, signal: controller.signal })),
    ).rejects.not.toBeInstanceOf(NexusAssistantError);
  });

  it('gives up on an answer that takes too long', async () => {
    const slow = ((input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/events')) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      }
      if (url.endsWith('/messages')) return Promise.resolve(Response.json({ run_id: 'r1' }));
      if (init?.method === 'DELETE') return Promise.resolve(Response.json({}));
      return Promise.resolve(Response.json({ id: 'c1' }));
    }) as typeof fetch;
    await expect(all(client(slow, { timeoutMs: 20 }).stream(DATA_REQUEST))).rejects.toMatchObject({
      status: 504,
    });
  });
});
