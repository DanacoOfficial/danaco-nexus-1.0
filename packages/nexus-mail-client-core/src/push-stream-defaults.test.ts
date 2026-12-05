// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/push-stream-defaults.test.ts
// Responsibility:   Implements push-stream-defaults.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ subscribe: vi.fn<(client: unknown, options: { onClose: () => void }) => Promise<() => void>>() }));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  subscribe: mocks.subscribe,
}));

const { startPushStream } = await import('./push-stream.js');

const options = () => ({ types: ['Email'] as never, onChange: vi.fn(), onConnection: vi.fn() });

afterEach(() => {
  vi.useRealTimers();
  mocks.subscribe.mockReset();
});

describe('push stream with its own clock and subscription', () => {
  it('opens the stream of the client, reports the connection and opens it again after a pause when it ends', async () => {
    vi.useFakeTimers();
    const closers: (() => void)[] = [];
    mocks.subscribe.mockImplementation((_client, request) => {
      closers.push(request.onClose);
      return Promise.resolve(vi.fn());
    });
    const events = options();
    const stop = startPushStream({} as never, events);
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.subscribe).toHaveBeenCalledTimes(1);
    expect(events.onConnection).toHaveBeenLastCalledWith(true);
    closers[0]!();
    await vi.advanceTimersByTimeAsync(0);
    expect(events.onConnection).toHaveBeenLastCalledWith(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    stop();
  });

  it('tries again when the stream cannot be opened, and stops for good when asked', async () => {
    vi.useFakeTimers();
    mocks.subscribe.mockRejectedValueOnce(new Error('down')).mockResolvedValue(vi.fn());
    const events = options();
    const stop = startPushStream({} as never, events);
    await vi.advanceTimersByTimeAsync(0);
    expect(events.onConnection).toHaveBeenCalledWith(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
  });

  it('closes a stream that opens after it was stopped', async () => {
    vi.useFakeTimers();
    const closeStream = vi.fn();
    let open: (stop: () => void) => void = () => undefined;
    mocks.subscribe.mockReturnValue(
      new Promise<() => void>((resolve) => {
        open = resolve;
      }),
    );
    const stop = startPushStream({} as never, options());
    stop();
    open(closeStream);
    await vi.advanceTimersByTimeAsync(0);
    expect(closeStream).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
