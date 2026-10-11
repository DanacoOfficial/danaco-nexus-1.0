import { describe, expect, it, vi } from 'vitest';
import { type UpdateStatus, UpdateService } from './updates.js';

function setup(found: { version: string; downloadAndInstall: () => Promise<void> } | null | Error) {
  const ports = {
    check: vi.fn(() => (found instanceof Error ? Promise.reject(found) : Promise.resolve(found))),
    relaunch: vi.fn(() => Promise.resolve()),
  };
  const service = new UpdateService(ports);
  const seen: UpdateStatus[] = [];
  service.subscribe((status) => seen.push(status));
  return { ports, service, seen };
}

describe('UpdateService', () => {
  it('reports that nothing newer exists', async () => {
    const { service, seen } = setup(null);
    await service.check();
    expect(seen.map((status) => status.kind)).toEqual(['checking', 'up-to-date']);
    await service.install();
    expect(service.status.kind).toBe('up-to-date');
  });

  it('installs a found update and restarts', async () => {
    const install = vi.fn(() => Promise.resolve());
    const { service, ports, seen } = setup({ version: '0.2.0', downloadAndInstall: install });
    await service.check();
    expect(service.status).toEqual({ kind: 'available', version: '0.2.0' });
    await service.install();
    expect(install).toHaveBeenCalled();
    expect(ports.relaunch).toHaveBeenCalled();
    expect(seen.map((status) => status.kind)).toEqual(['checking', 'available', 'installing']);
  });

  it('reports a failed check and a failed installation', async () => {
    const failing = setup(new Error('offline'));
    await failing.service.check();
    expect(failing.service.status.kind).toBe('failed');
    const broken = setup({
      version: '0.2.0',
      downloadAndInstall: () => Promise.reject(new Error('signature')),
    });
    await broken.service.check();
    await broken.service.install();
    expect(broken.service.status.kind).toBe('failed');
    expect(broken.ports.relaunch).not.toHaveBeenCalled();
  });

  it('stops notifying a listener that unsubscribed', async () => {
    const { service } = setup(null);
    const quiet: UpdateStatus[] = [];
    service.subscribe((status) => quiet.push(status))();
    await service.check();
    expect(quiet).toEqual([]);
  });
});
