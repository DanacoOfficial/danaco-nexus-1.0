// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/proxy/guarded-fetch.test.ts
// Responsibility:   Implements guarded-fetch.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type GuardedRequest, guardedGet, systemAddresses } from './guarded-fetch.js';

type LookupCallback = (...args: unknown[]) => void;
type SocketLookup = (host: string, options: { all?: boolean }, callback: LookupCallback) => void;

class FakeRequest extends EventEmitter {
  readonly destroy = vi.fn();
  readonly end = vi.fn();
}

class FakeResponse extends EventEmitter {
  complete = true;
  readonly destroy = vi.fn();
  constructor(
    readonly statusCode: number | undefined,
    readonly headers: Record<string, string>,
  ) {
    super();
  }
}

interface Call {
  protocol: 'http' | 'https';
  url: URL;
  options: { method: string; headers: Record<string, string>; timeout: number; lookup: SocketLookup };
  respond: (response: FakeResponse) => void;
  request: FakeRequest;
}

interface Wire {
  calls: Call[];
  start: (
    protocol: 'http' | 'https',
    url: URL,
    options: Call['options'],
    respond: Call['respond'],
  ) => FakeRequest;
  dnsLookup: (host: string, options: unknown, callback: LookupCallback) => void;
}

// The transport modules are replaced, so the tests never open a socket and the checked address cannot leave the machine.
const wire = vi.hoisted(() => ({ calls: [], start: undefined, dnsLookup: undefined }) as unknown as Wire);

vi.mock('node:http', () => ({
  request: (...args: [URL, Call['options'], Call['respond']]) => wire.start('http', ...args),
}));
vi.mock('node:https', () => ({
  request: (...args: [URL, Call['options'], Call['respond']]) => wire.start('https', ...args),
}));
vi.mock('node:dns', () => ({
  lookup: (host: string, options: unknown, callback: LookupCallback) => {
    wire.dnsLookup(host, options, callback);
  },
}));

wire.start = (protocol, url, options, respond) => {
  const request = new FakeRequest();
  wire.calls.push({ protocol, url, options, respond, request });
  return request;
};

const publicAddress = '93.184.216.34';
const resolveTo =
  (...addresses: string[]) =>
  () =>
    Promise.resolve(addresses);

function settings(overrides: Partial<GuardedRequest> = {}): GuardedRequest {
  return {
    url: new URL('https://files.example.org/a.png'),
    accept: 'image/*',
    userAgent: 'nexus-test',
    maxBytes: 10,
    timeoutMs: 1000,
    resolve: resolveTo(publicAddress),
    ...overrides,
  };
}

/** Starts a request and waits until the transport was asked for a connection. */
async function begin(overrides: Partial<GuardedRequest> = {}) {
  const pending = guardedGet(settings(overrides));
  await vi.advanceTimersByTimeAsync(0);
  const call = wire.calls[0] as Call;
  return { pending, call };
}

function answer(
  call: Call,
  statusCode: number | undefined,
  headers: Record<string, string> = {},
): FakeResponse {
  const response = new FakeResponse(statusCode, headers);
  call.respond(response);
  return response;
}

beforeEach(() => {
  wire.calls.length = 0;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('systemAddresses', () => {
  it('lists every address the system resolver returns, without sorting them', async () => {
    const seen: unknown[] = [];
    wire.dnsLookup = (host, options, callback) => {
      seen.push(host, options);
      callback(null, [
        { address: '2001:db8::1', family: 6 },
        { address: publicAddress, family: 4 },
      ]);
    };
    await expect(systemAddresses('files.example.org')).resolves.toEqual(['2001:db8::1', publicAddress]);
    expect(seen).toEqual(['files.example.org', { all: true, verbatim: true }]);
  });

  it('rejects with the error of the system resolver', async () => {
    wire.dnsLookup = (_host, _options, callback) => {
      callback(new Error('queryA ENOTFOUND'));
    };
    await expect(systemAddresses('missing.example.org')).rejects.toThrow('ENOTFOUND');
  });
});

describe('guardedGet address checks', () => {
  it('does not connect when the name does not resolve or the resolver fails', async () => {
    expect(await guardedGet(settings({ resolve: resolveTo() }))).toBeNull();
    expect(await guardedGet(settings({ resolve: () => Promise.reject(new Error('SERVFAIL')) }))).toBeNull();
    expect(wire.calls).toHaveLength(0);
  });

  it('does not connect when any resolved address is not public', async () => {
    expect(await guardedGet(settings({ resolve: resolveTo(publicAddress, '10.0.0.7') }))).toBeNull();
    expect(await guardedGet(settings({ resolve: resolveTo('::1') }))).toBeNull();
    expect(wire.calls).toHaveLength(0);
  });

  it('does not connect to a literal private address and never asks the resolver about it', async () => {
    const resolve = vi.fn(resolveTo(publicAddress));
    expect(await guardedGet(settings({ url: new URL('http://192.168.1.10'), resolve }))).toBeNull();
    expect(await guardedGet(settings({ url: new URL('http://[fd00::5]/a.png'), resolve }))).toBeNull();
    expect(resolve).not.toHaveBeenCalled();
    expect(wire.calls).toHaveLength(0);
  });

  it('uses the system resolver when none is given', async () => {
    wire.dnsLookup = (_host, _options, callback) => {
      callback(null, [{ address: '127.0.0.1', family: 4 }]);
    };
    const withoutResolver: GuardedRequest = {
      url: new URL('https://files.example.org/a.png'),
      accept: 'image/*',
      userAgent: 'nexus-test',
      maxBytes: 10,
      timeoutMs: 1000,
    };
    expect(await guardedGet(withoutResolver)).toBeNull();
    expect(wire.calls).toHaveLength(0);
  });
});

describe('guardedGet request', () => {
  it('sends one plain GET over https with only an accept type and a user agent', async () => {
    const { pending, call } = await begin({ timeoutMs: 1500 });
    expect(call.protocol).toBe('https');
    expect(call.url.href).toBe('https://files.example.org/a.png');
    expect(call.options).toMatchObject({
      method: 'GET',
      headers: { accept: 'image/*', 'user-agent': 'nexus-test' },
      timeout: 1500,
    });
    expect(call.request.end).toHaveBeenCalledOnce();
    call.request.emit('error', new Error('reset'));
    await expect(pending).resolves.toBeNull();
  });

  it('uses the plain transport for an http address and connects to a literal address as given', async () => {
    const { pending, call } = await begin({ url: new URL('http://[2606:4700::1111]:8080/feed.ics') });
    expect(call.protocol).toBe('http');
    const chosen: unknown[] = [];
    call.options.lookup('ignored.example', {}, (...args) => chosen.push(args));
    expect(chosen).toEqual([[null, '2606:4700::1111', 6]]);
    call.request.emit('error', new Error('reset'));
    await expect(pending).resolves.toBeNull();
  });

  it('pins the socket to the first checked address, whatever the system resolver would answer', async () => {
    const { pending, call } = await begin({ resolve: resolveTo(publicAddress, '198.51.100.9') });
    const single: unknown[] = [];
    call.options.lookup('files.example.org', {}, (...args) => single.push(args));
    expect(single).toEqual([[null, publicAddress, 4]]);
    const all: unknown[] = [];
    call.options.lookup('files.example.org', { all: true }, (...args) => all.push(args));
    expect(all).toEqual([[null, [{ address: publicAddress, family: 4 }]]]);
    call.request.emit('error', new Error('reset'));
    await expect(pending).resolves.toBeNull();
  });
});

describe('guardedGet response', () => {
  it('returns the status, the headers and the whole body of a short answer', async () => {
    const { pending, call } = await begin();
    const response = answer(call, 200, { 'content-type': 'image/png', 'content-length': '6' });
    response.emit('data', Buffer.from('abc'));
    response.emit('data', Buffer.from('def'));
    response.emit('end');
    const result = await pending;
    expect(result?.status).toBe(200);
    expect(result?.headers).toEqual({ 'content-type': 'image/png', 'content-length': '6' });
    expect(result?.body?.toString()).toBe('abcdef');
    expect(response.destroy).not.toHaveBeenCalled();
  });

  it('returns an empty body when the answer has no content and reports a missing status as 502', async () => {
    const { pending, call } = await begin();
    const response = answer(call, undefined);
    response.emit('end');
    const result = await pending;
    expect(result?.status).toBe(502);
    expect(result?.body?.length).toBe(0);
  });

  it('gives up on the body when the declared length is past the limit', async () => {
    const { pending, call } = await begin({ maxBytes: 5 });
    const response = answer(call, 200, { 'content-length': '6' });
    expect(await pending).toEqual({ status: 200, headers: { 'content-length': '6' }, body: null });
    expect(response.destroy).toHaveBeenCalledOnce();
  });

  it('accepts a body exactly as long as the limit', async () => {
    const { pending, call } = await begin({ maxBytes: 5 });
    const response = answer(call, 200, { 'content-length': '5' });
    response.emit('data', Buffer.from('12345'));
    response.emit('end');
    expect((await pending)?.body?.toString()).toBe('12345');
  });

  it('reports a missing status as 502 also for a declared length past the limit', async () => {
    const { pending, call } = await begin({ maxBytes: 5 });
    answer(call, undefined, { 'content-length': '50' });
    expect(await pending).toMatchObject({ status: 502, body: null });
  });

  it('cuts the answer off when the streamed body passes the limit and ignores what follows', async () => {
    const { pending, call } = await begin({ maxBytes: 5 });
    const response = answer(call, 200);
    response.emit('data', Buffer.from('1234'));
    response.emit('data', Buffer.from('56'));
    response.emit('data', Buffer.from('7'));
    response.emit('end');
    response.complete = false;
    response.emit('close');
    expect(await pending).toEqual({ status: 200, headers: {}, body: null });
    // Each chunk past the limit destroys the response again; none of them can change the settled result.
    expect(response.destroy).toHaveBeenCalledTimes(2);
  });

  it('reports a missing status as 502 also for a streamed body past the limit', async () => {
    const { pending, call } = await begin({ maxBytes: 2 });
    const response = answer(call, undefined);
    response.emit('data', Buffer.from('abc'));
    expect(await pending).toMatchObject({ status: 502, body: null });
  });

  it('treats an error of the body stream as a failed exchange', async () => {
    const { pending, call } = await begin();
    const response = answer(call, 200);
    response.emit('data', Buffer.from('ab'));
    response.emit('error', new Error('aborted'));
    expect(await pending).toBeNull();
  });

  it('does not pass a connection cut in the middle of the body for a complete answer', async () => {
    const { pending, call } = await begin();
    const response = answer(call, 200);
    response.emit('data', Buffer.from('ab'));
    response.complete = false;
    response.emit('close');
    expect(await pending).toBeNull();
  });

  it('keeps the answer when the connection closes after a complete body', async () => {
    const { pending, call } = await begin();
    const response = answer(call, 204);
    response.emit('end');
    response.emit('close');
    expect(await pending).toMatchObject({ status: 204 });
  });
});

describe('guardedGet time limits', () => {
  it('gives up when the socket stays silent and destroys the request', async () => {
    const { pending, call } = await begin();
    call.request.emit('timeout');
    expect(await pending).toBeNull();
    expect(call.request.destroy).toHaveBeenCalledOnce();
  });

  it('gives up on the whole exchange after twice the silence limit, even when bytes keep coming', async () => {
    const { pending, call } = await begin({ timeoutMs: 1000, maxBytes: 100 });
    const response = answer(call, 200);
    await vi.advanceTimersByTimeAsync(1900);
    response.emit('data', Buffer.from('a'));
    expect(call.request.destroy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(await pending).toBeNull();
    expect(call.request.destroy).toHaveBeenCalledOnce();
  });

  it('stops the whole-exchange timer once the answer is complete', async () => {
    const { pending, call } = await begin();
    answer(call, 200).emit('end');
    await pending;
    expect(vi.getTimerCount()).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
