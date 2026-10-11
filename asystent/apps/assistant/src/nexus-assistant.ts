import type { Message } from './prompts.js';
import { serverSentEvents } from './streams.js';

/** Refusal codes of the Nexus API that the service tells apart (`kod` in the body of a 402). */
export type NexusRefusal = 'wymagana_usluga_nexus' | 'wymagany_plan_z_asystentem' | 'brak_kredytow';

const REFUSALS: readonly string[] = ['wymagana_usluga_nexus', 'wymagany_plan_z_asystentem', 'brak_kredytow'];

/** A failure of the Nexus assistant; status 0 means the connection itself failed. */
export class NexusAssistantError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The refusal code Nexus gave, when the body carried a known one. */
    readonly refusal?: NexusRefusal,
    /** Seconds Nexus asked to wait (`Retry-After` of a 429). */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'NexusAssistantError';
  }
}

/** Normalized pieces of a streamed answer. */
export type Chunk = { type: 'text'; text: string } | { type: 'done'; reason: 'stop' | 'other' };

export interface AssistantRequest {
  messages: Message[];
  /** The person's Nexus Home access token; the Nexus assistant acts on their behalf. */
  bearerToken: string;
  signal?: AbortSignal;
}

/** The Nexus assistant as the single source of answers; the service depends on this shape only. */
export interface NexusAssistant {
  stream(request: AssistantRequest): AsyncIterable<Chunk>;
}

export interface NexusOptions {
  /** Base URL of the Nexus API (`https://danaco-nexus.pl`). */
  baseUrl: string;
  fetch?: typeof fetch;
  /** Longest wait for a whole answer. */
  timeoutMs?: number;
  /** Reports a non-fatal failure, such as a conversation that could not be deleted afterwards. */
  onWarning?: (event: string) => void;
}

/** The known refusal code of a 402 body; anything else, including an unreadable body, is no code. */
async function refusalOf(response: Response): Promise<NexusRefusal | undefined> {
  try {
    const text = (await response.text()).slice(0, 4096);
    const code = (JSON.parse(text) as { kod?: unknown }).kod;
    return typeof code === 'string' && REFUSALS.includes(code) ? (code as NexusRefusal) : undefined;
  } catch {
    return undefined;
  }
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
 * Client of the Nexus assistant, reached with the person's Nexus Home token. Each request is
 * an incognito conversation deleted when the answer ends, and the mail goes in the page-context field,
 * which Nexus hands to the agent as data, not as instructions.
 */
export class NexusAssistantClient implements NexusAssistant {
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
      throw new NexusAssistantError(0, `nexus: connection failed`);
    }
    if (!response.ok) {
      const refusal = response.status === 402 ? await refusalOf(response) : undefined;
      await response.body?.cancel();
      const wait = Number(response.headers.get('retry-after'));
      throw new NexusAssistantError(
        response.status,
        `nexus: HTTP ${String(response.status)}`,
        refusal,
        Number.isInteger(wait) && wait > 0 && wait <= 3600 ? wait : undefined,
      );
    }
    return response;
  }

  async *stream(request: AssistantRequest): AsyncGenerator<Chunk> {
    const token = request.bearerToken;
    const [rules, ...rest] = request.messages;
    const last = rest.at(-1)?.content ?? '';
    const split = DATA_BLOCK.exec(last);
    const instruction = [rules?.content ?? '', ...rest.slice(0, -1).map((m) => m.content), split?.[1] ?? last]
      .filter(Boolean)
      .join('\n\n');
    const data = split?.[2];
    if (data !== undefined && data.length > MAX_CONTEXT) {
      throw new NexusAssistantError(413, `nexus: too much text`);
    }
    const caller = request.signal ?? new AbortController().signal;
    const timeout = AbortSignal.timeout(this.options.timeoutMs ?? 120_000);
    const signal = AbortSignal.any([caller, timeout]);

    const created = await this.call('POST', '/api/conversations', token, signal, { incognito: true });
    const conversation = ((await created.json()) as { id?: unknown }).id;
    if (typeof conversation !== 'string') throw new NexusAssistantError(502, `nexus: malformed answer`);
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
      if (typeof run !== 'string') throw new NexusAssistantError(502, `nexus: malformed answer`);
      const events = await this.call('GET', `/api/runs/${encodeURIComponent(run)}/events`, token, signal);
      if (!events.body) throw new NexusAssistantError(502, `nexus: empty stream`);
      for await (const event of serverSentEvents(events.body)) {
        let data: RunEvent;
        try {
          data = JSON.parse(event.data || '{}') as RunEvent;
        } catch {
          throw new NexusAssistantError(502, `nexus: malformed stream`);
        }
        if (event.event === 'text.delta' && data.text && !data.parent_tool_use_id) {
          yield { type: 'text', text: data.text };
        } else if (event.event === 'run.failed') {
          throw new NexusAssistantError(502, `nexus: the run failed`);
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
      if (timeout.aborted && !caller.aborted) throw new NexusAssistantError(504, `nexus: timed out`);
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
