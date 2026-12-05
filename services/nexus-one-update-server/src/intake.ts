// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/intake.ts
// Responsibility:   Implements intake.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { IntakeSink } from './server.js';

/** Bytes one report kind may take per day: the intake is open, so the disk needs a bound. */
export const DAILY_INTAKE_BYTES = 2 * 1024 * 1024 * 1024;

export class IntakeFullError extends Error {}

async function storedBytes(target: string): Promise<number> {
  let names: string[];
  try {
    names = await readdir(target);
  } catch {
    return 0;
  }
  const sizes = await Promise.all(names.map(async (name) => (await stat(join(target, name))).size));
  return sizes.reduce((total, size) => total + size, 0);
}

interface ThreatReportEntry {
  host: string;
  reports: number;
  firstReported: string;
  lastReported: string;
}

/**
 * Stores crash reports and event logs as files (one per request) below `dir`, with the content
 * type in a sidecar, and reports of wrongly listed hosts as one file per host and day with a
 * counter; shipping them onwards (object storage, crash symbolication) is done by the platform,
 * not the request path.
 */
export function fileSink(
  dir: string,
  now: () => Date = () => new Date(),
  dailyBytes: number = DAILY_INTAKE_BYTES,
): IntakeSink {
  // Counted from the stored files on first use, so a restart keeps the quota.
  const used = new Map<string, Promise<number>>();
  async function reserve(kind: string, day: string, size: number) {
    const key = `${kind}/${day}`;
    const before = await (used.get(key) ?? storedBytes(join(dir, kind, day)));
    if (before + size > dailyBytes) {
      used.set(key, Promise.resolve(before));
      throw new IntakeFullError(`${kind} intake quota for ${day} reached`);
    }
    used.set(key, Promise.resolve(before + size));
  }
  async function store(kind: 'crash' | 'events', body: Buffer, contentType: string) {
    const day = now().toISOString().slice(0, 10);
    const target = join(dir, kind, day);
    await reserve(kind, day, body.length + Buffer.byteLength(contentType));
    await mkdir(target, { recursive: true });
    const name = randomUUID();
    await writeFile(join(target, `${name}.bin`), body);
    await writeFile(join(target, `${name}.type`), contentType);
  }
  // Reports of one host on one day add up in one file, so a flood of the same report costs no
  // more disk than a single one; the queue keeps concurrent counts from overwriting each other.
  let threatQueue: Promise<void> = Promise.resolve();
  async function countThreatReport(host: string) {
    const moment = now().toISOString();
    const day = moment.slice(0, 10);
    const target = join(dir, 'threats', day);
    const name = createHash('sha256').update(host).digest('hex').slice(0, 32);
    const file = join(target, `${name}.json`);
    let entry: ThreatReportEntry | undefined;
    try {
      entry = JSON.parse(await readFile(file, 'utf8')) as ThreatReportEntry;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    if (entry) {
      entry = { ...entry, reports: entry.reports + 1, lastReported: moment };
    } else {
      entry = { host, reports: 1, firstReported: moment, lastReported: moment };
      await reserve('threats', day, Buffer.byteLength(JSON.stringify(entry)));
      await mkdir(target, { recursive: true });
    }
    await writeFile(file, JSON.stringify(entry));
  }
  return {
    crashReport: (body, type) => store('crash', body, type),
    eventLog: (body, type) => store('events', body, type),
    threatReport: (host) => {
      const result = threatQueue.then(() => countThreatReport(host));
      threatQueue = result.catch(() => undefined);
      return result;
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
