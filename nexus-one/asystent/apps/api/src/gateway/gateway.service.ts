import {
  type ChatMessage,
  type FinishReason,
  type Provider,
  ProviderError,
  streamWithFallback,
  type Usage,
} from '@nexus/assistant-adapters';
import { Inject, Injectable } from '@nestjs/common';
import { DomainError, type Principal } from '@nexus/service-kit';
import type { FastifyReply } from 'fastify';
import type { Logger } from 'pino';
import { ASSISTANT_CONFIG, type AssistantConfig } from '../config.js';
import { UsageService } from '../usage/usage.service.js';
import { CatalogService } from './catalog.service.js';
import { SlotsService } from './slots.service.js';
import { SseWriter } from './sse.js';

export const GATEWAY_LOGGER = Symbol('GATEWAY_LOGGER');

export interface AnswerOutcome {
  text: string;
  /** Model of the last attempt. */
  provider: Provider;
  model: string;
  usage: Usage;
  /** Finish reason of the model, `error` after a failure, `aborted` when the client left. */
  finishReason: FinishReason | 'error' | 'aborted';
}

export interface AnswerHooks {
  /** Extra fields of the `meta` event (the conversation the answer belongs to). */
  meta?: { conversationId?: string };
  /** Persists the answer; the returned id is reported in the `done` event. */
  onFinish?: (outcome: AnswerOutcome) => Promise<string | undefined>;
}

const PROVIDER_PROBLEMS: Record<ProviderError['kind'], { code: string; title: string }> = {
  unavailable: { code: 'provider_unavailable', title: 'The model provider is unavailable' },
  rate_limited: { code: 'provider_rate_limited', title: 'The model provider is rate limiting' },
  quota_exceeded: { code: 'provider_quota_exceeded', title: 'The provider quota is used up' },
  unauthorized: { code: 'provider_key_invalid', title: 'The provider rejected the key' },
  model_not_found: { code: 'model_not_found', title: 'The model does not exist' },
  bad_request: { code: 'provider_bad_request', title: 'The provider rejected the request' },
  timeout: { code: 'provider_timeout', title: 'The model did not answer in time' },
  protocol: { code: 'provider_protocol_error', title: 'The provider sent an invalid response' },
};

/**
 * Model gateway (PRD AI-06): admission by plan limits, a bounded queue for concurrency slots,
 * fallback between models and one SSE stream to the client. Errors before the stream starts are
 * ordinary Problem Details; errors during the stream become an `error` event.
 */
@Injectable()
export class GatewayService {
  constructor(
    @Inject(ASSISTANT_CONFIG) private readonly config: AssistantConfig,
    @Inject(GATEWAY_LOGGER) private readonly logger: Logger,
    private readonly catalog: CatalogService,
    private readonly slots: SlotsService,
    private readonly usage: UsageService,
  ) {}

  async answer(
    principal: Principal,
    reply: FastifyReply,
    request: { modelId?: string; messages: ChatMessage[]; temperature?: number },
    hooks: AnswerHooks = {},
  ): Promise<void> {
    const resolved = await this.catalog.resolve(principal.accountId, request.modelId);
    await this.usage.admit(principal, resolved.ownKey);
    const abort = new AbortController();
    const onClose = () => {
      if (!reply.raw.writableFinished) abort.abort();
    };
    reply.raw.on('close', onClose);
    const release = await this.slots.acquire(principal.accountId, abort.signal).catch((error) => {
      reply.raw.off('close', onClose);
      throw abort.signal.aborted
        ? new DomainError('client_closed', 499, 'Client closed request')
        : error;
    });
    const sse = new SseWriter(reply);
    const outcome: AnswerOutcome = {
      text: '',
      provider: resolved.candidates[0]!.adapter.provider,
      model: resolved.candidates[0]!.model,
      usage: { inputTokens: 0, outputTokens: 0 },
      finishReason: 'error',
    };
    try {
      for await (const event of streamWithFallback(
        resolved.candidates,
        {
          messages: request.messages,
          maxTokens: this.config.ASSISTANT_MAX_OUTPUT_TOKENS,
          ...(request.temperature === undefined ? {} : { temperature: request.temperature }),
        },
        {
          timeoutMs: this.config.ASSISTANT_TIMEOUT_MS,
          signal: abort.signal,
          onFailure: (candidate, error) =>
            this.logger.warn(
              {
                provider: candidate.adapter.provider,
                model: candidate.model,
                kind: error.kind,
                status: error.status,
              },
              'model attempt failed',
            ),
        },
      )) {
        if (event.type === 'meta') {
          outcome.provider = event.provider;
          outcome.model = event.model;
          sse.send('meta', {
            provider: event.provider,
            model: event.model,
            attempt: event.attempt,
            ...hooks.meta,
          });
        } else if (event.type === 'delta') {
          outcome.text += event.text;
          sse.send('delta', { text: event.text });
        } else {
          outcome.usage = event.usage;
          outcome.finishReason = event.finishReason;
        }
      }
    } catch (error) {
      if (abort.signal.aborted) {
        outcome.finishReason = 'aborted';
      } else {
        const failure =
          error instanceof ProviderError
            ? error
            : new ProviderError('ollama', 'protocol', 'Unexpected gateway failure');
        if (!(error instanceof ProviderError)) this.logger.error({ err: error }, 'gateway failure');
        const problem = PROVIDER_PROBLEMS[failure.kind];
        sse.send('error', {
          ...problem,
          retryable: failure.retryable,
          ...(failure.retryAfterSeconds === undefined
            ? {}
            : { retryAfterSeconds: failure.retryAfterSeconds }),
        });
      }
    } finally {
      reply.raw.off('close', onClose);
      await release();
    }
    const messageId = await hooks.onFinish?.(outcome);
    if (outcome.finishReason !== 'error' && outcome.finishReason !== 'aborted') {
      sse.send('done', {
        finishReason: outcome.finishReason,
        usage: outcome.usage,
        ...(messageId ? { messageId } : {}),
      });
    }
    await this.usage.record(principal.accountId, outcome.usage, resolved.ownKey);
    sse.close();
  }
}
