import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DomainError, Errors } from './errors.js';
import { ProblemDetailsFilter, toProblem } from './problem-details.filter.js';

function capture() {
  const headers: Record<string, string> = {};
  const result: { status?: number; type?: string; body?: unknown } = {};
  const response = {
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    status(code: number) {
      result.status = code;
      return this;
    },
    type(value: string) {
      result.type = value;
      return this;
    },
    json(body: unknown) {
      result.body = body;
      return this;
    },
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: '/v1/test?x=1', path: '/v1/test' }),
      getResponse: () => response,
    }),
  };
  return { host: host as never, headers, result };
}

describe('problem details', () => {
  it('maps domain, validation, HTTP and unexpected errors', () => {
    expect(toProblem(Errors.notFound('The user'), '/x')).toMatchObject({
      status: 404,
      code: 'not_found',
      instance: '/x',
    });
    const validation = z.object({ a: z.string() }).safeParse({ a: 1 });
    expect(toProblem(validation.error)).toMatchObject({ status: 422, errors: [{ path: 'a' }] });
    expect(toProblem(new NotFoundException())).toMatchObject({ status: 404, code: 'not_found' });
    expect(toProblem(new BadRequestException())).toMatchObject({ status: 400, code: 'bad_request' });
    expect(toProblem(new HttpException('teapot', 418))).toMatchObject({ status: 418, code: 'http_418' });
    expect(toProblem(new Error('secret'))).toMatchObject({
      status: 500,
      title: 'An unexpected error occurred.',
    });
  });

  it('sets Retry-After for rate limits and answers with problem+json', () => {
    const { host, headers, result } = capture();
    new ProblemDetailsFilter().catch(Errors.rateLimited(42), host);
    expect(headers['Retry-After']).toBe('42');
    expect(result).toMatchObject({ status: 429, type: 'application/problem+json' });
  });

  it('logs unexpected errors of any type without failing', () => {
    const stackless = new Error('no stack');
    delete stackless.stack;
    for (const error of [
      new TypeError('with message'),
      'a string',
      new DomainError('x', 500, 'x'),
      stackless,
    ]) {
      const { host, result } = capture();
      new ProblemDetailsFilter().catch(error, host);
      expect(result.status).toBe(500);
    }
  });
});

describe('failure', () => {
  it('keeps domain errors and hides unexpected ones behind the fallback', async () => {
    const { failure } = await import('./errors.js');
    const known = Errors.invalidCredentials();
    expect(failure(known, 'x')).toBe(known);
    expect(failure(new Error('db down: jan@example.com'), 'Sign-in failed.')).toMatchObject({
      status: 500,
      code: 'internal_error',
      message: 'Sign-in failed.',
    });
    expect(failure('text', 'Passkey failed.', 'invalid_second_factor', 401)).toMatchObject({ status: 401 });
  });
});
