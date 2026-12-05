// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/problem-filter.ts
// Responsibility:   Implements problem-filter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { trace } from '@opentelemetry/api';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Logger } from 'pino';
import { DomainError, PROBLEM_TYPE_BASE, type ProblemDetails } from './errors.js';

function currentTraceId(): string | undefined {
  const span = trace.getActiveSpan();
  const traceId = span?.spanContext().traceId;
  return traceId && !/^0+$/.test(traceId) ? traceId : undefined;
}

const httpCodes: Record<number, string> = {
  400: 'bad_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  405: 'method_not_allowed',
  406: 'not_acceptable',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
  429: 'rate_limited',
};

/** Serialises every error as application/problem+json (RFC 9457). Unknown errors never leak details. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const traceId = currentTraceId();
    const instance = request.url.split('?')[0];
    let problem: ProblemDetails;

    if (exception instanceof DomainError) {
      problem = exception.toProblem(instance, traceId);
      // Rate limits, queue timeouts and busy upstreams tell clients when to retry.
      const retryAfter = (exception as { retryAfterSeconds?: unknown }).retryAfterSeconds;
      if (typeof retryAfter === 'number') void reply.header('Retry-After', String(retryAfter));
      if (exception.status >= 500)
        this.logger.error({ err: exception, traceId }, exception.message);
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code = httpCodes[status] ?? (status >= 500 ? 'internal_error' : 'http_error');
      problem = {
        type: `${PROBLEM_TYPE_BASE}${code}`,
        title: exception.message,
        status,
        code,
        instance,
        ...(traceId ? { traceId } : {}),
      };
    } else {
      this.logger.error({ err: exception, traceId, url: instance }, 'unhandled error');
      problem = {
        type: `${PROBLEM_TYPE_BASE}internal_error`,
        title: 'Internal server error',
        status: 500,
        code: 'internal_error',
        instance,
        ...(traceId ? { traceId } : {}),
      };
    }
    void reply
      .status(problem.status)
      .header('Content-Type', 'application/problem+json')
      .send(problem);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
