// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/push-stream.test.ts
// Responsibility:   Implements push-stream.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { JmapClient, PushOptions, StateChange } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { startPushStream } from './push-stream.js';

const client = {} as JmapClient;

describe('startPushStream', () => {
  it('forwards state changes and reports the connection', async () => {
    const changes: StateChange[] = [];
    const connection: boolean[] = [];
    let handlers: PushOptions | undefined;
    const stop = vi.fn();
    const subscribeStub = vi.fn((_client: JmapClient, options: PushOptions) => {
      handlers = options;
      return Promise.resolve(stop);
    });
    const stopStream = startPushStream(
      client,
      {
        types: ['Email'],
        onChange: (change) => changes.push(change),
        onConnection: (value) => connection.push(value),
      },
      { subscribe: subscribeStub as never, sleep: () => new Promise(() => undefined) },
    );
    await vi.waitFor(() => {
      expect(connection).toEqual([true]);
    });
    handlers?.onStateChange({ '@type': 'StateChange', changed: { a: { Email: 's2' } } });
    expect(changes).toHaveLength(1);
    expect(subscribeStub.mock.calls[0]?.[1].types).toEqual(['Email']);
    stopStream();
    expect(stop).toHaveBeenCalled();
  });

  it('reconnects after the stream ended and after a failed attempt', async () => {
    const connection: boolean[] = [];
    const sleeps: number[] = [];
    let call = 0;
    let finish: (() => void) | undefined;
    const subscribeStub = vi.fn((_client: JmapClient, options: PushOptions) => {
      call += 1;
      if (call === 1) return Promise.reject(new Error('refused'));
      if (call === 2) {
        finish = () => options.onClose?.(null);
        return Promise.resolve(() => undefined);
      }
      return Promise.resolve(() => undefined);
    });
    const stopStream = startPushStream(
      client,
      { types: '*', onChange: () => undefined, onConnection: (value) => connection.push(value) },
      {
        subscribe: subscribeStub as never,
        sleep: (ms) => {
          sleeps.push(ms);
          return Promise.resolve();
        },
        random: () => 0.5,
      },
    );
    await vi.waitFor(() => {
      expect(connection).toEqual([false, true]);
    });
    finish?.();
    await vi.waitFor(() => {
      expect(subscribeStub).toHaveBeenCalledTimes(3);
    });
    expect(connection.slice(0, 3)).toEqual([false, true, false]);
    expect(sleeps[0]).toBe(Math.floor(0.5 * 2000));
    stopStream();
  });

  it('closes a stream that opened after it was stopped', async () => {
    const stop = vi.fn();
    let resolveOpen: (value: () => void) => void = () => undefined;
    const subscribeStub = vi.fn(
      () =>
        new Promise<() => void>((resolve) => {
          resolveOpen = resolve;
        }),
    );
    const stopStream = startPushStream(
      client,
      { types: ['Email'], onChange: () => undefined, onConnection: () => undefined },
      { subscribe: subscribeStub as never },
    );
    stopStream();
    resolveOpen(stop);
    await vi.waitFor(() => {
      expect(stop).toHaveBeenCalled();
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
