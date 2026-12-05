// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { CupKey } from './cup.js';
import type { Release } from './omaha.js';

/** Environment of the update server, validated at start-up. Secrets come from files. */
export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  HOST: z.string().default('0.0.0.0'),
  SERVER_NAME: z.string().min(1).default('production'),
  /** Comma-separated "<version>=<path to PKCS#8 PEM>" of every CUP key still in use. */
  CUP_KEYS: z.string().min(1),
  /** JSON file with the release catalog (array of Release), re-read on SIGHUP. */
  RELEASES_FILE: z.string().min(1),
  /** Directory where crash reports and event logs are written. */
  INTAKE_DIR: z.string().min(1),
  /** Threat list served at /protection/hosts.txt, rebuilt daily by update-threats (ADR-0044). */
  THREAT_LIST_FILE: z.string().min(1).optional(),
  THREAT_EXCEPTIONS_FILE: z.string().min(1).optional(),
  /** Signed apt repository served at /repo/ (infrastruktura/deploy/publish-packages.sh). */
  REPO_DIR: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

const sha = z.string().regex(/^[0-9a-f]{64}$/);
const url = z.string().url().startsWith('https://');

export const releaseSchema = z.object({
  appid: z.string().min(1),
  version: z.string().regex(/^\d+(\.\d+){0,3}$/),
  channel: z.enum(['stable', 'beta', 'dev']),
  platform: z.enum(['win', 'mac', 'linux']),
  arch: z.enum(['x64', 'arm64']),
  full: z.object({ url, sha256: sha, size: z.number().int().positive() }),
  diffs: z
    .array(z.object({ from: sha, url, sha256: sha, size: z.number().int().positive() }))
    .optional(),
  installer: z.object({ path: z.string().min(1), arguments: z.string().optional() }),
  pulled: z.boolean().optional(),
});

type Read = (path: string, encoding: 'utf8') => string;
const readUtf8: Read = (path) => readFileSync(path, 'utf8');

export function parseCupKeys(value: string, read: Read = readUtf8): CupKey[] {
  return value.split(',').map((entry) => {
    const match = /^\s*(\d+)=(.+?)\s*$/.exec(entry);
    if (!match) throw new Error(`CUP_KEYS entry "${entry}" is not <version>=<path>`);
    return {
      version: Number(match[1]),
      privateKey: createPrivateKey(read(match[2]!, 'utf8')),
    };
  });
}

export function loadReleases(path: string, read: Read = readUtf8): Release[] {
  return z.array(releaseSchema).parse(JSON.parse(read(path, 'utf8')));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
