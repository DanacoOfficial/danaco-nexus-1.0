import { describe, expect, it, vi } from 'vitest';
import { type AssistantEvent, runAssistant } from './assistant';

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

async function run(response: Response, question?: string) {
  const events: AssistantEvent[] = [];
  const fetchImpl = vi.fn().mockResolvedValue(response);
  await runAssistant('summarize', [MAIL], question, (event) => events.push(event), {
    fetch: fetchImpl as typeof fetch,
  });
  return { events, fetchImpl };
}

describe('runAssistant', () => {
  it('posts to the BFF with the CSRF marker and reads every event across chunk boundaries', async () => {
    const body = [
      'event: start\ndata: {"provider":"ollama"}\n\n',
      'event: text\ndata: {"text":"Spotkanie "}\n\n',
      'event: text\ndata: {"text":"jutro."}\n\n',
      'event: actions\ndata: [{"type":"create_event","title":"S","start":"2026-10-01T10:00:00","durationMinutes":30,"requiresConfirmation":true}]\n\n',
      ': comment\n\n',
      'event: unknown\ndata: {}\n\n',
      'event: done\ndata: {"reason":"stop","text":"Spotkanie jutro."}\n\n',
    ].join('');
    const { events, fetchImpl } = await run(streamed(body, 13), 'Kiedy?');
    expect(events).toEqual([
      { type: 'start', provider: 'ollama' },
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      {
        type: 'actions',
        actions: [expect.objectContaining({ type: 'create_event', requiresConfirmation: true })],
      },
      { type: 'done', reason: 'stop', text: 'Spotkanie jutro.' },
    ]);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/assistant/summarize');
    expect(new Headers(init.headers).get('x-requested-with')).toBe('nexus');
    expect(JSON.parse(init.body as string)).toEqual({ messages: [MAIL], question: 'Kiedy?' });
  });

  it('reports an interrupted stream', async () => {
    const { events } = await run(streamed('event: error\ndata: {"type":"interrupted"}\n\n'));
    expect(events).toEqual([{ type: 'error', reason: 'interrupted' }]);
  });

  it('maps HTTP failures to user-facing reasons', async () => {
    const status = async (code: number, headers: Record<string, string> = {}) =>
      (await run(new Response(null, { status: code, headers }))).events[0];
    expect(await status(401)).toEqual({ type: 'error', reason: 'signed-out' });
    expect(await status(429, { 'retry-after': '10' })).toEqual({
      type: 'error',
      reason: 'rate-limited',
      retryAfter: 10,
    });
    expect(await status(429)).toEqual({ type: 'error', reason: 'rate-limited' });
    expect(await status(404)).toEqual({ type: 'error', reason: 'unavailable' });
    expect(await status(503)).toEqual({ type: 'error', reason: 'unavailable' });
    expect(await status(500)).toEqual({ type: 'error', reason: 'failed' });
  });

  it('omits an empty question and uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(streamed('event: done\ndata: {"reason":"stop","text":""}\n\n')),
    );
    globalThis.fetch = fetchImpl as typeof fetch;
    try {
      const controller = new AbortController();
      await runAssistant('ask', [MAIL], undefined, () => undefined, { signal: controller.signal });
      const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
      expect(JSON.parse(init.body as string)).toEqual({ messages: [MAIL] });
      expect(init.signal).toBe(controller.signal);
      await runAssistant('ask', [MAIL], undefined, () => undefined);
    } finally {
      globalThis.fetch = original;
    }
  });
});
