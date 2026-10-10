import { Controller, Inject, Post, Req, Res } from '@nestjs/common';
import {
  buildConversation,
  type ModelGateway,
  proposedActions,
  ProviderError,
  type RateLimiter,
  visibleText,
} from '@nexus-mail/model-gateway';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { bearerToken, type TokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import { sendProblem } from './problem.js';

export const GATEWAY = Symbol('GATEWAY');
export const LIMITER = Symbol('LIMITER');
export const VERIFIER = Symbol('VERIFIER');
export const CONFIG = Symbol('CONFIG');
export const EVENTS = Symbol('EVENTS');

/** What the service logs about a request: sizes and outcomes, never the content. */
export interface AssistantEvent {
  event: 'assistant.request';
  task: string;
  provider: string | null;
  outcome: 'ok' | 'failed' | 'aborted';
  inputChars: number;
  outputChars: number;
  durationMs: number;
}

const MailSchema = z.object({
  from: z.string().max(320),
  to: z.array(z.string().max(320)).max(100),
  subject: z.string().max(998),
  date: z.string().max(64),
  text: z.string(),
});

const RequestSchema = z.object({
  messages: z.array(MailSchema).min(1).max(50),
  question: z.string().min(1).max(2000).optional(),
});

const TaskSchema = z.enum(['summarize', 'reply', 'event', 'ask']);

@Controller('v1/assistant')
export class AssistantController {
  constructor(
    @Inject(GATEWAY) private readonly gateway: ModelGateway,
    @Inject(LIMITER) private readonly limiter: RateLimiter,
    @Inject(VERIFIER) private readonly verify: TokenVerifier,
    @Inject(CONFIG) private readonly config: AppConfig,
    @Inject(EVENTS) private readonly log: (event: AssistantEvent) => void,
  ) {}

  /**
   * Runs one assistant task on mail the user explicitly sent, streaming the answer as server-sent events:
   * `start` (provider), `text` (deltas), `actions` (proposals needing confirmation) and `done`.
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
    if (!caller) {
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
    const inputChars = body.data.messages.reduce(
      (sum, mail) =>
        sum +
        mail.from.length +
        mail.to.join(', ').length +
        mail.subject.length +
        mail.date.length +
        mail.text.length,
      body.data.question?.length ?? 0,
    );
    if (inputChars > this.config.MAX_INPUT_CHARS) {
      sendProblem(
        response,
        instance,
        413,
        'input-too-large',
        'Content Too Large',
        `At most ${this.config.MAX_INPUT_CHARS} characters of mail per request.`,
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

    const started = Date.now();
    const conversation = buildConversation(task.data, body.data.messages, body.data.question);
    let provider: string | null = null;
    let answer = '';
    let reason = 'other';
    let outcome: AssistantEvent['outcome'] = 'ok';
    const send = (event: string, data: unknown) =>
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
      for await (const chunk of this.gateway.stream({
        messages: conversation,
        maxTokens: this.config.MAX_OUTPUT_TOKENS,
        signal: abort.signal,
      })) {
        if (chunk.provider) {
          provider = chunk.provider;
          response.status(200).set({
            'content-type': 'text/event-stream',
            'cache-control': 'no-store',
            'x-accel-buffering': 'no',
          });
          send('start', { provider });
        }
        if (chunk.type === 'text') {
          answer += chunk.text;
          send('text', { text: chunk.text });
        }
        if (chunk.type === 'done') reason = chunk.reason;
      }
      send('actions', proposedActions(answer, body.data.messages));
      send('done', { reason, text: visibleText(answer) });
      response.end();
    } catch (error) {
      outcome = abort.signal.aborted ? 'aborted' : 'failed';
      if (provider === null && !abort.signal.aborted) {
        const unavailable = error instanceof ProviderError;
        sendProblem(
          response,
          instance,
          unavailable ? 503 : 500,
          unavailable ? 'model-unavailable' : 'internal',
          unavailable ? 'Service Unavailable' : 'Internal Server Error',
          unavailable ? 'No model provider answered.' : undefined,
        );
      } else if (!abort.signal.aborted) {
        send('error', { type: 'interrupted' });
        response.end();
      }
    } finally {
      this.log({
        event: 'assistant.request',
        task: task.data,
        provider,
        outcome,
        inputChars,
        outputChars: answer.length,
        durationMs: Date.now() - started,
      });
    }
  }
}
