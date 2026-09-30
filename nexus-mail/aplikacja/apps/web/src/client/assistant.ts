/** A message handed to the assistant: only what the user opened and asked about. */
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
  | { type: 'start'; provider: string }
  | { type: 'text'; text: string }
  | { type: 'actions'; actions: ProposedAction[] }
  | { type: 'done'; reason: string; text: string }
  | {
      type: 'error';
      reason: 'interrupted' | 'unavailable' | 'rate-limited' | 'signed-out' | 'failed';
      retryAfter?: number;
    };

function failure(status: number, retryAfter: string | null): AssistantEvent {
  if (status === 401) return { type: 'error', reason: 'signed-out' };
  if (status === 429)
    return {
      type: 'error',
      reason: 'rate-limited',
      ...(retryAfter ? { retryAfter: Number(retryAfter) } : {}),
    };
  if (status === 404 || status === 503) return { type: 'error', reason: 'unavailable' };
  return { type: 'error', reason: 'failed' };
}

function toEvent(name: string, data: string): AssistantEvent | null {
  const value = JSON.parse(data) as Record<string, unknown>;
  switch (name) {
    case 'start':
      return { type: 'start', provider: String(value['provider']) };
    case 'text':
      return { type: 'text', text: String(value['text']) };
    case 'actions':
      return { type: 'actions', actions: value as unknown as ProposedAction[] };
    case 'done':
      return { type: 'done', reason: String(value['reason']), text: String(value['text']) };
    case 'error':
      return { type: 'error', reason: 'interrupted' };
    default:
      return null;
  }
}

/**
 * Runs an assistant task through the BFF (`/api/assistant/{task}`) and reports the streamed events.
 * Only called on an explicit user request; the mail sent is exactly what the user selected.
 */
export async function runAssistant(
  task: AssistantTask,
  messages: AssistantMail[],
  question: string | undefined,
  onEvent: (event: AssistantEvent) => void,
  options: { fetch?: typeof fetch; signal?: AbortSignal } = {},
): Promise<void> {
  const response = await (options.fetch ?? fetch)(`/api/assistant/${task}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'nexus' },
    body: JSON.stringify({ messages, ...(question ? { question } : {}) }),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok || !response.body) {
    onEvent(failure(response.status, response.headers.get('retry-after')));
    return;
  }
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    let end = buffer.indexOf('\n\n');
    while (end !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const name = /^event: (.*)$/m.exec(block)?.[1] ?? 'message';
      const data = /^data: (.*)$/m.exec(block)?.[1];
      const event = data === undefined ? null : toEvent(name, data);
      if (event) onEvent(event);
      end = buffer.indexOf('\n\n');
    }
    if (done) return;
  }
}
