// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/problem.ts
// Responsibility:   Implements problem.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ConnectorError, type ConnectorErrorCode } from '@nexus-mail/mail-connectors';
import { StalwartError } from '@nexus-mail/stalwart-client';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { HomeUnavailableError } from './home.js';

const PROBLEM_BASE = 'https://docs.danaco-nexus.pl/nexus-mail/problems/';

/** RFC 9457 problem type raised by domain logic; `type` is a stable slug documented for clients. */
export class DomainProblem extends Error {
  constructor(
    readonly status: number,
    readonly type: string,
    readonly title: string,
    readonly detail?: string,
    readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
    this.name = 'DomainProblem';
  }
}

export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const STATUS_TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Content Too Large',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

function titleFor(status: number): string {
  return STATUS_TITLES[status] ?? 'Internal Server Error';
}

/** Class of a thrown value for logs; the message is never logged because it may contain personal data. */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

const CONNECTOR_STATUS: Record<ConnectorErrorCode, number> = {
  auth: 409,
  unreachable: 502,
  unsupported: 422,
  'not-found': 404,
  'rate-limited': 429,
  protocol: 502,
  'forbidden-host': 422,
  'not-configured': 503,
};

function connectorProblem(error: ConnectorError, instance: string): ProblemDocument {
  const status = CONNECTOR_STATUS[error.code];
  return {
    type: `${PROBLEM_BASE}external-account/${error.code}`,
    title: titleFor(status),
    status,
    instance,
    detail: error.message,
  };
}

export function toProblem(error: unknown, instance: string): ProblemDocument {
  if (error instanceof DomainProblem) {
    const document: ProblemDocument = {
      ...error.extensions,
      type: PROBLEM_BASE + error.type,
      title: error.title,
      status: error.status,
      instance,
    };
    if (error.detail !== undefined) document.detail = error.detail;
    return document;
  }
  if (error instanceof ZodError) {
    return {
      type: `${PROBLEM_BASE}validation`,
      title: 'Request validation failed',
      status: 400,
      instance,
      errors: error.issues.map((issue) => ({ pointer: `/${issue.path.join('/')}`, detail: issue.message })),
    };
  }
  if (error instanceof StalwartError) {
    // Only object-level outcomes are the caller's concern; rejected control-plane credentials,
    // transport and protocol failures all mean the upstream cannot serve the request.
    const status = [404, 409, 422].includes(error.status) ? error.status : 502;
    return {
      type: `${PROBLEM_BASE}mail-server/${error.type}`,
      title: status === 502 ? 'Mail server unavailable' : titleFor(status),
      status,
      instance,
      detail: status === 502 ? 'The mail server did not complete the request.' : error.message,
    };
  }
  if (error instanceof ConnectorError) return connectorProblem(error, instance);
  if (error instanceof HomeUnavailableError) {
    return {
      type: `${PROBLEM_BASE}home-unavailable`,
      title: 'Bad Gateway',
      status: 502,
      instance,
      detail: 'Nexus Home did not answer the access check.',
    };
  }
  if (error instanceof HttpException) {
    const status = error.getStatus();
    return { type: 'about:blank', title: titleFor(status), status, instance };
  }
  // Request errors of the body parser (http-errors: too large, malformed JSON) are the client's.
  const clientStatus = (error as { status?: unknown; expose?: unknown } | null)?.status;
  if (
    typeof clientStatus === 'number' &&
    clientStatus >= 400 &&
    clientStatus < 500 &&
    (error as { expose?: unknown }).expose === true
  )
    return { type: 'about:blank', title: titleFor(clientStatus), status: clientStatus, instance };
  return { type: 'about:blank', title: titleFor(500), status: 500, instance };
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemDetails');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<{ path: string; method: string }>();
    const response = http.getResponse<Response>();
    const problem = toProblem(error, request.path);
    if (problem.status >= 500) {
      // Only the error class and route are logged: messages may echo addresses or other personal data.
      this.logger.error({
        event: 'request.failed',
        method: request.method,
        route: request.path,
        status: problem.status,
        error: errorName(error),
      });
    }
    const retryAfter = problem.status === 429 ? problem['retryAfterSeconds'] : undefined;
    if (typeof retryAfter === 'number') response.setHeader('retry-after', String(retryAfter));
    response.status(problem.status).type('application/problem+json').json(problem);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
