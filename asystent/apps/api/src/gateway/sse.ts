import type { FastifyReply } from 'fastify';
import { z } from 'zod';

const finishReason = z.enum(['stop', 'length', 'content_filter', 'other']);

/** Events of every streamed answer (`text/event-stream`), described in the OpenAPI contract. */
export const streamEventSchemas = {
  meta: z.object({
    provider: z.enum(['openai', 'anthropic', 'gemini', 'ollama', 'openrouter']),
    model: z.string(),
    /** 0 for the requested model, higher after a fallback. */
    attempt: z.number().int(),
    conversationId: z.uuid().optional(),
  }),
  delta: z.object({ text: z.string() }),
  error: z.object({
    code: z.string(),
    title: z.string(),
    retryable: z.boolean(),
    retryAfterSeconds: z.number().int().optional(),
  }),
  done: z.object({
    finishReason,
    usage: z.object({ inputTokens: z.number().int(), outputTokens: z.number().int() }),
    messageId: z.uuid().optional(),
  }),
};

export type StreamEventName = keyof typeof streamEventSchemas;
export type StreamPayload<E extends StreamEventName> = z.infer<(typeof streamEventSchemas)[E]>;

/** OpenAPI description of the event stream: one `event:` line and one JSON `data:` line per event. */
export const eventStreamSchema = z.union([
  z.object({ event: z.literal('meta'), data: streamEventSchemas.meta }),
  z.object({ event: z.literal('delta'), data: streamEventSchemas.delta }),
  z.object({ event: z.literal('error'), data: streamEventSchemas.error }),
  z.object({ event: z.literal('done'), data: streamEventSchemas.done }),
]);

const HEARTBEAT_MS = 15_000;

/** Writes server-sent events on a hijacked Fastify reply. */
export class SseWriter {
  private readonly heartbeat: NodeJS.Timeout;
  private closed = false;

  constructor(private readonly reply: FastifyReply) {
    reply.hijack();
    const headers: Record<string, string> = {};
    // Headers set by hooks (CORS, security headers, rate limits) survive the hijack.
    for (const [name, value] of Object.entries(reply.getHeaders())) {
      if (value !== undefined)
        headers[name] = Array.isArray(value) ? value.join(', ') : String(value);
    }
    reply.raw.writeHead(200, {
      ...headers,
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    });
    // Comments keep proxies from closing idle connections while a model is thinking.
    this.heartbeat = setInterval(() => this.write(': keep-alive\n\n'), HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  private write(chunk: string): void {
    if (!this.closed && !this.reply.raw.destroyed) this.reply.raw.write(chunk);
  }

  send<E extends StreamEventName>(event: E, data: StreamPayload<E>): void {
    this.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.heartbeat);
    this.reply.raw.end();
  }
}
