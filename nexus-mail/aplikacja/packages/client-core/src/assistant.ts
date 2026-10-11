import { AssistantError, SignedOutError } from './errors.js';
import { displayName, type MessageView } from './message-view.js';

/** A message handed to the assistant: only what the person opened and asked about. */
export interface AssistantMail {
  from: string;
  to: string[];
  subject: string;
  date: string;
  text: string;
}

export type AssistantTask = 'summarize' | 'reply' | 'event' | 'ask';

export type ProposedAction =
  | {
      type: 'draft_reply';
      to: string[];
      subject: string;
      body: string;
      requiresConfirmation: true;
      unknownRecipients?: string[];
    }
  | {
      type: 'create_event';
      title: string;
      start: string;
      durationMinutes: number;
      requiresConfirmation: true;
    };

export type AssistantEvent =
  | { type: 'start' }
  | { type: 'text'; text: string }
  | { type: 'actions'; actions: ProposedAction[] }
  | { type: 'done'; reason: string; text: string };

export interface AssistantEndpoint {
  /** Base URL of the assistant service, for example `https://mail.danaco-nexus.pl/v1/assistant`. */
  url: string;
  /** Nexus Home access token; null when the person has to sign in again. */
  token: () => Promise<string | null>;
  /** A `fetch` that streams the response body (`expo/fetch` on mobile, the HTTP plugin on desktop). */
  fetch: typeof fetch;
}

export function assistantMail(view: MessageView): AssistantMail {
  return {
    from: displayName(view.from),
    to: view.to.map((address) => address.email),
    subject: view.subject ?? '',
    date: view.sentAt ?? view.receivedAt,
    text: view.text,
  };
}

/**
 * Classifies a refusal of the assistant service by the problem type of its RFC 9457 document (`plan-required`,
 * `credits-exhausted`, `assistant-busy`, `assistant-rate-limited`, `assistant-sign-in-required`,
 * `assistant-unavailable`) and falls back to the status when the body carries none.
 */
async function failure(response: Response): Promise<AssistantError> {
  const { status } = response;
  const problem = (await response.json().catch(() => ({}))) as { type?: unknown };
  const type = typeof problem.type === 'string' ? problem.type : '';
  if (type.endsWith('assistant-sign-in-required')) return new AssistantError('signed-out');
  if (type.endsWith('credits-exhausted')) return new AssistantError('credits-exhausted');
  if (type.endsWith('plan-required')) return new AssistantError('plan-required');
  if (type.endsWith('assistant-busy')) return new AssistantError('busy');
  if (type.endsWith('assistant-rate-limited')) return new AssistantError('rate-limited');
  if (type.endsWith('assistant-unavailable')) return new AssistantError('unavailable');
  if (status === 401 || status === 403) return new AssistantError('signed-out');
  if (status === 402) return new AssistantError('plan-required');
  if (status === 409) return new AssistantError('busy');
  if (status === 429) return new AssistantError('rate-limited');
  if (status === 404 || status === 503) return new AssistantError('unavailable');
  return new AssistantError('failed');
}

function toEvent(name: string, data: string): AssistantEvent | null {
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(data) as Record<string, unknown>;
  } catch {
    return null;
  }
  switch (name) {
    case 'start':
      return { type: 'start' };
    case 'text':
      return { type: 'text', text: String(value['text']) };
    case 'actions':
      return { type: 'actions', actions: (Array.isArray(value) ? value : []) as ProposedAction[] };
    case 'done':
      return { type: 'done', reason: String(value['reason']), text: String(value['text']) };
    default:
      return null;
  }
}

/**
 * Runs an assistant task (`POST {url}/{task}`, ADR-0024) with the person's Home token and reports the
 * streamed events. Only called on an explicit request; the mail sent is exactly what the person opened.
 * Failures are thrown as `AssistantError`.
 */
export async function runAssistant(
  endpoint: AssistantEndpoint,
  task: AssistantTask,
  messages: AssistantMail[],
  question: string | undefined,
  onEvent: (event: AssistantEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const token = await endpoint.token();
  if (!token) throw new SignedOutError();
  let response: Response;
  try {
    response = await endpoint.fetch(`${endpoint.url.replace(/\/+$/, '')}/${task}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, ...(question ? { question } : {}) }),
      ...(signal ? { signal } : {}),
    });
  } catch {
    throw new AssistantError('unavailable');
  }
  if (!response.ok || !response.body) throw await failure(response);
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let end = buffer.indexOf('\n\n');
      while (end !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const name = /^event: (.*)$/m.exec(block)?.[1] ?? 'message';
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (name === 'error') throw new AssistantError('interrupted');
        const event = data === undefined ? null : toEvent(name, data);
        if (event) onEvent(event);
        end = buffer.indexOf('\n\n');
      }
      if (done) return;
    }
  } catch (error) {
    if (error instanceof AssistantError) throw error;
    if (signal?.aborted) return;
    throw new AssistantError('interrupted');
  }
}
