// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/nexus-chat.ts
// Responsibility:   Implements nexus-chat.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

/** A conversation of the account's history (`GET /api/conversations`). */
export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
  /** "nexus-one" for conversations started in the browser, "" for the Nexus app. */
  zrodlo: string;
}

/** A turn of a past conversation, as the panel shows it. */
export interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface RawTurn {
  type?: string;
  text?: string;
  items?: { kind?: string; text?: string }[];
}

async function getJson<T>(fetchImpl: typeof fetch, url: string): Promise<T> {
  const response = await fetchImpl(url);
  if (!response.ok) throw await nexusError(response);
  return (await response.json()) as T;
}

/** The account's conversations, newest first; incognito ones never appear (Nexus contract). */
export async function listConversations(
  fetchImpl: typeof fetch,
  api: string,
): Promise<ConversationSummary[]> {
  const listed = await getJson<ConversationSummary[] | { items?: ConversationSummary[] }>(
    fetchImpl,
    `${api}/api/conversations`,
  );
  const items = Array.isArray(listed) ? listed : (listed.items ?? []);
  return [...items].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** The user's messages and the assistant's text of a past conversation (tools are left out). */
export async function loadConversation(
  fetchImpl: typeof fetch,
  api: string,
  id: string,
): Promise<HistoryTurn[]> {
  const detail = await getJson<{ turns?: RawTurn[] }>(
    fetchImpl,
    `${api}/api/conversations/${encodeURIComponent(id)}`,
  );
  return (detail.turns ?? []).flatMap((turn): HistoryTurn[] => {
    const text =
      turn.text ??
      (turn.items ?? [])
        .filter((item) => item.kind === 'text' && item.text)
        .map((item) => item.text)
        .join('\n\n');
    if (!text) return [];
    return [{ role: turn.type === 'user' ? 'user' : 'assistant', text }];
  });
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

  private async ensureConversation(signal: AbortSignal): Promise<string> {
    if (!this.conversationId) {
      const created = await this.json<{ id: string }>(
        '/api/conversations',
        this.incognito ? { incognito: true } : {},
        signal,
      );
      this.conversationId = created.id;
    }
    return this.conversationId;
  }

  /**
   * Sends `text` with Cloud files and yields the answer. `attach` hands the files to Nexus
   * (`NexusCloud.toConversation`); an incognito conversation exists first, so the files stay in it.
   */
  async *askWithFiles(
    text: string,
    paths: string[],
    attach: (
      paths: string[],
      text: string,
      conversationId?: string,
    ) => Promise<{ conversation_id: string; run_id: string | null }>,
    signal: AbortSignal,
  ): AsyncIterable<string> {
    if (this.incognito) await this.ensureConversation(signal);
    const sent = await attach(paths, text, this.conversationId);
    this.conversationId = sent.conversation_id;
    if (sent.run_id) yield* this.answer(sent.run_id, signal);
  }

  /** Sends `text` (with the page as context) and yields the answer as it is written. */
  async *ask(text: string, signal: AbortSignal, page?: PageContext): AsyncIterable<string> {
    const id = await this.ensureConversation(signal);
    const sent = await this.json<{ run_id: string }>(
      `/api/conversations/${encodeURIComponent(id)}/messages`,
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
    yield* this.answer(sent.run_id, signal);
  }

  /** The assistant's text of run `runId` as it is written (Nexus SSE). */
  private async *answer(runId: string, signal: AbortSignal): AsyncIterable<string> {
    const response = await this.fetchImpl(
      `${this.api}/api/runs/${encodeURIComponent(runId)}/events`,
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
