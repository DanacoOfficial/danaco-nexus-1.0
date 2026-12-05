// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/test/omaha.test.ts
// Responsibility:   Implements omaha.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  archOf,
  buildResponse,
  channelOf,
  compareVersions,
  elapsedDays,
  matchesPrefix,
  parseVersion,
  platformOf,
  type Release,
  selectRelease,
  type UpdateRequest,
  updateRequestSchema,
} from '../src/omaha.js';

const APPID = '{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}';

function release(version: string, extra: Partial<Release> = {}): Release {
  return {
    appid: APPID,
    version,
    channel: 'stable',
    platform: 'win',
    arch: 'x64',
    full: { url: `https://dl.test/${version}.crx3`, sha256: `h${version}`, size: 100 },
    installer: { path: 'setup.exe', arguments: '--update' },
    ...extra,
  };
}

function request(
  app: Record<string, unknown> = {},
  top: Record<string, unknown> = {},
): UpdateRequest['request'] {
  return updateRequestSchema.parse({
    request: {
      protocol: '4.0',
      acceptformat: 'download,crx3,zucc',
      os: { platform: 'win', arch: 'x86_64' },
      apps: [{ appid: APPID, version: '140.0.1.0', updatecheck: {}, ...app }],
      ...top,
    },
  }).request;
}

describe('versions', () => {
  it('parses, compares and matches prefixes component-wise', () => {
    expect(parseVersion('1.2')).toEqual([1, 2, 0, 0]);
    expect(parseVersion('1.2.3.4.5')).toBeUndefined();
    expect(parseVersion('99999999999')).toBeUndefined();
    expect(parseVersion('a.b')).toBeUndefined();
    expect(compareVersions('1.2', '1.2.0.0')).toBe(0);
    expect(compareVersions('1.10', '1.9')).toBe(1);
    expect(compareVersions('1.2.3', '1.2.4')).toBe(-1);
    expect(compareVersions('junk', '0')).toBe(0);
    expect(matchesPrefix('1.2.3.4', '1.2.3')).toBe(true);
    expect(matchesPrefix('1.2.34.0', '1.2.3')).toBe(false);
    expect(matchesPrefix('1.2.3.4', '1.2.')).toBe(true);
    expect(matchesPrefix('1.2.3.4', '')).toBe(true);
  });
});

describe('request interpretation', () => {
  it('derives channel, platform and architecture', () => {
    const base = request();
    const app = base.apps[0]!;
    expect(channelOf(app, '')).toBe('stable');
    expect(channelOf({ ...app, ap: 'x64-beta' }, '')).toBe('beta');
    expect(channelOf({ ...app, release_channel: 'canary' }, '')).toBe('dev');
    expect(channelOf({ ...app, cohorthint: 'Stable' }, 'dev')).toBe('stable');
    expect(channelOf(app, 'dev')).toBe('dev');
    expect(platformOf(base)).toBe('win');
    expect(platformOf(request({}, { os: { platform: 'Mac OS X' } }))).toBe('mac');
    expect(platformOf(request({}, { os: { platform: 'Linux' } }))).toBe('linux');
    expect(platformOf(request({}, { os: { platform: 'android' } }))).toBeUndefined();
    expect(archOf(base)).toBe('x64');
    expect(archOf(request({}, { os: { platform: 'mac', arch: 'aarch64' } }))).toBe('arm64');
    expect(archOf(request({}, { arch: 'amd64', os: { platform: 'win' } }))).toBe('x64');
    expect(archOf(request({}, { arch: 'x86', os: { platform: 'win' } }))).toBeUndefined();
  });

  it('rejects requests of other protocols and oversized input', () => {
    expect(() => updateRequestSchema.parse({ request: { protocol: '3.1', apps: [] } })).toThrow();
    expect(() =>
      updateRequestSchema.parse({
        request: { protocol: '4.0', apps: Array.from({ length: 65 }, () => ({ appid: 'a' })) },
      }),
    ).toThrow();
  });
});

describe('release selection', () => {
  const releases = [
    release('141.0.1.0'),
    release('142.0.1.0', { channel: 'beta' }),
    release('143.0.1.0', { channel: 'dev' }),
    release('141.0.2.0', { pulled: true }),
    release('141.0.1.0', { arch: 'arm64', full: { url: 'u', sha256: 'arm', size: 1 } }),
    release('141.0.1.0', { platform: 'mac' }),
  ];

  it('offers the newest build of the client channel, platform and arch', () => {
    const req = request();
    expect(selectRelease(releases, req, req.apps[0]!).release?.version).toBe('141.0.1.0');
    const beta = request({ ap: 'beta' });
    expect(selectRelease(releases, beta, beta.apps[0]!).release?.version).toBe('142.0.1.0');
    const dev = request({ ap: 'dev' });
    expect(selectRelease(releases, dev, dev.apps[0]!).release?.version).toBe('143.0.1.0');
    const arm = request({}, { os: { platform: 'win', arch: 'arm64' } });
    expect(selectRelease(releases, arm, arm.apps[0]!).release?.full.sha256).toBe('arm');
  });

  it('reports no update, unknown apps and unsupported systems', () => {
    const current = request({ version: '141.0.1.0' });
    expect(selectRelease(releases, current, current.apps[0]!).status).toBe('noupdate');
    const unknown = request({ appid: '{other}' });
    expect(selectRelease(releases, unknown, unknown.apps[0]!).status).toBe(
      'error-unknownApplication',
    );
    const android = request({}, { os: { platform: 'android', arch: 'arm64' } });
    expect(selectRelease(releases, android, android.apps[0]!).status).toBe('error-osnotsupported');
    const linux = request({}, { os: { platform: 'linux', arch: 'x64' } });
    expect(selectRelease(releases, linux, linux.apps[0]!).status).toBe('noupdate');
  });

  it('honours prefixes, same-version repair and rollback', () => {
    const pinned = request({ ap: 'dev', updatecheck: { targetversionprefix: '142' } });
    expect(selectRelease(releases, pinned, pinned.apps[0]!).release?.version).toBe('142.0.1.0');
    const repair = request({ version: '141.0.1.0', updatecheck: { sameversionupdate: true } });
    expect(selectRelease(releases, repair, repair.apps[0]!).status).toBe('ok');
    const newer = request({
      version: '143.0.1.0',
      updatecheck: { targetversionprefix: '141', rollback_allowed: true },
    });
    expect(selectRelease(releases, newer, newer.apps[0]!).release?.version).toBe('141.0.1.0');
    const noRollback = request({
      version: '143.0.1.0',
      updatecheck: { targetversionprefix: '141' },
    });
    expect(selectRelease(releases, noRollback, noRollback.apps[0]!).status).toBe('noupdate');
    const garbage = request({ version: 'x' });
    expect(selectRelease(releases, garbage, garbage.apps[0]!).status).toBe('ok');
  });
});

describe('response', () => {
  const now = new Date(Date.UTC(2026, 8, 30, 12));

  it('builds full and differential crx3 pipelines', () => {
    const releases = [
      release('141.0.1.0', {
        diffs: [
          { from: 'hold', url: 'https://dl.test/p', sha256: 'hp', size: 5 },
          { from: 'hother', url: 'https://dl.test/q', sha256: 'hq', size: 6 },
        ],
      }),
    ];
    const req = request({ cached_items: [{ sha256: 'HOLD' }] });
    const body = buildResponse(req, releases, now, 'test');
    expect(body.response.protocol).toBe('4.0');
    expect(body.response.daystart.elapsed_days).toBe(elapsedDays(now));
    const check = (body.response.apps[0] as { updatecheck: Record<string, unknown> }).updatecheck;
    expect(check.nextversion).toBe('141.0.1.0');
    const lines = check.pipelines as { pipeline_id: string; operations: { type: string }[] }[];
    expect(lines.map((p) => p.pipeline_id)).toEqual(['zucc:hold->h141.0.1.0', 'full:h141.0.1.0']);
    expect(lines[0]!.operations.map((o) => o.type)).toEqual(['download', 'zucc', 'crx3']);
    expect(lines[1]!.operations[1]).toEqual({
      type: 'crx3',
      in: { sha256: 'h141.0.1.0' },
      size: 100,
      path: 'setup.exe',
      arguments: '--update',
    });
  });

  it('omits diffs the client cannot apply and arguments that are not set', () => {
    const releases = [
      release('141.0.1.0', {
        installer: { path: 'setup' },
        diffs: [{ from: 'hold', url: 'u', sha256: 'hp', size: 5 }],
      }),
    ];
    const req = request({ cached_items: [{ sha256: 'hold' }] }, { acceptformat: 'download,crx3' });
    const body = buildResponse(req, releases, now, 'test');
    const check = (body.response.apps[0] as { updatecheck: { pipelines: unknown[] } }).updatecheck;
    expect(check.pipelines).toHaveLength(1);
    expect(JSON.stringify(check.pipelines)).not.toContain('arguments');
  });

  it('acknowledges apps without an update check, unknown apps and disabled updates', () => {
    const releases = [release('141.0.1.0')];
    const req = updateRequestSchema.parse({
      request: {
        protocol: '4.0',
        os: { platform: 'win', arch: 'x64' },
        apps: [
          { appid: APPID, version: '1.0' },
          { appid: '{unknown}', updatecheck: {} },
          { appid: APPID, version: '1.0', updatecheck: { updatedisabled: 'true' } },
          { appid: APPID, version: '141.0.1.0', updatecheck: {} },
        ],
      },
    }).request;
    const apps = buildResponse(req, releases, now, 'test').response.apps;
    expect(apps[0]).toEqual({ appid: APPID, status: 'ok' });
    expect(apps[1]).toEqual({ appid: '{unknown}', status: 'error-unknownApplication' });
    expect(apps[2]).toMatchObject({ updatecheck: { status: 'noupdate' } });
    expect(apps[3]).toMatchObject({ updatecheck: { status: 'noupdate' } });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
