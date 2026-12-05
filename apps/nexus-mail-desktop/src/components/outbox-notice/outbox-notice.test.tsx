// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/outbox-notice/outbox-notice.test.tsx
// Responsibility:   Implements outbox-notice.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { MessageOutbox } from '@nexus-mail/client-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { button, cleanup, click, has, render, settle, t } from '../../test-support/dom.js';
import { OutboxNotice } from './outbox-notice.js';

const entry = (id: string, subject: string, failure: string | null) => ({ id, failure, payload: { fields: { subject } } });

function outboxOf(lists: ReturnType<typeof entry>[][]) {
  let call = 0;
  return {
    refused: vi.fn(() => Promise.resolve(lists[Math.min(call++, lists.length - 1)] ?? [])),
    retry: vi.fn((_id: string) => Promise.resolve()),
    drop: vi.fn((_id: string) => Promise.resolve()),
  };
}

afterEach(async () => {
  await cleanup();
});

describe('refused messages', () => {
  it('shows nothing when no message was refused', async () => {
    const container = await render(<OutboxNotice outbox={outboxOf([[]]) as unknown as MessageOutbox} revision={0} onRetry={vi.fn()} />);
    await settle();
    expect(container.textContent).toBe('');
  });

  it('lists each refused message with its subject and the reason, or without one', async () => {
    const outbox = outboxOf([[entry('a', 'Umowa', 'too large'), entry('b', 'Plan', null)]]);
    await render(<OutboxNotice outbox={outbox as unknown as MessageOutbox} revision={0} onRetry={vi.fn()} />);
    await settle();
    expect(has(t('offline.refused', { subject: 'Umowa', reason: 'too large' }))).toBe(true);
    expect(has(t('offline.refused', { subject: 'Plan', reason: '' }).trim())).toBe(true);
    expect(document.querySelector('ul')?.getAttribute('aria-label')).toBe(t('offline.waiting', { count: 2 }));
    expect(document.querySelectorAll('[role="alert"]')).toHaveLength(2);
  });

  it('retries a message, asks for a round of synchronisation and reads the list again', async () => {
    const outbox = outboxOf([[entry('a', 'Umowa', 'x')], []]);
    const onRetry = vi.fn();
    await render(<OutboxNotice outbox={outbox as unknown as MessageOutbox} revision={0} onRetry={onRetry} />);
    await settle();
    await click(button(t('offline.retry')));
    await settle();
    expect(outbox.retry).toHaveBeenCalledWith('a');
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(outbox.refused).toHaveBeenCalledTimes(2);
    expect(has(/Umowa/)).toBe(false);
  });

  it('discards a message without asking for a round', async () => {
    const outbox = outboxOf([[entry('a', 'Umowa', 'x')], []]);
    const onRetry = vi.fn();
    await render(<OutboxNotice outbox={outbox as unknown as MessageOutbox} revision={0} onRetry={onRetry} />);
    await settle();
    await click(button(t('offline.discard')));
    await settle();
    expect(outbox.drop).toHaveBeenCalledWith('a');
    expect(onRetry).not.toHaveBeenCalled();
    expect(has(/Umowa/)).toBe(false);
  });

  it('reads the list again when the mailbox changed, and ignores an answer that arrives after the screen was removed', async () => {
    let finish: (value: ReturnType<typeof entry>[]) => void = () => undefined;
    const outbox = {
      refused: vi.fn(
        () =>
          new Promise<ReturnType<typeof entry>[]>((resolve) => {
            finish = resolve;
          }),
      ),
      retry: vi.fn(),
      drop: vi.fn(),
    };
    await render(<OutboxNotice outbox={outbox as unknown as MessageOutbox} revision={0} onRetry={vi.fn()} />);
    await cleanup();
    finish([entry('a', 'Spóźnione', null)]);
    await settle();
    expect(has(/Spóźnione/)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
