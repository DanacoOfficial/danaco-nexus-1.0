/** A message handed to the assistant: only what the user opened or searched for, and asked about. */
export interface AssistantMail {
  from: string;
  to: string[];
  subject: string;
  date: string;
  text: string;
  /** Text of attachments the browser could read (plain text, CSV, calendar invitations). */
  attachments?: { name: string; contentType: string; text: string }[];
}

export type AssistantTask =
  | 'summarize'
  | 'reply'
  | 'event'
  | 'ask'
  | 'ask_mailbox'
  | 'tone'
  | 'translate'
  | 'quick_replies'
  | 'classify'
  | 'create_task'
  | 'set_reminder'
  | 'digest'
  | 'agenda'
  | 'find_slot'
  | 'reschedule'
  | 'compose_help'
  | 'improve'
  | 'shorten';

export type AssistantTone = 'formal' | 'friendly' | 'concise' | 'confident';

export interface AssistantCalendarItem {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
}

/** What one assistant request carries; each task needs only some of it (`openapi.json` of the service). */
export interface AssistantRequest {
  task: AssistantTask;
  messages?: AssistantMail[];
  question?: string;
  text?: string;
  tone?: AssistantTone;
  language?: string;
  calendar?: AssistantCalendarItem[];
  tasks?: { id: string; title: string; due?: string; done: boolean }[];
  categories?: { id: string; name: string }[];
  eventId?: string;
  durationMinutes?: number;
  now?: string;
  timeZone?: string;
}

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
    }
  | { type: 'quick_reply'; text: string; requiresConfirmation: true }
  | { type: 'classify'; category: string; priority?: 'high' | 'normal' | 'low'; requiresConfirmation: true }
  | { type: 'create_task'; title: string; due?: string; notes?: string; requiresConfirmation: true }
  | { type: 'set_reminder'; title: string; at: string; requiresConfirmation: true }
  | {
      type: 'reschedule_event';
      eventId: string;
      start: string;
      durationMinutes: number;
      requiresConfirmation: true;
    };

export type AssistantFailure =
  | 'interrupted'
  | 'unavailable'
  | 'rate-limited'
  | 'signed-out'
  | 'sign-in-required'
  | 'plan-required'
  | 'credits-exhausted'
  | 'busy'
  | 'too-large'
  | 'failed';

export type AssistantEvent =
  | { type: 'start' }
  | { type: 'text'; text: string }
  | { type: 'actions'; actions: ProposedAction[] }
  | { type: 'done'; reason: string; text: string }
  | { type: 'error'; reason: AssistantFailure; retryAfter?: number };

async function failure(response: Response): Promise<AssistantEvent> {
  const problem = (await response.json().catch(() => ({}))) as { type?: unknown };
  const type = typeof problem.type === 'string' ? problem.type : '';
  const retryAfter = response.headers.get('retry-after');
  if (response.status === 401) return { type: 'error', reason: 'signed-out' };
  if (response.status === 403) {
    return {
      type: 'error',
      reason: type.endsWith('assistant-sign-in-required') ? 'sign-in-required' : 'failed',
    };
  }
  if (response.status === 402) {
    return {
      type: 'error',
      reason: type.endsWith('credits-exhausted') ? 'credits-exhausted' : 'plan-required',
    };
  }
  if (response.status === 409) return { type: 'error', reason: 'busy' };
  if (response.status === 413) return { type: 'error', reason: 'too-large' };
  if (response.status === 429) {
    return {
      type: 'error',
      reason: 'rate-limited',
      ...(retryAfter ? { retryAfter: Number(retryAfter) } : {}),
    };
  }
  if (response.status === 404 || response.status === 503) return { type: 'error', reason: 'unavailable' };
  return { type: 'error', reason: 'failed' };
}

function toEvent(name: string, data: string): AssistantEvent | null {
  const value = JSON.parse(data) as Record<string, unknown>;
  switch (name) {
    case 'start':
      return { type: 'start' };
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
 * Only called on an explicit user request; what is sent is exactly what the user selected or searched for.
 */
export async function runAssistant(
  request: AssistantRequest,
  onEvent: (event: AssistantEvent) => void,
  options: { fetch?: typeof fetch; signal?: AbortSignal } = {},
): Promise<void> {
  const { task, ...body } = request;
  const response = await (options.fetch ?? fetch)(`/api/assistant/${task}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'nexus' },
    body: JSON.stringify(body),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok || !response.body) {
    onEvent(await failure(response));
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

export type RunAssistant = typeof runAssistant;

/** The text the assistant wrote for a request, or the reason it did not; for one-shot uses such as the composer. */
export async function askForText(
  request: AssistantRequest,
  run: RunAssistant = runAssistant,
  signal?: AbortSignal,
): Promise<{ text: string; failure: null } | { text: null; failure: AssistantFailure }> {
  const result: { text: string; failure: AssistantFailure | null } = { text: '', failure: null };
  await run(
    request,
    (event) => {
      if (event.type === 'text') result.text += event.text;
      if (event.type === 'done') result.text = event.text;
      if (event.type === 'error') result.failure = event.reason;
    },
    signal ? { signal } : {},
  );
  return result.failure === null
    ? { text: result.text, failure: null }
    : { text: null, failure: result.failure };
}
