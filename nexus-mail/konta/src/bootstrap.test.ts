import { afterEach, describe, expect, it, vi } from 'vitest';
import { scheduleDeletionSweep } from './bootstrap.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('deletion sweep', () => {
  it('runs the job on every tick and survives a failing run', async () => {
    vi.useFakeTimers();
    const runs: number[] = [];
    const privacy = {
      processDueDeletions: () => {
        runs.push(runs.length);
        return runs.length === 1
          ? Promise.reject(new Error('control plane down'))
          : Promise.resolve({ deleted: 0, failed: 0 });
      },
    };
    const timer = scheduleDeletionSweep(privacy, 1000);
    await vi.advanceTimersByTimeAsync(2500);
    clearInterval(timer);
    expect(runs).toHaveLength(2);
  });
});
