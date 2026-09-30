import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('health', () => {
  it('resolves the controller through Nest dependency injection', async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();
    const controller = module.get(HealthController);
    const service = module.get(HealthService);
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(await controller.ready()).toEqual({ status: 'ok', checks: {} });
    service.register('db', () => Promise.resolve(true));
    service.register('cache', () => Promise.reject(new Error('down')));
    expect(await controller.ready()).toEqual({ status: 'degraded', checks: { db: true, cache: false } });
  });
});
