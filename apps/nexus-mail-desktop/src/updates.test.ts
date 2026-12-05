// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/updates.test.ts
// Responsibility:   Implements updates.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { classifyUpdateError, type UpdateStatus, UpdateService } from './updates.js';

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

  it('switches checking off when the update server answers 404 and does not ask again', async () => {
    const { service, ports } = setup(new Error('Could not fetch a valid release JSON from the remote'));
    await service.check();
    expect(service.status).toEqual({ kind: 'unavailable', reason: 'not-served' });
    await service.check();
    expect(ports.check).toHaveBeenCalledTimes(1);
  });

  it('switches checking off when the build has no signing key', async () => {
    const { service } = setup(new Error('the public key is not a valid minisign key'));
    await service.check();
    expect(service.status).toEqual({ kind: 'unavailable', reason: 'no-key' });
  });

  it('tells the two reasons from an ordinary failure', () => {
    expect(classifyUpdateError('request failed with status code 404')).toBe('not-served');
    expect(classifyUpdateError(new Error('pubkey missing'))).toBe('no-key');
    expect(classifyUpdateError(new Error('connection reset'))).toBeNull();
  });

  it('stops notifying a listener that unsubscribed', async () => {
    const { service } = setup(null);
    const quiet: UpdateStatus[] = [];
    service.subscribe((status) => quiet.push(status))();
    await service.check();
    expect(quiet).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
