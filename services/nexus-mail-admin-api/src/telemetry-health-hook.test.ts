// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/telemetry-health-hook.test.ts
// Responsibility:   Implements telemetry-health-hook.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';

interface HttpOptions {
  ignoreIncomingRequestHook?: (request: { url?: string }) => boolean;
}

const captured = vi.hoisted(() => ({
  http: undefined as HttpOptions | undefined,
  sdk: undefined as { instrumentations?: unknown[] } | undefined,
}));

vi.mock('@opentelemetry/sdk-node', () => ({
  NodeSDK: vi.fn(function (this: object, config: { instrumentations?: unknown[] }) {
    captured.sdk = config;
  }),
}));
vi.mock('@opentelemetry/exporter-trace-otlp-http', () => ({ OTLPTraceExporter: vi.fn() }));
vi.mock('@opentelemetry/instrumentation-http', () => ({
  HttpInstrumentation: vi.fn(function (this: object, options: HttpOptions) {
    captured.http = options;
  }),
}));
vi.mock('@opentelemetry/instrumentation-express', () => ({ ExpressInstrumentation: vi.fn() }));
vi.mock('@opentelemetry/instrumentation-pg', () => ({ PgInstrumentation: vi.fn() }));

describe('telemetry instrumentations', () => {
  it('keeps health probes out of the traces and traces every other request', async () => {
    const { loadSdk } = await import('./telemetry.js');
    await loadSdk();
    const ignore = captured.http?.ignoreIncomingRequestHook;
    expect(ignore).toBeTypeOf('function');
    expect(ignore?.({ url: '/health' })).toBe(true);
    expect(ignore?.({ url: '/health/live' })).toBe(true);
    expect(ignore?.({ url: '/v1/me' })).toBe(false);
    expect(ignore?.({})).toBe(false);
    expect(captured.sdk?.instrumentations).toHaveLength(3);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
