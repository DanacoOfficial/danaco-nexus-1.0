// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/message-reader.test.ts
// Responsibility:   Implements message-reader.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Email, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { MessageReader } from './message-reader';
import { email } from './test-support/fake-mail';

function replica(initial: Email[] = []) {
  const bodies = new Map<string, Email>();
  return {
    bodies,
    cacheBody: vi.fn((message: Email) => {
      bodies.set(message.id, message);
      return Promise.resolve();
    }),
    cachedBody: vi.fn((id: string) => Promise.resolve(bodies.get(id))),
    localEmails: vi.fn(() => Promise.resolve(initial)),
  };
}

const down = () => Promise.reject(new JmapNetworkError(new TypeError('down')));

describe('message reader', () => {
  it('reads a message from the server and keeps it for later', async () => {
    const message = email('a', 'inbox');
    const store = replica();
    const reader = new MessageReader(
      { emails: () => Promise.resolve({ list: [message] }) as never, conversation: vi.fn() },
      store,
    );
    expect(await reader.email('a')).toEqual({ value: message, offline: false });
    expect(store.bodies.get('a')).toBe(message);
    const missing = new MessageReader(
      { emails: () => Promise.resolve({ list: [] }) as never, conversation: vi.fn() },
      store,
    );
    expect(await missing.email('x')).toEqual({ value: null, offline: false });
  });

  it('reads the kept copy when the server cannot be reached, and refuses other failures', async () => {
    const message = email('a', 'inbox');
    const store = replica();
    store.bodies.set('a', message);
    const reader = new MessageReader({ emails: down as never, conversation: vi.fn() }, store);
    expect(await reader.email('a')).toEqual({ value: message, offline: true });
    expect(await reader.email('unknown')).toEqual({ value: null, offline: true });
    const failing = new MessageReader(
      { emails: (() => Promise.reject(new Error('boom'))) as never, conversation: vi.fn() },
      store,
    );
    await expect(failing.email('a')).rejects.toThrow('boom');
  });

  it('reads a conversation from the server and keeps every message', async () => {
    const thread = [email('a', 'inbox', { threadId: 't' }), email('b', 'inbox', { threadId: 't' })];
    const store = replica();
    const reader = new MessageReader({ emails: vi.fn(), conversation: () => Promise.resolve(thread) }, store);
    expect(await reader.conversation('t')).toEqual({ value: thread, offline: false });
    expect([...store.bodies.keys()]).toEqual(['a', 'b']);
  });

  it('builds a conversation from the local copy offline: opened messages in full, the others by preview', async () => {
    const opened = email('b', 'inbox', {
      threadId: 't',
      receivedAt: '2026-09-30T10:00:00Z',
      subject: 'Otwarta',
    });
    const store = replica([
      email('a', 'inbox', { threadId: 't', receivedAt: '2026-09-30T09:00:00Z', subject: 'Tylko lista' }),
      opened,
      email('x', 'inbox', { threadId: 'other' }),
    ]);
    store.bodies.set('b', opened);
    const reader = new MessageReader({ emails: vi.fn(), conversation: down as never }, store);
    const result = await reader.conversation('t');
    expect(result.offline).toBe(true);
    expect(result.value.map((message) => message.id)).toEqual(['a', 'b']);
    expect(result.value[0]).toMatchObject({ textBody: [], htmlBody: [], bodyValues: {}, attachments: [] });
    expect(result.value[1]).toBe(opened);
    const failing = new MessageReader(
      { emails: vi.fn(), conversation: (() => Promise.reject(new Error('boom'))) as never },
      store,
    );
    await expect(failing.conversation('t')).rejects.toThrow('boom');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
