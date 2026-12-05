// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/omaha.ts
// Responsibility:   Implements omaha.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';

/**
 * Omaha protocol 4.0 update checks (chromium docs/updater/protocol_4.md): request parsing,
 * release selection per channel/platform and the response body.
 */

export const SAFE_JSON_PREFIX = ")]}'\n";
const MAX_APPS = 64;

const text = (max: number) => z.string().max(max).optional().default('');

const appSchema = z.object({
  appid: z.string().min(1).max(128),
  version: text(64),
  ap: text(1024),
  cohort: text(1024),
  cohorthint: text(1024),
  release_channel: text(64),
  updatecheck: z
    .object({
      rollback_allowed: z.boolean().optional().default(false),
      sameversionupdate: z.boolean().optional().default(false),
      targetversionprefix: text(64),
      updatedisabled: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
    })
    .optional(),
  cached_items: z
    .array(z.object({ sha256: z.string().max(64) }))
    .max(16)
    .optional()
    .default([]),
});

export const updateRequestSchema = z.object({
  request: z.object({
    protocol: z.literal('4.0'),
    acceptformat: text(256),
    arch: text(16),
    os: z
      .object({ platform: text(32), arch: text(16), version: text(64) })
      .optional()
      .default({ platform: '', arch: '', version: '' }),
    apps: z.array(appSchema).max(MAX_APPS),
    updaterchannel: text(64),
    testsource: text(64),
  }),
});

export type UpdateRequest = z.infer<typeof updateRequestSchema>;
export type RequestApp = UpdateRequest['request']['apps'][number];

export type Channel = 'stable' | 'beta' | 'dev';
export type Platform = 'win' | 'mac' | 'linux';
export type Arch = 'x64' | 'arm64';

/** One published build of one application. */
export interface Release {
  appid: string;
  version: string;
  channel: Channel;
  platform: Platform;
  arch: Arch;
  /** Full installer packaged as CRX3 (what //chrome/updater installs). */
  full: { url: string; sha256: string; size: number };
  /** Zucchini patches producing `full` from a CRX the client has cached. */
  diffs?: { from: string; url: string; sha256: string; size: number }[];
  /** Installer inside the CRX (`crx3.path`) and its command line (`crx3.arguments`). */
  installer: { path: string; arguments?: string };
  /** Build is blocked (pulled); never offered again. */
  pulled?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Versions

/** Parses A.B.C.D (missing elements are 0); undefined when not a version. */
export function parseVersion(value: string): number[] | undefined {
  if (!/^\d{1,10}(\.\d{1,10}){0,3}$/.test(value)) return undefined;
  const parts = value.split('.').map(Number);
  if (parts.some((part) => part > 0xffffffff)) return undefined;
  while (parts.length < 4) parts.push(0);
  return parts;
}

export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a) ?? [0, 0, 0, 0];
  const vb = parseVersion(b) ?? [0, 0, 0, 0];
  for (let i = 0; i < 4; i += 1) {
    if (va[i] !== vb[i]) return va[i]! < vb[i]! ? -1 : 1;
  }
  return 0;
}

/** Component-wise prefix match: "1.2.3" matches "1.2.3.4" but not "1.2.34". */
export function matchesPrefix(version: string, prefix: string): boolean {
  if (!prefix) return true;
  const want = prefix.replace(/\.$/, '').split('.');
  const have = version.split('.');
  return want.every((part, i) => have[i] === part);
}

// ---------------------------------------------------------------------------------------------
// Request interpretation

export function channelOf(app: RequestApp, updaterChannel: string): Channel {
  for (const hint of [app.release_channel, app.ap, app.cohorthint, updaterChannel]) {
    const lower = hint.toLowerCase();
    if (lower.includes('dev') || lower.includes('canary')) return 'dev';
    if (lower.includes('beta')) return 'beta';
    if (lower.includes('stable')) return 'stable';
  }
  return 'stable';
}

export function platformOf(request: UpdateRequest['request']): Platform | undefined {
  const platform = request.os.platform.toLowerCase();
  if (platform === 'win' || platform === 'windows') return 'win';
  if (platform === 'mac' || platform === 'mac os x') return 'mac';
  if (platform === 'linux') return 'linux';
  return undefined;
}

export function archOf(request: UpdateRequest['request']): Arch | undefined {
  // The OS architecture wins over the updater's own (emulated updaters report x86/x64).
  for (const value of [request.os.arch, request.arch]) {
    const arch = value.toLowerCase();
    if (arch === 'arm64' || arch === 'aarch64') return 'arm64';
    if (arch === 'x64' || arch === 'x86_64' || arch === 'amd64') return 'x64';
  }
  return undefined;
}

/** Channels a client on `channel` may receive: stable ⊂ beta ⊂ dev. */
const CHANNEL_RANK: Record<Channel, number> = { stable: 0, beta: 1, dev: 2 };

export interface Selection {
  status: 'ok' | 'noupdate' | 'error-osnotsupported' | 'error-unknownApplication';
  release?: Release;
}

/**
 * Chooses the newest eligible release: same platform and architecture, channel at most as
 * experimental as the client's, matching targetversionprefix, newer than the installed version
 * (or older when rollback is allowed and a prefix pins a lower version).
 */
export function selectRelease(
  releases: readonly Release[],
  request: UpdateRequest['request'],
  app: RequestApp,
): Selection {
  const appid = app.appid.toLowerCase();
  const known = releases.filter((r) => r.appid.toLowerCase() === appid);
  if (known.length === 0) return { status: 'error-unknownApplication' };
  const platform = platformOf(request);
  const arch = archOf(request);
  if (!platform || !arch) return { status: 'error-osnotsupported' };
  const channel = channelOf(app, request.updaterchannel);
  const check = app.updatecheck;
  const prefix = check?.targetversionprefix ?? '';
  const installed = parseVersion(app.version) ? app.version : '0';

  const eligible = known
    .filter(
      (r) =>
        !r.pulled &&
        r.platform === platform &&
        r.arch === arch &&
        CHANNEL_RANK[r.channel] <= CHANNEL_RANK[channel] &&
        matchesPrefix(r.version, prefix),
    )
    .sort((a, b) => compareVersions(b.version, a.version));
  const newest = eligible[0];
  if (!newest) return { status: 'noupdate' };
  const order = compareVersions(newest.version, installed);
  if (order > 0) return { status: 'ok', release: newest };
  if (order === 0 && check?.sameversionupdate) return { status: 'ok', release: newest };
  if (order < 0 && check?.rollback_allowed && prefix) return { status: 'ok', release: newest };
  return { status: 'noupdate' };
}

// ---------------------------------------------------------------------------------------------
// Response

/** Days since 2007-01-01 in UTC (response.daystart.elapsed_days). */
export function elapsedDays(now: Date): number {
  return Math.floor((now.getTime() - Date.UTC(2007, 0, 1)) / 86_400_000);
}

function pipelines(release: Release, app: RequestApp, accept: Set<string>) {
  const install = {
    type: 'crx3',
    in: { sha256: release.full.sha256 },
    size: release.full.size,
    path: release.installer.path,
    ...(release.installer.arguments !== undefined
      ? { arguments: release.installer.arguments }
      : {}),
  };
  const result: { pipeline_id: string; operations: Record<string, unknown>[] }[] = [];
  if (accept.has('zucc')) {
    const cached = new Set(app.cached_items.map((item) => item.sha256.toLowerCase()));
    for (const diff of release.diffs ?? []) {
      if (!cached.has(diff.from.toLowerCase())) continue;
      result.push({
        pipeline_id: `zucc:${diff.from}->${release.full.sha256}`,
        operations: [
          {
            type: 'download',
            size: diff.size,
            out: { sha256: diff.sha256 },
            urls: [{ url: diff.url }],
          },
          { type: 'zucc', previous: { sha256: diff.from }, out: { sha256: release.full.sha256 } },
          install,
        ],
      });
    }
  }
  result.push({
    pipeline_id: `full:${release.full.sha256}`,
    operations: [
      {
        type: 'download',
        size: release.full.size,
        out: { sha256: release.full.sha256 },
        urls: [{ url: release.full.url }],
      },
      install,
    ],
  });
  return result;
}

export function buildResponse(
  request: UpdateRequest['request'],
  releases: readonly Release[],
  now: Date,
  server: string,
) {
  const accept = new Set(
    request.acceptformat
      .split(',')
      .map((format) => format.trim())
      .filter(Boolean),
  );
  const apps = request.apps.map((app) => {
    const selection = selectRelease(releases, request, app);
    if (selection.status === 'error-unknownApplication') {
      return { appid: app.appid, status: 'error-unknownApplication' };
    }
    const base = { appid: app.appid, status: 'ok' as const };
    if (!app.updatecheck) return base;
    if (selection.status !== 'ok' || !selection.release) {
      return { ...base, updatecheck: { status: selection.status } };
    }
    if (app.updatecheck.updatedisabled === true || app.updatecheck.updatedisabled === 'true') {
      return { ...base, updatecheck: { status: 'noupdate', info: 'update disabled by client' } };
    }
    return {
      ...base,
      updatecheck: {
        status: 'ok',
        nextversion: selection.release.version,
        pipelines: pipelines(selection.release, app, accept),
      },
    };
  });
  return {
    response: {
      protocol: '4.0',
      server,
      daystart: { elapsed_days: elapsedDays(now) },
      apps,
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
