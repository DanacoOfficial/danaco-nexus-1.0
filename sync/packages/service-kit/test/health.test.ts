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
