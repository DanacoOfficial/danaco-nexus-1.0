// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/server-proxy.test.ts
// Responsibility:   Implements server-proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { SignedOutError } from './errors.js';
import { ProxyRefusedError, ServerProxy } from './server-proxy.js';

const proxy = (answer: Response, token: string | null = 'home-token') => {
  const calls: { url: string; authorization: string | undefined }[] = [];
  const server = new ServerProxy({
    url: 'https://mail.example.com/v1/me/proxy/',
    token: () => Promise.resolve(token),
    fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        authorization: (init?.headers as Record<string, string> | undefined)?.['authorization'],
      });
      return Promise.resolve(answer);
    }) as typeof fetch,
  });
  return { server, calls };
};

describe('the server as go-between for images and calendars', () => {
  it('asks for an image with the Home token and returns its type and bytes', async () => {
    const { server, calls } = proxy(new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png; x=1' } }));
    const image = await server.image('https://cdn.example.com/a b.png');
    expect(calls[0]).toEqual({
      url: 'https://mail.example.com/v1/me/proxy/image?url=https%3A%2F%2Fcdn.example.com%2Fa%20b.png',
      authorization: 'Bearer home-token',
    });
    expect(image).toEqual({ type: 'image/png', bytes: new Uint8Array([1, 2]) });
  });

  it('reads a calendar as text and reports a refusal or a lost sign-in', async () => {
    expect(await proxy(new Response('BEGIN:VCALENDAR')).server.calendarFeed('webcal://x/y.ics')).toBe('BEGIN:VCALENDAR');
    await expect(proxy(new Response('', { status: 403 })).server.calendarFeed('https://x')).rejects.toBeInstanceOf(ProxyRefusedError);
    await expect(proxy(new Response('', { status: 401 })).server.image('https://x')).rejects.toBeInstanceOf(SignedOutError);
    await expect(proxy(new Response(''), null).server.image('https://x')).rejects.toBeInstanceOf(SignedOutError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
