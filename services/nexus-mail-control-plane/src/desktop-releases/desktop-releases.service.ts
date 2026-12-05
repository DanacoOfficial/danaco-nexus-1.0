// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/desktop-releases/desktop-releases.service.ts
// Responsibility:   Implements desktop-releases.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { DomainProblem } from '../problem.js';

const SEMVER = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-([0-9A-Za-z.-]{1,64}))?(?:\+[0-9A-Za-z.-]{1,64})?$/;
const TARGET = /^[a-z0-9_]{2,20}-[a-z0-9_]{2,20}$/;

const PlatformSchema = z.object({
  url: z.url({ protocol: /^https$/ }),
  signature: z.string().min(1).max(4096),
});

/** `latest.json` as the release step writes it: one version and the signed package of every platform. */
const ManifestSchema = z.object({
  version: z.string().regex(SEMVER),
  notes: z.string().max(10_000).optional(),
  pub_date: z.iso.datetime({ offset: true }).optional(),
  platforms: z.record(z.string().regex(TARGET), PlatformSchema),
});

export interface UpdateAnswer {
  version: string;
  notes?: string;
  pub_date?: string;
  url: string;
  signature: string;
}

interface Version {
  core: [number, number, number];
  pre: string | null;
}

function parseVersion(value: string): Version | null {
  const match = SEMVER.exec(value);
  if (!match) return null;
  return { core: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ?? null };
}

/** Semantic-version order: a release is newer than its own pre-releases; pre-release identifiers compare one by one. */
export function compareVersions(left: Version, right: Version): number {
  for (let index = 0; index < 3; index += 1) {
    const difference = (left.core[index] as number) - (right.core[index] as number);
    if (difference !== 0) return difference < 0 ? -1 : 1;
  }
  if (left.pre === right.pre) return 0;
  if (left.pre === null) return 1;
  if (right.pre === null) return -1;
  const a = left.pre.split('.');
  const b = right.pre.split('.');
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const x = a[index];
    const y = b[index];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const numeric = /^\d+$/.test(x) && /^\d+$/.test(y);
    if (numeric && Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1;
    if (!numeric && x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/**
 * Update endpoint of the desktop app (Tauri updater, ADR-0079): answers with the signed package when the manifest
 * of the release names a newer version for the platform, and with nothing (204) when the app is up to date or the
 * platform has no package. Without a manifest the route does not exist (404), which switches update checks off.
 */
@Injectable()
export class DesktopReleasesService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async check(target: string, currentVersion: string): Promise<UpdateAnswer | null> {
    const directory = this.config.DESKTOP_RELEASES_DIR;
    if (!directory) throw new DomainProblem(404, 'releases-not-served', 'No desktop release is published');
    const current = parseVersion(currentVersion);
    if (!TARGET.test(target) || !current)
      throw new DomainProblem(400, 'invalid-request', 'The platform or the version is malformed');
    let document: unknown;
    try {
      document = JSON.parse(await readFile(join(directory, 'latest.json'), 'utf8')) as unknown;
    } catch {
      // No manifest, or one that is not JSON (for example half written by the release step): nothing is served.
      throw new DomainProblem(404, 'releases-not-served', 'No desktop release is published');
    }
    const parsed = ManifestSchema.safeParse(document);
    if (!parsed.success)
      throw new DomainProblem(404, 'releases-not-served', 'No desktop release is published');
    const manifest = parsed.data;
    const platform = manifest.platforms[target];
    const latest = parseVersion(manifest.version);
    if (!platform || !latest || compareVersions(latest, current) <= 0) return null;
    return {
      version: manifest.version,
      ...(manifest.notes === undefined ? {} : { notes: manifest.notes }),
      ...(manifest.pub_date === undefined ? {} : { pub_date: manifest.pub_date }),
      url: platform.url,
      signature: platform.signature,
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
