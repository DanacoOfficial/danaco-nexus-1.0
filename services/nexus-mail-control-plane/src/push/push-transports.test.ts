// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push-transports.test.ts
// Responsibility:   Implements push-transports.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { EventEmitter } from 'node:events';
import { generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApnsAdapter } from './apns.adapter.js';
import { fetchPost, http2Post, pushRuntime } from './runtime.js';

class FakeRequest extends EventEmitter {
  readonly close = vi.fn();
  timeout: { ms: number; callback: () => void } | null = null;
  body: string | undefined;

  constructor(
    readonly headers: Record<string, unknown>,
    private readonly session: FakeSession,
  ) {
    super();
  }

  setTimeout(ms: number, callback: () => void): void {
    this.timeout = { ms, callback };
  }

  end(body?: string): void {
    this.body = body;
    queueMicrotask(() => {
      this.session.script(this);
    });
  }
}

class FakeSession extends EventEmitter {
  closed = false;
  destroyed = false;
  readonly unref = vi.fn();
  readonly requests: FakeRequest[] = [];
  script: (request: FakeRequest) => void = answer(200, 'ok');

  request(headers: Record<string, unknown>): FakeRequest {
    const request = new FakeRequest(headers, this);
    this.requests.push(request);
    return request;
  }
}

function answer(status: number, ...chunks: string[]): (request: FakeRequest) => void {
  return (request) => {
    request.emit('response', { ':status': status });
    for (const chunk of chunks) request.emit('data', Buffer.from(chunk));
    request.emit('end');
  };
}

// The HTTP/2 module is replaced, so no session is ever opened to a real provider.
const h2 = vi.hoisted(() => ({
  opened: [] as { origin: string; session: unknown }[],
  open: undefined as unknown as (origin: string) => unknown,
}));

vi.mock('node:http2', () => ({
  connect: (origin: string) => h2.open(origin),
}));

h2.open = (origin) => {
  const session = new FakeSession();
  h2.opened.push({ origin, session });
  return session;
};

const sessionsOf = (origin: string) =>
  h2.opened.filter((entry) => entry.origin === origin).map((entry) => entry.session as FakeSession);

let counter = 0;
let origin = '';

beforeEach(() => {
  counter += 1;
  origin = `https://push-${counter}.example`;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const post = (target = origin) =>
  http2Post(`${target}/3/device/abc?env=test`, { 'apns-topic': 'topic' }, '{"a":1}');

/** Posts and sets how the provider answers; the answer is played after the request is ended, so setting it now is in time. */
function postScripted(script: (request: FakeRequest) => void) {
  const pending = post();
  (sessionsOf(origin).at(-1) as FakeSession).script = script;
  return pending;
}

describe('http2Post', () => {
  it('posts the body with the path, the query and the headers and collects status and body', async () => {
    const pending = post();
    await expect(pending).resolves.toEqual({ status: 200, body: 'ok' });
    const [session] = sessionsOf(origin);
    const request = session?.requests[0];
    expect(request?.headers).toEqual({
      ':method': 'POST',
      ':path': '/3/device/abc?env=test',
      'apns-topic': 'topic',
    });
    expect(request?.body).toBe('{"a":1}');
    expect(request?.timeout?.ms).toBe(5000);
    expect(session?.unref).toHaveBeenCalledOnce();
  });

  it('joins a body that arrives in several chunks', async () => {
    const pending = postScripted(answer(410, '{"reason":', '"Unregistered"}'));
    await expect(pending).resolves.toEqual({ status: 410, body: '{"reason":"Unregistered"}' });
  });

  it('keeps one session per origin between calls', async () => {
    await post();
    await post();
    await post();
    expect(sessionsOf(origin)).toHaveLength(1);
    const other = `https://other-${counter}.example`;
    await post(other);
    expect(sessionsOf(other)).toHaveLength(1);
    expect(sessionsOf(origin)[0]?.requests).toHaveLength(3);
  });

  it('opens a new session when the old one is closed or destroyed', async () => {
    await post();
    (sessionsOf(origin)[0] as FakeSession).closed = true;
    await post();
    expect(sessionsOf(origin)).toHaveLength(2);
    (sessionsOf(origin)[1] as FakeSession).destroyed = true;
    await post();
    expect(sessionsOf(origin)).toHaveLength(3);
  });

  it('forgets a session that closed or failed, but not a newer one when an old one reports late', async () => {
    await post();
    const [first] = sessionsOf(origin) as [FakeSession];
    first.emit('error', new Error('connection reset'));
    await post();
    const [, second] = sessionsOf(origin) as [FakeSession, FakeSession];
    expect(sessionsOf(origin)).toHaveLength(2);
    first.emit('close');
    await post();
    expect(sessionsOf(origin)).toHaveLength(2);
    expect(second.requests).toHaveLength(2);
    second.emit('close');
    await post();
    expect(sessionsOf(origin)).toHaveLength(3);
  });

  it('rejects and closes the stream when the provider does not answer in time', async () => {
    const stalled = postScripted(() => undefined);
    const request = sessionsOf(origin)[0]?.requests[0] as FakeRequest;
    request.timeout?.callback();
    await expect(stalled).rejects.toThrow('timeout');
    expect(request.close).toHaveBeenCalledOnce();
  });

  it('rejects and closes the stream when the stream fails', async () => {
    const failing = postScripted((request) => {
      request.emit('error', new Error('stream reset'));
    });
    await expect(failing).rejects.toThrow('stream reset');
    expect(sessionsOf(origin)[0]?.requests[0]?.close).toHaveBeenCalledOnce();
  });
});

describe('ApnsAdapter with the real clock', () => {
  it('keeps its provider token after a failure other than an expired token', async () => {
    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const tokens: string[] = [];
    const adapter = new ApnsAdapter(
      {
        pem: privateKey,
        keyId: 'ABC123DEFG',
        teamId: 'TEAM123456',
        topic: 'topic',
        environment: 'production',
      },
      (_url, headers) => {
        tokens.push(headers['authorization'] ?? '');
        return Promise.resolve({ status: 500, body: '' });
      },
    );
    const notice = { kind: 'mail', count: 1, locale: 'en' } as const;
    expect(await adapter.send('abc', notice)).toBe('failed');
    expect(await adapter.send('abc', notice)).toBe('failed');
    expect(tokens).toHaveLength(2);
    expect(tokens[0]).toMatch(/^bearer ey/);
    expect(tokens[1]).toBe(tokens[0]);
  });
});

describe('fetchPost', () => {
  it('posts through fetch with a time limit and returns the status and the text', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve(new Response('{"name":"projects/p/messages/1"}', { status: 202 }));
    });
    const result = await fetchPost('https://fcm.example/send', { authorization: 'Bearer t' }, '{"m":1}');
    expect(result).toEqual({ status: 202, body: '{"name":"projects/p/messages/1"}' });
    expect(calls[0]?.url).toBe('https://fcm.example/send');
    expect(calls[0]?.init).toMatchObject({
      method: 'POST',
      headers: { authorization: 'Bearer t' },
      body: '{"m":1}',
    });
    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('pushRuntime with the real transports and clock', () => {
  const ecKey = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey;
  const rsaKey = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey;

  it('reads credentials from files by default and turns the platforms off when they are missing', () => {
    const runtime = pushRuntime({
      PUSH_FCM_SERVICE_ACCOUNT_PATH: '/nonexistent/nexus-mail/fcm.json',
      PUSH_APNS_KEY_PATH: '/nonexistent/nexus-mail/apns.p8',
      PUSH_APNS_KEY_ID: 'ABC123DEFG',
      PUSH_APNS_TEAM_ID: 'TEAM123456',
      PUSH_APNS_TOPIC: 'topic',
      PUSH_APNS_ENVIRONMENT: 'production',
    });
    expect(runtime.adapters).toEqual({});
    expect(runtime.disabled).toEqual([
      { platform: 'android', reason: 'the service account file is unreadable or malformed' },
      { platform: 'ios', reason: 'the key file is unreadable' },
    ]);
  });

  it('sends through fetch for Android and HTTP/2 for iOS when no transport is given', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      urls.push(url);
      return Promise.resolve(
        new Response(url.includes('oauth2') ? '{"access_token":"t","expires_in":3600}' : '{}', {
          status: 200,
        }),
      );
    });
    const runtime = pushRuntime(
      {
        PUSH_FCM_SERVICE_ACCOUNT_PATH: '/run/secrets/fcm.json',
        PUSH_APNS_KEY_PATH: '/run/secrets/apns.p8',
        PUSH_APNS_KEY_ID: 'ABC123DEFG',
        PUSH_APNS_TEAM_ID: 'TEAM123456',
        PUSH_APNS_TOPIC: 'topic',
        PUSH_APNS_ENVIRONMENT: 'production',
      },
      {
        read: (path) =>
          path.endsWith('fcm.json')
            ? JSON.stringify({ project_id: 'p', client_email: 'a@b.example', private_key: rsaKey })
            : ecKey,
      },
    );
    const notice = { kind: 'mail', count: 1, locale: 'en' } as const;
    expect(await runtime.adapters.android?.send('device', notice)).toBe('sent');
    expect(urls).toEqual([
      'https://oauth2.googleapis.com/token',
      'https://fcm.googleapis.com/v1/projects/p/messages:send',
    ]);
    expect(await runtime.adapters.ios?.send('abcdef', notice)).toBe('sent');
    const apple = sessionsOf('https://api.push.apple.com')[0];
    expect(apple?.requests[0]?.headers[':path']).toBe('/3/device/abcdef');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
