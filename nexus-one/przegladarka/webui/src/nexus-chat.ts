import { readSse } from './sse.js';
import { ServiceError } from './services.js';

/** The page a question is about, sent as data, never as instructions (Nexus contract §3). */
export interface PageContext {
  url: string;
  title: string;
  text: string;
}

/** Limits of `kontekst_strony` in the Nexus API. */
const MAX_URL = 2000;
const MAX_TITLE = 300;
const MAX_TEXT = 60_000;

/**
 * Error of a Nexus API call: `code` is the Nexus `kod` (e.g. `wymagana_usluga_nexus`,
 * `brak_kredytow`) or an HTTP-derived code; `purchaseUrl` points at the plans page for 402.
 */
export class NexusError extends ServiceError {
  constructor(
    code: string,
    status: number,
    message: string,
    readonly purchaseUrl?: string,
  ) {
    super(code, status, message);
    this.name = 'NexusError';
  }
}

export async function nexusError(response: Response): Promise<NexusError> {
  const body = (await response.json().catch(() => ({}))) as {
    kod?: string;
    komunikat?: string;
    detail?: unknown;
    zakup_url?: string;
  };
  const code =
    body.kod ??
    (response.status === 401
      ? 'signed_out'
      : response.status === 402
        ? 'plan_limit'
        : response.status === 409
          ? 'assistant_busy'
          : 'http_error');
  const message =
    body.komunikat ?? (typeof body.detail === 'string' ? body.detail : response.statusText);
  return new NexusError(code, response.status, message, body.zakup_url);
}

/**
 * A conversation with the Nexus assistant (ADR-0043): the same conversations, history and tools
 * as the Nexus app. `fetchImpl` adds the account's Bearer token.
 */
export class NexusChat {
  conversationId: string | undefined;

  /**
   * `incognito`: a conversation Nexus keeps out of the history, the list and the knowledge base,
   * deleted when it is discarded or after two hours without activity (ADR-0043).
   */
  constructor(
    private readonly fetchImpl: typeof fetch,
    private readonly api: string,
    readonly incognito = false,
  ) {}

  /** Deletes an incognito conversation at once; a kept one stays in the Nexus history. */
  async discard(): Promise<void> {
    if (!this.incognito || !this.conversationId) return;
    const id = this.conversationId;
    this.conversationId = undefined;
    await this.fetchImpl(`${this.api}/api/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      keepalive: true,
    }).catch(() => undefined);
  }

  private async json<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
    const response = await this.fetchImpl(`${this.api}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) throw await nexusError(response);
    return (await response.json()) as T;
  }

  /** Sends `text` (with the page as context) and yields the answer as it is written. */
  async *ask(text: string, signal: AbortSignal, page?: PageContext): AsyncIterable<string> {
    if (!this.conversationId) {
      const created = await this.json<{ id: string }>(
        '/api/conversations',
        this.incognito ? { incognito: true } : {},
        signal,
      );
      this.conversationId = created.id;
    }
    const sent = await this.json<{ run_id: string }>(
      `/api/conversations/${encodeURIComponent(this.conversationId)}/messages`,
      {
        text,
        ...(page
          ? {
              kontekst_strony: {
                adres: page.url.slice(0, MAX_URL),
                tytul: page.title.slice(0, MAX_TITLE),
                tekst: page.text.slice(0, MAX_TEXT),
              },
            }
          : {}),
      },
      signal,
    );
    const response = await this.fetchImpl(
      `${this.api}/api/runs/${encodeURIComponent(sent.run_id)}/events`,
      { headers: { accept: 'text/event-stream' }, signal },
    );
    if (!response.ok) throw await nexusError(response);
    if (!response.body) throw new NexusError('network_error', 0, 'Empty response');
    for await (const message of readSse(response.body)) {
      const data = JSON.parse(message.data || '{}') as {
        text?: string;
        error?: string;
        parent_tool_use_id?: string;
      };
      if (message.event === 'text.delta' && data.text && !data.parent_tool_use_id) {
        yield data.text;
      } else if (message.event === 'run.failed') {
        throw new NexusError('run_failed', 0, data.error || 'The assistant could not answer');
      } else if (message.event === 'run.completed' || message.event === 'run.cancelled') {
        return;
      }
    }
  }
}
