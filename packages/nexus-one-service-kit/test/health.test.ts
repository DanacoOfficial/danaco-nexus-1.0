// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/health.test.ts
// Responsibility:   Implements health.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { DomainError, HealthController } from '../src/index';

describe('HealthController', () => {
  it('fails readiness when a check fails and lists every check', async () => {
    const controller = new HealthController({
      database: async () => undefined,
      cache: async () => {
        throw new Error('down');
      },
    });
    expect(controller.live()).toEqual({ status: 'ok' });
    await expect(controller.ready()).rejects.toBeInstanceOf(DomainError);
    await controller.ready().catch((error: DomainError) => {
      expect(error.status).toBe(503);
      expect(error.extensions).toEqual({ checks: { database: 'ok', cache: 'failed' } });
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
