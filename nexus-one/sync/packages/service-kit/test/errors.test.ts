import { describe, expect, it } from 'vitest';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '../src/errors';
import { toFieldErrors, toJsonSchema, ZodValidationPipe } from '../src/validation';
import { bearerToken } from '../src/auth';
import { z } from 'zod';

describe('domain errors', () => {
  it('produce problem documents with extensions', () => {
    expect(
      new ConflictError('email_taken', 'Address in use').toProblem('/v1/x', 'trace-1'),
    ).toEqual({
      type: 'https://docs.nexus-one.app/problems/email_taken',
      title: 'Conflict with current state',
      status: 409,
      code: 'email_taken',
      detail: 'Address in use',
      instance: '/v1/x',
      traceId: 'trace-1',
    });
    expect(new ForbiddenError().toProblem()).toEqual({
      type: 'https://docs.nexus-one.app/problems/forbidden',
      title: 'Operation not permitted',
      status: 403,
      code: 'forbidden',
    });
    expect(new UnauthorizedError().status).toBe(401);
    expect(new ValidationError([{ pointer: '/a', detail: 'bad' }]).toProblem().errors).toEqual([
      { pointer: '/a', detail: 'bad' },
    ]);
    expect(new DomainError('x', 400, 'Title').message).toBe('Title');
  });
});

describe('validation helpers', () => {
  it('converts schemas and errors', () => {
    expect(toJsonSchema(z.object({ a: z.string() }))).toEqual({
      type: 'object',
      properties: { a: { type: 'string' } },
      required: ['a'],
    });
    const error = z.object({ a: z.object({ b: z.number() }) }).safeParse({ a: { b: 'x' } }).error!;
    expect(toFieldErrors(error)).toEqual([
      { pointer: '/a/b', detail: expect.stringContaining('number') },
    ]);
    expect(() => new ZodValidationPipe(z.string()).transform(1)).toThrow(ValidationError);
  });

  it('extracts bearer tokens', () => {
    expect(bearerToken({ headers: { authorization: 'Bearer abc' } })).toBe('abc');
    expect(bearerToken({ headers: { authorization: 'bearer abc' } })).toBe('abc');
    expect(bearerToken({ headers: {} })).toBeUndefined();
    expect(bearerToken({ headers: { authorization: 'Bearer' } })).toBeUndefined();
  });
});
