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
  /** Release files and package repositories served at /repo/ (infrastruktura/deploy/publish-*.sh). */
  REPO_DIR: z.string().min(1).optional(),
  /**
   * Comma-separated names inside REPO_DIR that /repo/ serves. Until the Linux release only the release
   * files of Windows and Android are public (owner decision 71); the Linux release adds
   * `dists,pool,rpm,nexus-one.asc,nexus-one.repo,linux`.
   */
  REPO_PUBLIC: z.string().default('windows,android'),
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

/** Names of REPO_PUBLIC: plain names of entries directly in the repository directory. */
export function parseRepoPublic(value: string): string[] {
  const names = value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  for (const name of names) {
    if (name === '.' || name === '..' || /[/\\]/.test(name)) {
      throw new Error(`REPO_PUBLIC entry "${name}" is not a plain name`);
    }
  }
  return names;
}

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
