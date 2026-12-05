// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-session-actions.test.ts
// Responsibility:   Implements assistant-session-actions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { AssistantEvent } from './assistant.js';
import { actionCard, type ActionContext, AssistantSession, type AssistantHost } from './assistant-session.js';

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

describe('running a task', () => {
  it('keeps the streamed text when the closing event has none, and ends a run that sent no closing event', async () => {
    const emit = (events: AssistantEvent[]) => (_request: unknown, onEvent: (event: AssistantEvent) => void) => {
      for (const event of events) onEvent(event);
      return Promise.resolve();
    };
    const closed = new AssistantSession(emit([{ type: 'text', text: 'Część ' }, { type: 'text', text: 'druga' }, { type: 'done', reason: 'stop', text: '' }]), host());
    await closed.start({ task: 'summarize', messages: [] });
    expect(closed.snapshot()).toMatchObject({ status: 'done', text: 'Część druga' });
    const silent = new AssistantSession(emit([{ type: 'text', text: 'tylko tekst' }]), host());
    await silent.start({ task: 'summarize', messages: [] });
    expect(silent.snapshot()).toMatchObject({ status: 'done', text: 'tylko tekst' });
  });

  it('reports a failure of gathering the material before anything is asked', async () => {
    const run = vi.fn(() => Promise.resolve());
    const session = new AssistantSession(run, host());
    await session.start({ task: 'digest' }, () => Promise.reject(new Error('mailbox down')));
    expect(session.snapshot()).toMatchObject({ status: 'failed', failure: { key: 'errors.generic' } });
    expect(run).not.toHaveBeenCalled();
  });

  it('adds the gathered material to the request', async () => {
    const run = vi.fn((_request: unknown) => Promise.resolve());
    const session = new AssistantSession(run, host());
    await session.start({ task: 'digest' }, () => Promise.resolve({ messages: [] }));
    expect(run.mock.calls[0]![0]).toMatchObject({ task: 'digest', messages: [], timeZone: 'Europe/Warsaw' });
  });

  it('stops a running task and aborts the previous one when a new one starts', async () => {
    const signals: AbortSignal[] = [];
    const releases: (() => void)[] = [];
    const run = vi.fn((_request: unknown, _onEvent: unknown, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<void>((resolve) => {
        releases.push(resolve);
      });
    });
    const release = () => {
      for (const resolve of releases) resolve();
    };
    const session = new AssistantSession(run, host());
    const first = session.start({ task: 'summarize', messages: [] });
    expect(session.snapshot().status).toBe('running');
    session.stop();
    expect(session.snapshot().status).toBe('idle');
    expect(signals[0]?.aborted).toBe(true);
    release();
    await first;
    expect(session.snapshot().status).toBe('idle');

    const second = session.start({ task: 'summarize', messages: [] });
    const third = session.start({ task: 'summarize', messages: [] });
    expect(signals[1]?.aborted).toBe(true);
    release();
    await Promise.all([second, third]);
    session.stop();
    expect(session.snapshot().status).toBe('done');
  });

  it('does not report the failure of a run the person stopped', async () => {
    let fail: (error: Error) => void = () => undefined;
    const session = new AssistantSession(
      () =>
        new Promise<void>((_resolve, reject) => {
          fail = reject;
        }),
      host(),
    );
    const running = session.start({ task: 'summarize', messages: [] });
    session.stop();
    fail(new Error('aborted'));
    await running;
    expect(session.snapshot()).toMatchObject({ status: 'idle', failure: null });
  });
});

describe('proposals as cards', () => {
  const t = (key: string) => key;
  const context = (over: Partial<ActionContext> = {}): ActionContext => ({
    t: t as ActionContext['t'],
    host: host(),
    last: { id: 'm1', subject: 'Plan', replyTo: 'anna@example.pl' },
    events: [],
    onDraft: vi.fn(),
    ...over,
  });

  it('opens a proposed reply in the editor, with no warning when all recipients are known', () => {
    const ctx = context();
    const card = actionCard({ type: 'draft_reply', to: ['a@x.pl', 'b@x.pl'], subject: 'Re: T', body: 'Treść', requiresConfirmation: true } as never, ctx);
    expect(card.body).toBe('mail.to: a@x.pl, b@x.pl\nTreść');
    expect(card).not.toHaveProperty('warning');
    void card.work();
    expect(ctx.onDraft).toHaveBeenCalledWith({ to: ['a@x.pl', 'b@x.pl'], subject: 'Re: T', text: 'Treść' });
  });

  it('turns a quick reply into a draft to the sender of the last message, or to nobody', () => {
    const ctx = context();
    void actionCard({ type: 'quick_reply', text: 'Dzięki', requiresConfirmation: true } as never, ctx).work();
    expect(ctx.onDraft).toHaveBeenCalledWith({ to: ['anna@example.pl'], subject: 'Re: Plan', text: 'Dzięki' });
    const noReplyTo = context({ last: { id: 'm1', subject: null, replyTo: null } });
    void actionCard({ type: 'quick_reply', text: 'Dzięki', requiresConfirmation: true } as never, noReplyTo).work();
    expect(noReplyTo.onDraft).toHaveBeenCalledWith({ to: [], subject: 'Re: ', text: 'Dzięki' });
    const nothing = context({ last: null });
    void actionCard({ type: 'quick_reply', text: 'Dzięki', requiresConfirmation: true } as never, nothing).work();
    expect(nothing.onDraft).not.toHaveBeenCalled();
  });

  it('adds an event, a task without a date and a reminder through the host', async () => {
    const ctx = context();
    const event = actionCard({ type: 'create_event', title: 'Spotkanie', start: '2026-10-13T09:00:00', durationMinutes: 30, requiresConfirmation: true } as never, ctx);
    expect(event.body).toBe('Spotkanie — 2026-10-13 09:00 (30 min)');
    await event.work();
    expect(ctx.host.addEvent).toHaveBeenCalledWith(expect.objectContaining({ title: 'Spotkanie' }));
    const task = actionCard({ type: 'create_task', title: 'Zadzwonić', requiresConfirmation: true } as never, ctx);
    expect(task.body).toBe('Zadzwonić');
    const reminder = actionCard({ type: 'set_reminder', title: 'Lek', at: '2026-10-13T07:30:00', requiresConfirmation: true } as never, ctx);
    expect(reminder.body).toBe('Lek — 2026-10-13 07:30');
    await reminder.work();
    expect(ctx.host.addTask).toHaveBeenCalledWith({ title: 'Lek', due: '2026-10-13T07:30:00' });
  });

  it('applies a category to the last message, naming the category or showing its identifier', async () => {
    const ctx = context();
    const known = actionCard({ type: 'classify', category: 'praca', priority: 'high', requiresConfirmation: true } as never, ctx);
    expect(known.body).toBe('Praca · high');
    await known.work();
    expect(ctx.host.categorize).toHaveBeenCalledWith('m1', 'praca');
    const unknown = actionCard({ type: 'classify', category: 'inne', requiresConfirmation: true } as never, context({ last: null }));
    expect(unknown.body).toBe('inne');
    await expect(unknown.work()).resolves.toBeUndefined();
  });

  it('moves an event, showing where it was when the event is known', async () => {
    const ctx = context({ events: [{ id: 'e1', title: 'Spotkanie', start: '2026-10-13T09:00:00' } as never] });
    const known = actionCard({ type: 'reschedule_event', eventId: 'e1', start: '2026-10-14T10:00:00', durationMinutes: 60, requiresConfirmation: true } as never, ctx);
    expect(known.body).toBe('Spotkanie: 2026-10-13 09:00 → 2026-10-14 10:00');
    await known.work();
    expect(ctx.host.reschedule).toHaveBeenCalled();
    const unknown = actionCard({ type: 'reschedule_event', eventId: 'e9', start: '2026-10-14T10:00:00', durationMinutes: 60, requiresConfirmation: true } as never, context());
    expect(unknown.body).toBe('e9: 2026-10-14 10:00');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
