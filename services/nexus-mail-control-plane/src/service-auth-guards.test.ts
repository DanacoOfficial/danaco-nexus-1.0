// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/service-auth-guards.test.ts
// Responsibility:   Implements service-auth-guards.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from './config.js';
import { RequestLimiter } from './rate-limit/request-limiter.js';
import {
  BookingServiceGuard,
  HomeEventGuard,
  HomeServiceGuard,
  Subject,
  type ServiceRequest,
  UserTokenGuard,
} from './service-auth.js';

const NOW = new Date('2026-10-11T12:00:00Z');
const BOOKING_TOKEN = 'b'.repeat(40);
const config = {
  BOOKING_SERVICE_TOKENS: [BOOKING_TOKEN],
  HOME_SERVICE_TOKENS: ['h'.repeat(40)],
  HOME_EVENT_SECRETS: ['e'.repeat(40)],
} as unknown as AppConfig;

const contextOf = (request: object): ExecutionContext =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as unknown as ExecutionContext;

/** Calls the guard `attempts` times with the same request and returns the HTTP statuses it answered. */
async function statuses(
  guard: { canActivate: (context: ExecutionContext) => boolean | Promise<boolean> },
  request: object,
  attempts: number,
): Promise<number[]> {
  const answered: number[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await guard.canActivate(contextOf(request));
      answered.push(200);
    } catch (error) {
      answered.push((error as { status: number }).status);
    }
  }
  return answered;
}

describe('guards on requests whose address is not known', () => {
  it('counts the failed sign-ins of Home service calls under one shared address and then refuses', async () => {
    const guard = new HomeServiceGuard(config, new RequestLimiter(() => NOW));
    const request: ServiceRequest = { headers: { authorization: 'Bearer wrong' } };
    const answered = await statuses(guard, request, 62);
    expect(answered.slice(0, 60)).toEqual(Array<number>(60).fill(401));
    expect(answered.slice(60)).toEqual([429, 429]);
  });

  it('counts wrong secrets of Home events under one shared address and then refuses', async () => {
    const guard = new HomeEventGuard(config, new RequestLimiter(() => NOW));
    const request: ServiceRequest = { headers: { 'x-nexus-sekret': 'wrong' } };
    const answered = await statuses(guard, request, 61);
    expect(answered.slice(0, 60)).toEqual(Array<number>(60).fill(401));
    expect(answered[60]).toBe(429);
  });

  it('counts tokens of people that cannot be verified under one shared address and then refuses', async () => {
    const guard = new UserTokenGuard(() => Promise.resolve(null), new RequestLimiter(() => NOW));
    const request: ServiceRequest = { headers: { authorization: 'Bearer aaa.bbb.ccc' } };
    const answered = await statuses(guard, request, 61);
    expect(answered.slice(0, 60)).toEqual(Array<number>(60).fill(401));
    expect(answered[60]).toBe(429);
  });

  it('counts the booking calls without a subject parameter under one shared key', async () => {
    const guard = new BookingServiceGuard(config, new RequestLimiter(() => NOW));
    const request: ServiceRequest = { headers: { authorization: `Bearer ${BOOKING_TOKEN}` } };
    const answered = await statuses(guard, request, 121);
    expect(answered.slice(0, 120)).toEqual(Array<number>(120).fill(200));
    expect(answered[120]).toBe(429);
  });

  it('keeps the booking allowance of one person apart from the allowance of another', async () => {
    const guard = new BookingServiceGuard(config, new RequestLimiter(() => NOW));
    const headers = { authorization: `Bearer ${BOOKING_TOKEN}` };
    const answered = await statuses(guard, { headers, params: { subject: 'sub-1' } }, 121);
    expect(answered[120]).toBe(429);
    expect(await statuses(guard, { headers, params: { subject: 'sub-2' } }, 1)).toEqual([200]);
  });
});

describe('the Subject parameter', () => {
  class Probe {
    handler(@Subject() subject: string): string {
      return subject;
    }
  }
  // Nest keeps the factory of a custom parameter decorator under this metadata key of the class.
  const ROUTE_ARGS_METADATA = '__routeArguments__';
  const factory = (): ((data: unknown, context: ExecutionContext) => string) => {
    const metadata = Reflect.getMetadata(ROUTE_ARGS_METADATA, Probe, 'handler') as Record<
      string,
      { factory: (data: unknown, context: ExecutionContext) => string }
    >;
    return Object.values(metadata)[0]!.factory;
  };

  it('hands over the subject the guard verified', () => {
    expect(factory()(undefined, contextOf({ subject: 'konto-jan' }))).toBe('konto-jan');
  });

  it('refuses a request that no guard identified', () => {
    expect(() => factory()(undefined, contextOf({}))).toThrow('Access token missing or invalid');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
