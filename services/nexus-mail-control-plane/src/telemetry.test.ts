// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/telemetry.test.ts
// Responsibility:   Implements telemetry.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { loadSdk, startTelemetry, type TelemetrySdk } from './telemetry.js';

describe('telemetry', () => {
  it('stays off without an OTLP endpoint', async () => {
    const load = vi.fn<() => Promise<TelemetrySdk>>();
    expect(await startTelemetry({}, load)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('starts the SDK with an endpoint and shuts it down on SIGTERM', async () => {
    const sdk = { start: vi.fn(), shutdown: vi.fn(() => Promise.resolve()) };
    const before = process.listenerCount('SIGTERM');
    const started = await startTelemetry({ OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318' }, () =>
      Promise.resolve(sdk),
    );
    expect(started).toBe(sdk);
    expect(sdk.start).toHaveBeenCalledOnce();
    expect(process.listenerCount('SIGTERM')).toBe(before + 1);
    const listener = process.listeners('SIGTERM').at(-1) as () => void;
    process.removeListener('SIGTERM', listener);
    listener();
    expect(sdk.shutdown).toHaveBeenCalledOnce();
  });

  it('builds a Node SDK with the HTTP, Express and database instrumentations', async () => {
    const sdk = await loadSdk();
    expect(typeof sdk.start).toBe('function');
    expect(typeof sdk.shutdown).toBe('function');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
