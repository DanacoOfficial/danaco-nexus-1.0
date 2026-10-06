import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { DomainError } from './errors.js';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string | undefined;
  code: string;
  [extension: string]: unknown;
}

const TYPE_BASE = 'https://docs.danaco-nexus.pl/problems/';

export function toProblem(error: unknown, instance?: string): ProblemDetails {
  if (error instanceof DomainError) {
    return {
      type: `${TYPE_BASE}${error.code}`,
      title: error.message,
      status: error.status,
      code: error.code,
      instance,
      ...error.details,
    };
  }
  if (error instanceof ZodError) {
    return {
      type: `${TYPE_BASE}validation_failed`,
      title: 'The request contains invalid fields.',
      status: 422,
      code: 'validation_failed',
      instance,
      errors: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    };
  }
  if (error instanceof HttpException) {
    const status = error.getStatus();
    const code = status === 404 ? 'not_found' : status === 400 ? 'bad_request' : `http_${status}`;
    return { type: `${TYPE_BASE}${code}`, title: error.message, status, code, instance };
  }
  return {
    type: `${TYPE_BASE}internal_error`,
    title: 'An unexpected error occurred.',
    status: 500,
    code: 'internal_error',
    instance,
  };
}

/** Renders every error as `application/problem+json` (RFC 9457) and logs only unexpected ones. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const problem = toProblem(error, request.originalUrl);
    if (problem.status >= 500) {
      // Error messages can echo request data (addresses, names), so only the class and frames are logged.
      this.logger.error(
        {
          path: request.path,
          error: error instanceof Error ? error.name : typeof error,
          frames: error instanceof Error ? (error.stack ?? '').split('\n').slice(1, 8).join('\n') : '',
        },
        'unhandled error',
      );
    }
    const retryAfter = problem['retryAfterSeconds'];
    if (typeof retryAfter === 'number') response.setHeader('Retry-After', String(retryAfter));
    response.status(problem.status).type('application/problem+json').json(problem);
  }
}
