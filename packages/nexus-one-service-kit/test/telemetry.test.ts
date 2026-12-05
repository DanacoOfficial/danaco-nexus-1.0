// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/telemetry.test.ts
// Responsibility:   Implements telemetry.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
