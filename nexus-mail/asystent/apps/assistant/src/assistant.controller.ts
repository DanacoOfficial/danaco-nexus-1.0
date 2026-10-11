import { Controller, Inject, Post, Req, Res } from '@nestjs/common';
import {
  buildTaskConversation,
  type MailMaterial,
  missingInput,
  type ModelGateway,
  proposedActions,
  ProviderError,
  type RateLimiter,
  TASKS,
  type TaskInput,
  TONES,
  visibleText,
} from '@nexus-mail/model-gateway';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ASSISTANT_SCOPE, bearerToken, type TokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import type { LocalOnlyPolicy } from './policy.js';
import { sendProblem } from './problem.js';

export const GATEWAY = Symbol('GATEWAY');
export const LIMITER = Symbol('LIMITER');
export const VERIFIER = Symbol('VERIFIER');
export const CONFIG = Symbol('CONFIG');
export const EVENTS = Symbol('EVENTS');
export const POLICY = Symbol('POLICY');

/** What the service logs about a request: sizes and outcomes, never the content. */
export interface AssistantEvent {
  event: 'assistant.request';
  task: string;
  provider: string | null;
  localOnly: boolean;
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

@Controller('v1/assistant')
export class AssistantController {
  constructor(
    @Inject(GATEWAY) private readonly gateway: ModelGateway,
    @Inject(LIMITER) private readonly limiter: RateLimiter,
    @Inject(VERIFIER) private readonly verify: TokenVerifier,
    @Inject(CONFIG) private readonly config: AppConfig,
    @Inject(EVENTS) private readonly log: (event: AssistantEvent) => void,
    @Inject(POLICY) private readonly policy: LocalOnlyPolicy,
  ) {}

  /**
   * Runs one assistant task on material the user explicitly sent, streaming the answer as server-sent events:
   * `start` (provider, localOnly), `text` (deltas), `actions` (proposals needing confirmation) and `done`.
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

    const localOnly = this.config.ASSISTANT_LOCAL_ONLY || (await this.policy(token, caller.subject));
    let gateway: ModelGateway;
    try {
      gateway = localOnly ? this.gateway.restrictedTo(['ollama']) : this.gateway;
    } catch {
      sendProblem(
        response,
        instance,
        503,
        'local-model-unavailable',
        'Service Unavailable',
        'The local model required by the privacy rule is not available.',
      );
      return;
    }

    const started = Date.now();
    const conversation = buildTaskConversation(input);
    let provider: string | null = null;
    let answer = '';
    let reason = 'other';
    let outcome: AssistantEvent['outcome'] = 'ok';
    const send = (event: string, data: unknown) =>
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
      for await (const chunk of gateway.stream({
        messages: conversation,
        maxTokens: this.config.MAX_OUTPUT_TOKENS,
        signal: abort.signal,
        ...(caller.scopes.includes(ASSISTANT_SCOPE) ? { bearerToken: token } : {}),
      })) {
        if (chunk.provider) {
          provider = chunk.provider;
          response.status(200).set({
            'content-type': 'text/event-stream',
            'cache-control': 'no-store',
            'x-accel-buffering': 'no',
          });
          send('start', { provider, localOnly });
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
      if (provider === null && !abort.signal.aborted) {
        this.refuse(response, instance, error);
      } else if (!abort.signal.aborted) {
        send('error', { type: 'interrupted' });
        response.end();
      }
    } finally {
      this.log({
        event: 'assistant.request',
        task: task.data,
        provider,
        localOnly,
        outcome,
        inputChars,
        outputChars: answer.length,
        durationMs: Date.now() - started,
      });
    }
  }

  /** The problem document for a failure before anything was streamed. */
  private refuse(response: Response, instance: string, error: unknown): void {
    if (error instanceof ProviderError && (error.status === 401 || error.status === 403)) {
      sendProblem(
        response,
        instance,
        403,
        'assistant-sign-in-required',
        'Forbidden',
        'Sign in again to let Nexus Mail use the Nexus assistant.',
      );
    } else if (error instanceof ProviderError && error.status === 402) {
      sendProblem(
        response,
        instance,
        402,
        'plan-required',
        'Payment Required',
        'The Nexus plan of this account does not include the assistant.',
      );
    } else if (error instanceof ProviderError) {
      sendProblem(
        response,
        instance,
        503,
        'model-unavailable',
        'Service Unavailable',
        'No model provider answered.',
      );
    } else {
      sendProblem(response, instance, 500, 'internal', 'Internal Server Error');
    }
  }
}
