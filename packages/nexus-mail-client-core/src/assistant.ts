// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant.ts
// Responsibility:   Implements assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { AssistantError, EncryptedMessageError, SignedOutError } from './errors.js';
import { displayName, type MessageView } from './message-view.js';

/** A message handed to the assistant: only what the person opened and asked about. */
export interface AssistantMail {
  from: string;
  to: string[];
  subject: string;
  date: string;
  text: string;
  /** Text of attachments the client could read (plain text, CSV, calendar invitations). */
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

/**
 * What the assistant may be given of a message. An encrypted message is refused with `EncryptedMessageError`, also
 * once it was decrypted on this device (`view.encryption` stays as received); the callers show the reason.
 */
export function assistantMail(view: MessageView): AssistantMail {
  if (view.encryption !== 'none') throw new EncryptedMessageError();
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
  if (status === 413) return new AssistantError('too-large');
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
export function runAssistant(
  endpoint: AssistantEndpoint,
  task: AssistantTask,
  messages: AssistantMail[],
  question: string | undefined,
  onEvent: (event: AssistantEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return runAssistantRequest(
    endpoint,
    { task, messages, ...(question ? { question } : {}) },
    onEvent,
    signal,
  );
}

/** The same for a request that carries more than messages and a question (tone, calendar, categories …). */
export async function runAssistantRequest(
  endpoint: AssistantEndpoint,
  request: AssistantRequest,
  onEvent: (event: AssistantEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const { task, ...payload } = request;
  // Second line of defence: armor that reached the text of a message by a path other than `assistantMail`.
  if (request.messages?.some((entry) => /-----BEGIN PGP MESSAGE-----/.test(entry.text))) throw new EncryptedMessageError();
  const token = await endpoint.token();
  if (!token) throw new SignedOutError();
  let response: Response;
  try {
    response = await endpoint.fetch(`${endpoint.url.replace(/\/+$/, '')}/${task}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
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

/** The text the assistant wrote for a request, for one-shot uses such as help in the editor; failures are thrown. */
export async function askForText(
  endpoint: AssistantEndpoint,
  request: AssistantRequest,
  signal?: AbortSignal,
): Promise<string> {
  let text = '';
  await runAssistantRequest(
    endpoint,
    request,
    (event) => {
      if (event.type === 'text') text += event.text;
      if (event.type === 'done' && event.text) text = event.text;
    },
    signal,
  );
  return text;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
