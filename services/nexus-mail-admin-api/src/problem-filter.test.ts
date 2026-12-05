// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/problem-filter.test.ts
// Responsibility:   Implements problem-filter.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import type { ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProblemFilter } from './portal.controller.js';
import { PortalDenied } from './portal.service.js';
import { UpstreamError } from './upstream.js';

function host(route?: string) {
  const sent: { status?: number; body?: string } = {};
  const response = {
    status(code: number) {
      sent.status = code;
      return this;
    },
    set() {
      return this;
    },
    send(body: string) {
      sent.body = body;
      return this;
    },
  };
  const request = { originalUrl: '/v1/x', method: 'POST', ...(route ? { route: { path: route } } : {}) };
  const value = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }),
  } as unknown as ArgumentsHost;
  return { value, sent };
}

describe('ProblemFilter', () => {
  it('logs upstream failures with the service and status, never a message', () => {
    const log = vi.fn();
    const target = host('/v1/organizations/:org/domains');
    new ProblemFilter(log).catch(new UpstreamError('control-plane', 503), target.value);
    expect(target.sent.status).toBe(502);
    expect(log).toHaveBeenCalledWith({
      event: 'request.failed',
      method: 'POST',
      route: '/v1/organizations/:org/domains',
      status: 502,
      error: 'UpstreamError',
      upstream: 'control-plane',
      upstreamStatus: 503,
    });
  });

  it('logs internal errors and upstream refusals but not decisions of the portal', () => {
    const log = vi.fn();
    const filter = new ProblemFilter(log);
    filter.catch(new TypeError('secret detail'), host().value);
    expect(log).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 500, error: 'TypeError', route: null }),
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret');
    filter.catch('text', host().value);
    expect(log).toHaveBeenLastCalledWith(expect.objectContaining({ error: 'string' }));
    filter.catch(new UpstreamError('home', 409), host().value);
    expect(log).toHaveBeenLastCalledWith(expect.objectContaining({ status: 409, upstreamStatus: 409 }));
    log.mockClear();
    filter.catch(new PortalDenied('operation'), host().value);
    expect(log).not.toHaveBeenCalled();
  });

  it('logs nothing by default', () => {
    const target = host();
    new ProblemFilter().catch(new Error('x'), target.value);
    expect(target.sent.status).toBe(500);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
