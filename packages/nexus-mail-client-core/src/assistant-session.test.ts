// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-session.test.ts
// Responsibility:   Implements assistant-session.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { AssistantEvent } from './assistant.js';
import { actionCard, AssistantSession, type AssistantHost } from './assistant-session.js';

function host(overrides: Partial<AssistantHost> = {}): AssistantHost {
  return {
    searchMailbox: vi.fn(() => Promise.resolve([])),
    unread: vi.fn(() => Promise.resolve([])),
    calendar: null,
    categories: [{ id: 'praca', name: 'Praca' }],
    timeZone: 'Europe/Warsaw',
    now: () => new Date('2026-10-12T08:00:00Z'),
    addEvent: vi.fn(() => Promise.resolve()),
    addTask: vi.fn(() => Promise.resolve()),
    reschedule: vi.fn(() => Promise.resolve()),
    categorize: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

describe('AssistantSession', () => {
  it('collects the streamed answer and the proposals, and sends the time and zone with the request', async () => {
    const run = vi.fn((_request: unknown, onEvent: (event: AssistantEvent) => void) => {
      onEvent({ type: 'text', text: 'Cześć' });
      onEvent({
        type: 'actions',
        actions: [{ type: 'create_task', title: 'Zadzwonić', requiresConfirmation: true }],
      });
      onEvent({ type: 'done', reason: 'stop', text: 'Cześć!' });
      return Promise.resolve();
    });
    const session = new AssistantSession(run, host());
    await session.start({ task: 'summarize', messages: [] });
    expect(run.mock.calls[0]?.[0]).toMatchObject({
      task: 'summarize',
      timeZone: 'Europe/Warsaw',
      now: '2026-10-12T08:00:00.000Z',
    });
    expect(session.snapshot()).toMatchObject({ status: 'done', text: 'Cześć!', done: [] });
    expect(session.snapshot().actions).toHaveLength(1);
  });

  it('gathers the material of a task before asking and shows why a failure happened', async () => {
    const run = vi.fn(() => Promise.reject(new Error('boom')));
    const session = new AssistantSession(run, host());
    await session.start({ task: 'digest' }, () => Promise.resolve({ messages: [] }));
    expect(session.snapshot().status).toBe('failed');
    expect(session.snapshot().failure).not.toBeNull();
  });

  it('carries out a proposal only when it is confirmed, and says when the change was refused', async () => {
    const session = new AssistantSession(() => Promise.resolve(), host());
    const work = vi.fn(() => Promise.resolve());
    await session.confirm(0, work);
    expect(work).toHaveBeenCalledTimes(1);
    expect(session.snapshot().done).toEqual([0]);
    await session.confirm(1, () => Promise.reject(new Error('refused')));
    expect(session.snapshot()).toMatchObject({ done: [0], problem: true });
  });
});

describe('actionCard', () => {
  const t = (key: string) => key;
  it('turns a task proposal into a card whose button adds the task', async () => {
    const assistant = host();
    const card = actionCard(
      { type: 'create_task', title: 'Zadzwonić', due: '2026-10-13T09:00:00', requiresConfirmation: true },
      { t, host: assistant, last: null, events: [], onDraft: vi.fn() },
    );
    expect(card.body).toBe('Zadzwonić — 2026-10-13 09:00');
    await card.work();
    expect(assistant.addTask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Zadzwonić' }));
  });

  it('warns about recipients outside the conversation in a proposed reply', () => {
    const card = actionCard(
      {
        type: 'draft_reply',
        to: ['a@x.pl'],
        subject: 'Re: T',
        body: 'Dzień dobry',
        requiresConfirmation: true,
        unknownRecipients: ['b@y.pl'],
      },
      { t, host: host(), last: null, events: [], onDraft: vi.fn() },
    );
    expect(card.warning).toContain('b@y.pl');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
