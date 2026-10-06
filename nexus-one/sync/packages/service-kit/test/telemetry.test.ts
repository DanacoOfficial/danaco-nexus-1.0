import { afterEach, describe, expect, it } from 'vitest';
import { startTelemetry } from '../src/telemetry';

describe('startTelemetry', () => {
  const original = process.env.OTEL_RESOURCE_ATTRIBUTES;
  afterEach(() => {
    process.env.OTEL_RESOURCE_ATTRIBUTES = original;
  });

  it('is disabled without an OTLP endpoint', () => {
    expect(startTelemetry('account', undefined, 'eu-central-1')).toBeUndefined();
  });

  it('starts the SDK and tags the region', { timeout: 30_000 }, async () => {
    process.env.OTEL_RESOURCE_ATTRIBUTES = 'deployment.environment=test';
    const sdk = startTelemetry('account', 'http://127.0.0.1:4318', 'eu-central-1');
    expect(sdk).toBeDefined();
    expect(process.env.OTEL_RESOURCE_ATTRIBUTES).toBe(
      'deployment.environment=test,cloud.region=eu-central-1',
    );
    await sdk!.shutdown();
  });

  it('adds the region when no attributes were set', async () => {
    delete process.env.OTEL_RESOURCE_ATTRIBUTES;
    const sdk = startTelemetry('account', 'http://127.0.0.1:4318', 'eu-west-1');
    expect(process.env.OTEL_RESOURCE_ATTRIBUTES).toBe('cloud.region=eu-west-1');
    await sdk!.shutdown();
  });
});
