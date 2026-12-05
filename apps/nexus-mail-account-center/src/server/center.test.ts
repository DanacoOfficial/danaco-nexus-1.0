// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/server/center.test.ts
// Responsibility:   Implements center.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { describe, expect, it } from 'vitest';
import { centerConfig, CenterConfigSchema } from './config';
import { CenterError, listMailboxes, type MailboxContext } from './mailboxes';

const KEY = Buffer.alloc(32, 7);

class MemoryKv implements KeyValue {
  readonly data = new Map<string, string>();
  get(key: string) {
    return Promise.resolve(this.data.get(key) ?? null);
  }
  set(key: string, value: string) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }
  del(key: string) {
    this.data.delete(key);
    return Promise.resolve(1);
  }
}

interface Call {
  url: string;
  method: string;
  authorization: string | null;
  body: unknown;
}

async function setup(respond: (call: Call) => Response) {
  const sessions = new SessionStore(new MemoryKv(), KEY, 3600);
  const sessionId = await sessions.create({
    subject: 'u-ewa',
    email: 'ewa@example.org',
    name: 'Ewa',
    idToken: 'id',
    refreshToken: null,
    access: { home: { token: 'user-token', expiresAt: Date.now() + 600_000 } },
    createdAt: Date.now(),
  });
  const calls: Call[] = [];
  const context: MailboxContext = {
    sessions,
    oidc: new OidcClient('https://home.example.com', 'nexus-mail-account-center'),
    controlPlaneUrl: 'http://127.0.0.1:13002/',
    fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const call = {
        url: String(input),
        method: init?.method ?? 'GET',
        authorization: headers.get('authorization'),
        body: init?.body ? (JSON.parse(String(init.body)) as unknown) : null,
      };
      calls.push(call);
      return Promise.resolve(respond(call));
    }) as typeof fetch,
  };
  return { context, sessionId, calls, sessions };
}

const mailbox = { id: 'm1', address: 'ewa@example.com', domain: 'example.com', usedBytes: 0 };

describe('Account Center mailboxes', () => {
  it('lists mailboxes with the person token', async () => {
    const { context, sessionId, calls } = await setup(() => Response.json([mailbox]));
    expect(await listMailboxes(context, sessionId)).toEqual([mailbox]);
    expect(calls.map((call) => call.url)).toEqual(['http://127.0.0.1:13002/v1/me/mailboxes']);
    expect(calls.every((call) => call.authorization === 'Bearer user-token')).toBe(true);
  });

  it('has no way to create a mailbox or to check an address: the account is the mailbox', async () => {
    const module = await import('./mailboxes');
    expect('createMailbox' in module).toBe(false);
    expect('checkAvailability' in module).toBe(false);
  });

  it('turns problems of the control plane into errors and requires a session', async () => {
    const { context, sessionId, sessions } = await setup(() =>
      Response.json(
        {
          type: 'https://docs.danaco-nexus.pl/problems/mailbox-limit',
          title: 'Mailbox limit reached',
          status: 409,
          limit: 3,
        },
        { status: 409 },
      ),
    );
    const failure = await listMailboxes(context, sessionId).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(CenterError);
    expect(failure).toMatchObject({ status: 409, code: 'mailbox-limit', details: { limit: 3 } });
    await expect(listMailboxes(context, undefined)).rejects.toMatchObject({ status: 401 });
    await sessions.destroy(sessionId);
    await expect(listMailboxes(context, sessionId)).rejects.toMatchObject({ status: 401 });
    await expect(listMailboxes(context, 'nope')).rejects.toMatchObject({ status: 401 });
  });

  it('reports responses without problem details and unexpected failures', async () => {
    const plain = await setup(() => new Response('oops', { status: 500 }));
    await expect(listMailboxes(plain.context, plain.sessionId)).rejects.toMatchObject({
      status: 500,
      code: 'error',
    });
    const titled = await setup(() => Response.json({ title: 'Bad' }, { status: 400 }));
    await expect(listMailboxes(titled.context, titled.sessionId)).rejects.toMatchObject({ message: 'Bad' });
    const broken = await setup(() => new Response(null, { status: 200 }));
    broken.context.sessions.accessToken = () => Promise.reject(new Error('valkey down'));
    await expect(listMailboxes(broken.context, broken.sessionId)).rejects.toThrow('valkey down');
  });
});

describe('configuration', () => {
  const environment = {
    PUBLIC_URL: 'https://konto.example.com',
    HOME_ISSUER: 'https://home.example.com',
    HOME_ACCOUNT_URL: 'https://home.example.com/account',
    CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
    WEBMAIL_URL: 'https://mail.example.com',
    MAIL_DOMAINS: 'Example.com, example.net,',
    VALKEY_URL: 'redis://127.0.0.1:16379',
    SESSION_KEY: KEY.toString('base64'),
  };

  it('validates the environment and lists the offered domains', () => {
    expect(CenterConfigSchema.parse(environment)).toMatchObject({
      MAIL_DOMAINS: ['example.com', 'example.net'],
      OIDC_CLIENT_ID: 'nexus-mail-account-center',
    });
    expect(centerConfig(environment as unknown as NodeJS.ProcessEnv).PUBLIC_URL).toBe(
      'https://konto.example.com',
    );
    expect(centerConfig({} as NodeJS.ProcessEnv).PUBLIC_URL).toBe('https://konto.example.com');
    expect(CenterConfigSchema.safeParse({ ...environment, SESSION_KEY: 'short' }).success).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
