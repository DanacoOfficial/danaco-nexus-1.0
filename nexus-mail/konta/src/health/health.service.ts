import { Injectable } from '@nestjs/common';

export type ReadinessCheck = () => Promise<boolean>;

/** Collects readiness probes of the service dependencies (database, cache). */
@Injectable()
export class HealthService {
  private readonly checks = new Map<string, ReadinessCheck>();

  register(name: string, check: ReadinessCheck): void {
    this.checks.set(name, check);
  }

  async readiness(): Promise<{ status: 'ok' | 'degraded'; checks: Record<string, boolean> }> {
    const results: Record<string, boolean> = {};
    for (const [name, check] of this.checks) {
      results[name] = await check().catch(() => false);
    }
    return { status: Object.values(results).every(Boolean) ? 'ok' : 'degraded', checks: results };
  }
}
