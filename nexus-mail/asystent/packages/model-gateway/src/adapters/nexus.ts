import { serverSentEvents } from '../streams.js';
import { type Chunk, type ModelRequest, type ProviderAdapter, ProviderError } from '../types.js';

export interface NexusOptions {
  /** Base URL of the Nexus API (`https://danaco-nexus.pl`). */
  baseUrl: string;
  fetch?: typeof fetch;
  /** Longest wait for a whole answer. */
  timeoutMs?: number;
  /** Reports a non-fatal failure, such as a conversation that could not be deleted afterwards. */
  onWarning?: (event: string) => void;
}

/** Largest page context the Nexus API accepts. */
const MAX_CONTEXT = 60_000;
const DATA_BLOCK = /^([\s\S]*?)\n\n(DATA-[A-Za-z0-9_-]+\n[\s\S]*\nEND-[A-Za-z0-9_-]+)$/;

interface RunEvent {
  text?: string;
  error?: string;
  parent_tool_use_id?: string;
}

/**
 * The Nexus assistant as a model provider, reached with the person's Nexus Home token. Each request is
 * an incognito conversation deleted when the answer ends, and the mail goes in the page-context field,
 * which Nexus hands to the agent as data, not as instructions.
 */
export class NexusAdapter implements ProviderAdapter {
  readonly id = 'nexus';

  constructor(private readonly options: NexusOptions) {}

  private async call(
    method: 'POST' | 'DELETE' | 'GET',
    path: string,
    token: string,
    signal: AbortSignal,
    body?: unknown,
  ): Promise<Response> {
    let response: Response;
    try {
      response = await (this.options.fetch ?? fetch)(`${this.options.baseUrl.replace(/\/+$/, '')}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: method === 'GET' ? 'text/event-stream' : 'application/json',
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal,
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ProviderError(this.id, 0, `${this.id}: connection failed`);
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new ProviderError(this.id, response.status, `${this.id}: HTTP ${String(response.status)}`);
    }
    return response;
  }

  async *stream(request: ModelRequest): AsyncGenerator<Chunk> {
    const token = request.bearerToken;
    if (!token)
      throw new ProviderError(this.id, 403, `${this.id}: no assistant access in the session`, false);
    const [rules, ...rest] = request.messages;
    const last = rest.at(-1)?.content ?? '';
    const split = DATA_BLOCK.exec(last);
    const instruction = [rules?.content ?? '', ...rest.slice(0, -1).map((m) => m.content), split?.[1] ?? last]
      .filter(Boolean)
      .join('\n\n');
    const data = split?.[2];
    if (data !== undefined && data.length > MAX_CONTEXT) {
      throw new ProviderError(this.id, 413, `${this.id}: too much text`, false);
    }
    const caller = request.signal ?? new AbortController().signal;
    const timeout = AbortSignal.timeout(this.options.timeoutMs ?? 120_000);
    const signal = AbortSignal.any([caller, timeout]);

    const created = await this.call('POST', '/api/conversations', token, signal, { incognito: true });
    const conversation = ((await created.json()) as { id?: unknown }).id;
    if (typeof conversation !== 'string')
      throw new ProviderError(this.id, 502, `${this.id}: malformed answer`);
    try {
      const sent = await this.call(
        'POST',
        `/api/conversations/${encodeURIComponent(conversation)}/messages`,
        token,
        signal,
        {
          text: instruction,
          ...(data === undefined
            ? {}
            : { kontekst_strony: { adres: 'nexus-mail://assistant', tytul: 'Nexus Mail', tekst: data } }),
        },
      );
      const run = ((await sent.json()) as { run_id?: unknown }).run_id;
      if (typeof run !== 'string') throw new ProviderError(this.id, 502, `${this.id}: malformed answer`);
      const events = await this.call('GET', `/api/runs/${encodeURIComponent(run)}/events`, token, signal);
      if (!events.body) throw new ProviderError(this.id, 502, `${this.id}: empty stream`);
      for await (const event of serverSentEvents(events.body)) {
        let data: RunEvent;
        try {
          data = JSON.parse(event.data || '{}') as RunEvent;
        } catch {
          throw new ProviderError(this.id, 502, `${this.id}: malformed stream`);
        }
        if (event.event === 'text.delta' && data.text && !data.parent_tool_use_id) {
          yield { type: 'text', text: data.text };
        } else if (event.event === 'run.failed') {
          throw new ProviderError(this.id, 502, `${this.id}: the run failed`);
        } else if (event.event === 'run.completed') {
          yield { type: 'done', reason: 'stop' };
          return;
        } else if (event.event === 'run.cancelled') {
          yield { type: 'done', reason: 'other' };
          return;
        }
      }
      yield { type: 'done', reason: 'other' };
    } catch (error) {
      if (timeout.aborted && !caller.aborted)
        throw new ProviderError(this.id, 504, `${this.id}: timed out`, false);
      throw error;
    } finally {
      await this.discard(conversation, token);
    }
  }

  private async discard(conversation: string, token: string): Promise<void> {
    try {
      const response = await this.call(
        'DELETE',
        `/api/conversations/${encodeURIComponent(conversation)}`,
        token,
        AbortSignal.timeout(10_000),
      );
      await response.body?.cancel();
    } catch {
      this.options.onWarning?.('nexus-conversation-not-deleted');
    }
  }
}
