// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/assistant.controller.ts
// Responsibility:   Implements assistant.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ASSISTANT_SCOPE, bearerToken, type TokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import { type NexusAssistant, NexusAssistantError } from './nexus-assistant.js';
import { sendProblem } from './problem.js';
import {
  buildTaskConversation,
  type MailMaterial,
  missingInput,
  proposedActions,
  TASKS,
  type TaskInput,
  TONES,
  visibleText,
} from './prompts.js';
import type { RateLimiter } from './rate-limit.js';

export const ASSISTANT = Symbol('ASSISTANT');
export const LIMITER = Symbol('LIMITER');
export const VERIFIER = Symbol('VERIFIER');
export const CONFIG = Symbol('CONFIG');
export const EVENTS = Symbol('EVENTS');

/** What the service logs about a request: sizes and outcomes, never the content. */
export interface AssistantEvent {
  event: 'assistant.request';
  task: string;
  started: boolean;
  outcome: 'ok' | 'failed' | 'aborted';
  inputChars: number;
  outputChars: number;
  durationMs: number;
}

const AttachmentSchema = z.object({
  name: z.string().max(255),
  contentType: z.string().max(255),
  text: z.string(),
});

const MailSchema = z.object({
  from: z.string().max(320),
  to: z.array(z.string().max(320)).max(100),
  subject: z.string().max(998),
  date: z.string().max(64),
  text: z.string(),
  attachments: z.array(AttachmentSchema).max(10).optional(),
});

const MomentSchema = z.iso.datetime({ offset: true, local: true });

const RequestSchema = z.object({
  messages: z.array(MailSchema).max(50).optional(),
  question: z.string().min(1).max(2000).optional(),
  text: z.string().min(1).max(60_000).optional(),
  tone: z.enum(TONES).optional(),
  language: z
    .string()
    .regex(/^\p{L}[\p{L} -]{1,39}$/u)
    .optional(),
  calendar: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        title: z.string().max(500),
        start: z.string().max(64),
        end: z.string().max(64),
        location: z.string().max(500).optional(),
      }),
    )
    .max(300)
    .optional(),
  tasks: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        title: z.string().max(500),
        due: z.string().max(64).optional(),
        done: z.boolean(),
      }),
    )
    .max(300)
    .optional(),
  categories: z
    .array(z.object({ id: z.string().min(1).max(200), name: z.string().max(200) }))
    .max(50)
    .optional(),
  eventId: z.string().min(1).max(200).optional(),
  durationMinutes: z.number().int().min(5).max(480).optional(),
  now: MomentSchema.optional(),
  timeZone: z
    .string()
    .max(64)
    .regex(/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/)
    .optional(),
});

const TaskSchema = z.enum(TASKS);

function size(mail: MailMaterial): number {
  return (
    mail.from.length +
    mail.to.join(', ').length +
    mail.subject.length +
    mail.date.length +
    mail.text.length +
    (mail.attachments ?? []).reduce(
      (sum, attachment) =>
        sum + attachment.name.length + attachment.contentType.length + attachment.text.length,
      0,
    )
  );
}

function inputSize(input: TaskInput): number {
  const sum = (items: readonly object[] | undefined) =>
    (items ?? []).reduce<number>(
      (total, item) =>
        total +
        Object.values(item as Record<string, unknown>).reduce<number>(
          (chars, value) => chars + (typeof value === 'string' ? value.length : 0),
          0,
        ),
      0,
    );
  return (
    (input.messages ?? []).reduce((total, mail) => total + size(mail), 0) +
    (input.text?.length ?? 0) +
    (input.question?.length ?? 0) +
    sum(input.calendar) +
    sum(input.tasks) +
    sum(input.categories)
  );
}

function signInRequired(response: Response, instance: string): void {
  sendProblem(
    response,
    instance,
    403,
    'assistant-sign-in-required',
    'Forbidden',
    'Sign in again to let Nexus Mail use the Nexus assistant.',
  );
}

@Controller('v1/assistant')
export class AssistantController {
  constructor(
    @Inject(ASSISTANT) private readonly assistant: NexusAssistant,
    @Inject(LIMITER) private readonly limiter: RateLimiter,
    @Inject(VERIFIER) private readonly verify: TokenVerifier,
    @Inject(CONFIG) private readonly config: AppConfig,
    @Inject(EVENTS) private readonly log: (event: AssistantEvent) => void,
  ) {}

  /**
   * Runs one assistant task on material the user explicitly sent, streaming the answer as server-sent events:
   * `start`, `text` (deltas), `actions` (proposals needing confirmation) and `done`.
   */
  @Post(':task')
  async run(@Req() request: Request, @Res() response: Response): Promise<void> {
    const instance = request.originalUrl;
    // Listening before the first await: a client gone during token checks must still cancel the model call.
    const abort = new AbortController();
    response.on('close', () => {
      abort.abort();
    });
    const token = bearerToken(request.headers.authorization);
    const caller = token ? await this.verify(token) : null;
    if (!token || !caller) {
      sendProblem(response, instance, 401, 'unauthorized', 'Unauthorized', undefined, {
        'www-authenticate': 'Bearer',
      });
      return;
    }
    if (!caller.scopes.includes(ASSISTANT_SCOPE)) {
      signInRequired(response, instance);
      return;
    }
    const task = TaskSchema.safeParse(request.params['task']);
    const body = RequestSchema.safeParse(request.body);
    if (!task.success || !body.success) {
      sendProblem(
        response,
        instance,
        400,
        'invalid-request',
        'Bad Request',
        'The task or the request body is invalid.',
      );
      return;
    }
    const input: TaskInput = { task: task.data, ...body.data };
    const missing = missingInput(input);
    if (missing) {
      sendProblem(
        response,
        instance,
        400,
        'invalid-request',
        'Bad Request',
        `The request lacks: ${missing}.`,
      );
      return;
    }
    const inputChars = inputSize(input);
    if (inputChars > this.config.MAX_INPUT_CHARS) {
      sendProblem(
        response,
        instance,
        413,
        'input-too-large',
        'Content Too Large',
        `At most ${String(this.config.MAX_INPUT_CHARS)} characters per request.`,
      );
      return;
    }
    const allowed = this.limiter.take(caller.subject);
    if (!allowed.allowed) {
      sendProblem(response, instance, 429, 'rate-limited', 'Too Many Requests', undefined, {
        'retry-after': String(allowed.retryAfterSeconds),
      });
      return;
    }

    const startedAt = Date.now();
    const conversation = buildTaskConversation(input);
    let started = false;
    let answer = '';
    let reason = 'other';
    let outcome: AssistantEvent['outcome'] = 'ok';
    const send = (event: string, data: unknown) =>
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
      for await (const chunk of this.assistant.stream({
        messages: conversation,
        signal: abort.signal,
        bearerToken: token,
      })) {
        if (!started) {
          started = true;
          response.status(200).set({
            'content-type': 'text/event-stream',
            'cache-control': 'no-store',
            'x-accel-buffering': 'no',
          });
          send('start', {});
        }
        if (chunk.type === 'text') {
          answer += chunk.text;
          send('text', { text: chunk.text });
        }
        if (chunk.type === 'done') reason = chunk.reason;
      }
      send(
        'actions',
        proposedActions(answer, input.messages ?? [], {
          calendarIds: new Set((input.calendar ?? []).map((item) => item.id)),
          categoryIds: new Set((input.categories ?? []).map((item) => item.id)),
        }),
      );
      send('done', { reason, text: visibleText(answer) });
      response.end();
    } catch (error) {
      outcome = abort.signal.aborted ? 'aborted' : 'failed';
      if (!started && !abort.signal.aborted) {
        this.refuse(response, instance, error);
      } else if (!abort.signal.aborted) {
        send('error', { type: 'interrupted' });
        response.end();
      }
    } finally {
      this.log({
        event: 'assistant.request',
        task: task.data,
        started,
        outcome,
        inputChars,
        outputChars: answer.length,
        durationMs: Date.now() - startedAt,
      });
    }
  }

  /** The problem document for a failure before anything was streamed. */
  private refuse(response: Response, instance: string, error: unknown): void {
    if (error instanceof NexusAssistantError && (error.status === 401 || error.status === 403)) {
      signInRequired(response, instance);
    } else if (error instanceof NexusAssistantError && error.status === 402) {
      if (error.refusal === 'brak_kredytow') {
        sendProblem(
          response,
          instance,
          402,
          'credits-exhausted',
          'Payment Required',
          'The Nexus credits of this account have run out.',
        );
      } else {
        sendProblem(
          response,
          instance,
          402,
          'plan-required',
          'Payment Required',
          'The Nexus plan of this account does not include the assistant.',
        );
      }
    } else if (error instanceof NexusAssistantError && error.status === 409) {
      sendProblem(
        response,
        instance,
        409,
        'assistant-busy',
        'Conflict',
        'The Nexus plan allows no more assistant tasks at once.',
      );
    } else if (error instanceof NexusAssistantError && error.status === 429) {
      sendProblem(
        response,
        instance,
        429,
        'assistant-rate-limited',
        'Too Many Requests',
        'Nexus has too many open assistant requests.',
        { 'retry-after': String(error.retryAfterSeconds ?? 5) },
      );
    } else if (error instanceof NexusAssistantError) {
      sendProblem(
        response,
        instance,
        503,
        'assistant-unavailable',
        'Service Unavailable',
        'The Nexus assistant did not answer.',
      );
    } else {
      sendProblem(response, instance, 500, 'internal', 'Internal Server Error');
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
