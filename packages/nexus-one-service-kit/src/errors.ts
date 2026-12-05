// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/errors.ts
// Responsibility:   Implements errors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Typed domain errors. Services throw these; the ProblemDetailsFilter turns them into RFC 9457
 * responses. `code` is stable and machine-readable; `title` is a short human summary.
 */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  code: string;
  traceId?: string;
  errors?: { pointer: string; detail: string }[];
  [extension: string]: unknown;
}

export const PROBLEM_TYPE_BASE = 'https://docs.nexus-one.app/problems/';

export class DomainError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly title: string,
    readonly detail?: string,
    readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
    this.name = 'DomainError';
  }

  toProblem(instance?: string, traceId?: string): ProblemDetails {
    return {
      type: `${PROBLEM_TYPE_BASE}${this.code}`,
      title: this.title,
      status: this.status,
      code: this.code,
      ...(this.detail ? { detail: this.detail } : {}),
      ...(instance ? { instance } : {}),
      ...(traceId ? { traceId } : {}),
      ...this.extensions,
    };
  }
}

export class ValidationError extends DomainError {
  constructor(readonly fieldErrors: { pointer: string; detail: string }[]) {
    super('validation_failed', 422, 'Request validation failed', undefined, {
      errors: fieldErrors,
    });
  }
}

export class NotFoundError extends DomainError {
  constructor(resource: string) {
    super('not_found', 404, 'Resource not found', `${resource} does not exist`);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(code = 'unauthenticated', detail?: string) {
    super(code, 401, 'Authentication required', detail);
  }
}

export class ForbiddenError extends DomainError {
  constructor(code = 'forbidden', detail?: string) {
    super(code, 403, 'Operation not permitted', detail);
  }
}

export class ConflictError extends DomainError {
  constructor(code: string, detail?: string) {
    super(code, 409, 'Conflict with current state', detail);
  }
}

export class GoneError extends DomainError {
  constructor(code: string, detail?: string) {
    super(code, 410, 'Resource no longer available', detail);
  }
}

export class RateLimitedError extends DomainError {
  constructor(readonly retryAfterSeconds: number) {
    super('rate_limited', 429, 'Too many requests', `Retry after ${retryAfterSeconds} seconds`);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
