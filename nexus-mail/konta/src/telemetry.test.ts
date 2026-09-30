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
