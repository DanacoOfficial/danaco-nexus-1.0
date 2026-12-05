// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/push-stream.ts
// Responsibility:   Implements push-stream.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type JmapClient,
  type PushOptions,
  reconnectDelay,
  type StateChange,
  subscribe,
} from '@nexus-mail/jmap-client';

export interface PushStreamOptions {
  types: PushOptions['types'];
  onChange: (change: StateChange) => void;
  /** False while the stream is down and being re-established. */
  onConnection: (connected: boolean) => void;
}

export interface PushStreamDependencies {
  subscribe?: typeof subscribe;
  sleep?: (milliseconds: number) => Promise<void>;
  random?: () => number;
}

/**
 * Keeps a JMAP push stream open for as long as the app runs: when it ends or cannot be opened, it is
 * opened again after a growing, randomised pause. Returns a function that stops it for good.
 */
export function startPushStream(
  client: JmapClient,
  options: PushStreamOptions,
  dependencies: PushStreamDependencies = {},
): () => void {
  const open = dependencies.subscribe ?? subscribe;
  const sleep =
    dependencies.sleep ??
    ((milliseconds) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  const random = dependencies.random ?? Math.random;
  let stopped = false;
  const isStopped = () => stopped;
  let close: (() => void) | null = null;

  const run = async () => {
    let attempt = 0;
    while (!stopped) {
      const ended = new Promise<void>((resolve) => {
        open(client, {
          types: options.types,
          onStateChange: options.onChange,
          onClose: () => {
            resolve();
          },
        })
          .then((stop) => {
            close = stop;
            options.onConnection(true);
            attempt = 0;
            if (stopped) stop();
          })
          .catch(() => {
            resolve();
          });
      });
      await ended;
      close = null;
      if (isStopped()) return;
      options.onConnection(false);
      attempt += 1;
      await sleep(reconnectDelay(attempt, random));
    }
  };
  void run();

  return () => {
    stopped = true;
    close?.();
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
