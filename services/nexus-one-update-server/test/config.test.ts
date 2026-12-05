// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/test/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { generateKeyPairSync } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { envSchema, loadReleases, parseCupKeys } from '../src/config.js';
import { fileSink, IntakeFullError } from '../src/intake.js';

const pem = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  .privateKey.export({ type: 'pkcs8', format: 'pem' })
  .toString();
const h = 'a'.repeat(64);

describe('config', () => {
  it('validates the environment', () => {
    const env = envSchema.parse({ CUP_KEYS: '1=/k', RELEASES_FILE: '/r', INTAKE_DIR: '/i' });
    expect(env).toMatchObject({ PORT: 8080, HOST: '0.0.0.0', SERVER_NAME: 'production' });
    expect(() =>
      envSchema.parse({ CUP_KEYS: '', RELEASES_FILE: '/r', INTAKE_DIR: '/i' }),
    ).toThrow();
    expect(() =>
      envSchema.parse({ PORT: '70000', CUP_KEYS: '1=/k', RELEASES_FILE: '/r', INTAKE_DIR: '/i' }),
    ).toThrow();
  });

  it('loads CUP keys from files', () => {
    const read = (path: string) => {
      expect(path).toBe('/secrets/cup-2.pem');
      return pem;
    };
    const keys = parseCupKeys(' 2=/secrets/cup-2.pem ', read);
    expect(keys[0]!.version).toBe(2);
    expect(keys[0]!.privateKey.asymmetricKeyType).toBe('ec');
    expect(() => parseCupKeys('nope', read)).toThrow(/is not <version>=<path>/);
  });

  it('reads keys and catalogs from disk by default', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cfg-'));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    await writeFile(join(dir, 'k.pem'), pem);
    await writeFile(join(dir, 'r.json'), '[]');
    expect(parseCupKeys(`5=${join(dir, 'k.pem')}`)[0]!.version).toBe(5);
    expect(loadReleases(join(dir, 'r.json'))).toEqual([]);
  });

  it('validates the release catalog', () => {
    const good = [
      {
        appid: '{a}',
        version: '141.0.1.0',
        channel: 'stable',
        platform: 'linux',
        arch: 'x64',
        full: { url: 'https://dl.test/a.crx3', sha256: h, size: 1 },
        diffs: [{ from: h, url: 'https://dl.test/p', sha256: h, size: 1 }],
        installer: { path: 'install.sh' },
      },
    ];
    expect(loadReleases('/r', () => JSON.stringify(good))).toHaveLength(1);
    const insecure = [{ ...good[0], full: { url: 'http://dl.test/a', sha256: h, size: 1 } }];
    expect(() => loadReleases('/r', () => JSON.stringify(insecure))).toThrow();
    const badHash = [{ ...good[0], full: { url: 'https://dl.test/a', sha256: 'x', size: 1 } }];
    expect(() => loadReleases('/r', () => JSON.stringify(badHash))).toThrow();
  });
});

describe('file intake', () => {
  it('writes reports per kind and day with their content type', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'intake-'));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    const sink = fileSink(dir, () => new Date(Date.UTC(2026, 8, 30)));
    await sink.crashReport(Buffer.from('dump'), 'application/octet-stream');
    await sink.eventLog(Buffer.from('{}'), 'application/json');
    await sink.threatReport('a.example');
    expect(await readdir(join(dir, 'threats', '2026-09-30'))).toHaveLength(1);
    const crash = await readdir(join(dir, 'crash', '2026-09-30'));
    expect(crash).toHaveLength(2);
    const bin = crash.find((name) => name.endsWith('.bin'))!;
    expect(await readFile(join(dir, 'crash', '2026-09-30', bin), 'utf8')).toBe('dump');
    const events = await readdir(join(dir, 'events', '2026-09-30'));
    const type = events.find((name) => name.endsWith('.type'))!;
    expect(await readFile(join(dir, 'events', '2026-09-30', type), 'utf8')).toBe(
      'application/json',
    );
    // Default clock.
    await fileSink(dir).eventLog(Buffer.from('x'), 'text/plain');
  });

  it('keeps one entry per host and day with a count of the reports', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'intake-'));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    let moment = Date.UTC(2026, 8, 30, 8);
    const sink = fileSink(dir, () => new Date(moment));
    await Promise.all([sink.threatReport('a.example'), sink.threatReport('a.example')]);
    moment = Date.UTC(2026, 8, 30, 9);
    await sink.threatReport('a.example');
    await sink.threatReport('b.example');
    const files = await readdir(join(dir, 'threats', '2026-09-30'));
    expect(files).toHaveLength(2);
    const entries = await Promise.all(
      files.map(async (name) =>
        JSON.parse(await readFile(join(dir, 'threats', '2026-09-30', name), 'utf8')),
      ),
    );
    expect(entries.find((entry) => entry.host === 'a.example')).toEqual({
      host: 'a.example',
      reports: 3,
      firstReported: '2026-09-30T08:00:00.000Z',
      lastReported: '2026-09-30T09:00:00.000Z',
    });
    // The next day starts again.
    moment = Date.UTC(2026, 9, 1);
    await sink.threatReport('a.example');
    expect(await readdir(join(dir, 'threats', '2026-10-01'))).toHaveLength(1);
  });

  it('refuses new threat entries over the daily quota but still counts known hosts', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'intake-'));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    const sink = fileSink(dir, () => new Date(Date.UTC(2026, 8, 30)), 150);
    await sink.threatReport('a.example');
    await expect(sink.threatReport('b.example')).rejects.toBeInstanceOf(IntakeFullError);
    await sink.threatReport('a.example');
  });

  it('refuses reports over the daily quota, also after a restart', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'intake-'));
    onTestFinished(() => rm(dir, { recursive: true, force: true }));
    const day = () => new Date(Date.UTC(2026, 8, 30));
    const sink = fileSink(dir, day, 20);
    await sink.crashReport(Buffer.from('0123456789'), 'a/b');
    await expect(sink.crashReport(Buffer.from('0123456789'), 'a/b')).rejects.toBeInstanceOf(
      IntakeFullError,
    );
    // Another kind has its own quota; a new process counts the files already stored.
    await sink.eventLog(Buffer.from('0123456789'), 'a/b');
    await expect(
      fileSink(dir, day, 20).crashReport(Buffer.from('0123456789'), 'a/b'),
    ).rejects.toBeInstanceOf(IntakeFullError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
