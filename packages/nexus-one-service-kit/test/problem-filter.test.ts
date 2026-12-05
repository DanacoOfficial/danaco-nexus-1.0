// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/problem-filter.test.ts
// Responsibility:   Implements problem-filter.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { HttpException } from '@nestjs/common';
import { context, trace, TraceFlags } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLogger, DomainError, ProblemDetailsFilter } from '../src/index';

const manager = new AsyncLocalStorageContextManager();
beforeAll(() => {
  context.setGlobalContextManager(manager.enable());
});
afterAll(() => {
  manager.disable();
  context.disable();
});

function host(url = '/v1/x?y=1') {
  const sent: { status?: number; headers: Record<string, string>; body?: unknown } = {
    headers: {},
  };
  const reply = {
    status(code: number) {
      sent.status = code;
      return reply;
    },
    header(name: string, value: string) {
      sent.headers[name] = value;
      return reply;
    },
    send(body: unknown) {
      sent.body = body;
      return reply;
    },
  };
  return {
    sent,
    argumentsHost: {
      switchToHttp: () => ({ getRequest: () => ({ url }), getResponse: () => reply }),
    } as never,
  };
}

const filter = new ProblemDetailsFilter(
  createLogger('t', 'eu-central-1', 'fatal', new Writable({ write: (_c, _e, d) => d() })),
);

describe('ProblemDetailsFilter trace correlation', () => {
  it('adds the trace id of the active span', () => {
    const span = trace.wrapSpanContext({
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
      spanId: '00f067aa0ba902b7',
      traceFlags: TraceFlags.SAMPLED,
    });
    const { sent, argumentsHost } = host();
    context.with(trace.setSpan(context.active(), span), () =>
      filter.catch(new DomainError('x', 400, 'X'), argumentsHost),
    );
    expect(sent.body).toMatchObject({
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
      instance: '/v1/x',
    });
    const second = host();
    context.with(trace.setSpan(context.active(), span), () =>
      filter.catch(new HttpException('Gone', 410), second.argumentsHost),
    );
    expect(second.sent.body).toMatchObject({
      code: 'http_error',
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
    });
    const third = host();
    context.with(trace.setSpan(context.active(), span), () =>
      filter.catch(new Error('boom'), third.argumentsHost),
    );
    expect(third.sent.body).toMatchObject({
      code: 'internal_error',
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
    });
  });

  it('omits invalid (all-zero) trace ids', () => {
    const span = trace.wrapSpanContext({
      traceId: '00000000000000000000000000000000',
      spanId: '0000000000000000',
      traceFlags: TraceFlags.NONE,
    });
    const { sent, argumentsHost } = host();
    context.with(trace.setSpan(context.active(), span), () =>
      filter.catch(new DomainError('x', 400, 'X'), argumentsHost),
    );
    expect(sent.body).not.toHaveProperty('traceId');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
