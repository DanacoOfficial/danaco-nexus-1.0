// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/test/threats.test.ts
// Responsibility:   Implements threats.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { CupSigner } from '../src/cup.js';
import { createUpdateServer } from '../src/server.js';
import {
  buildThreatList,
  coversSharedPlatform,
  isOnList,
  parseEntry,
  parseHostList,
  readExceptions,
  SOURCES,
  threatListReader,
  updateThreatList,
} from '../src/threats.js';

const dir = mkdtempSync(join(tmpdir(), 'nx-threats-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('threat list', () => {
  it('reads hosts files, domain lists and URL lists', () => {
    expect(parseEntry('127.0.0.1\tEvil.Example')).toBe('evil.example');
    expect(parseEntry('phish.example.')).toBe('phish.example');
    expect(parseEntry('https://login.phish.example/path?a=1')).toBe('login.phish.example');
    expect(parseEntry('# comment')).toBeUndefined();
    expect(parseEntry('! adblock comment')).toBeUndefined();
    expect(parseEntry('')).toBeUndefined();
    expect(parseEntry('localhost')).toBeUndefined();
    expect(parseEntry('10.0.0.1')).toBeUndefined();
    expect(parseEntry('http://[bad')).toBeUndefined();
    expect(parseEntry('under_score.example')).toBeUndefined();
  });

  it('accepts a host of 253 characters and refuses one of 254 before the pattern runs', () => {
    const labels = ['a'.repeat(63), 'a'.repeat(63), 'a'.repeat(63)].join('.');
    const longest = `${labels}.${'b'.repeat(61)}`;
    expect(longest).toHaveLength(253);
    expect(parseEntry(longest)).toBe(longest);
    expect(parseEntry(`${labels}.${'b'.repeat(62)}`)).toBeUndefined();
  });

  it('never blocks a shared platform as a whole', () => {
    expect(coversSharedPlatform('github.io')).toBe(true);
    expect(coversSharedPlatform('google.com')).toBe(true);
    expect(coversSharedPlatform('com')).toBe(true);
    expect(coversSharedPlatform('evil.github.io')).toBe(false);
    expect(coversSharedPlatform('evil.example')).toBe(false);
  });

  it('merges sources into sorted unique hosts', () => {
    const list = buildThreatList(
      [
        '# URLhaus\n127.0.0.1 b.example\n127.0.0.1 a.example\n',
        'a.example\ngithub.io\nevil.github.io\n',
      ],
      new Date(Date.UTC(2026, 9, 1)),
    );
    expect(list.split('\n')).toEqual([
      '# Nexus One threat list, 2026-10-01T00:00:00.000Z, 3 hosts',
      'a.example',
      'b.example',
      'evil.github.io',
      '',
    ]);
  });

  it('leaves out the confirmed exceptions, exactly those hosts', () => {
    const list = buildThreatList(
      ['a.example\nb.example\nsub.b.example\n', 'b.example\n'],
      new Date(Date.UTC(2026, 9, 1)),
      new Set(['b.example']),
    );
    expect(list.split('\n')).toEqual([
      '# Nexus One threat list, 2026-10-01T00:00:00.000Z, 2 hosts',
      'a.example',
      'sub.b.example',
      '',
    ]);
  });

  it('reads the exceptions file and applies it to the update', async () => {
    expect(readExceptions(undefined).size).toBe(0);
    expect(readExceptions(join(dir, 'missing.txt')).size).toBe(0);
    const exceptions = join(dir, 'wyjatki.txt');
    writeFileSync(exceptions, '# potwierdzone 2026-10-11\nevil.example\n');
    const path = join(dir, 'with-exceptions.txt');
    const sources = (async () =>
      new Response('evil.example\nphish.example\n')) as unknown as typeof fetch;
    expect(await updateThreatList(path, sources, () => new Date(0), exceptions)).toBe(1);
    expect(readFileSync(path, 'utf8')).toContain('\nphish.example\n');
    expect(readFileSync(path, 'utf8')).not.toContain('evil.example');
  });

  it('finds a host on the list by itself or by a parent domain', () => {
    const listed = parseHostList('# list\nevil.example\nphish.example.com\n');
    expect(isOnList(listed, 'evil.example')).toBe(true);
    expect(isOnList(listed, 'a.b.evil.example')).toBe(true);
    expect(isOnList(listed, 'login.phish.example.com')).toBe(true);
    expect(isOnList(listed, 'example.com')).toBe(false);
    expect(isOnList(listed, 'notevil.example')).toBe(false);
    expect(isOnList(listed, 'example')).toBe(false);
  });

  it('downloads every source and keeps the old list when the new one is empty', async () => {
    const path = join(dir, 'hosts.txt');
    const fetched: string[] = [];
    const signals: (AbortSignal | null | undefined)[] = [];
    const fetchOk = (async (url: string, init?: RequestInit) => {
      fetched.push(url);
      signals.push(init?.signal);
      return new Response(url === SOURCES[0] ? '127.0.0.1 evil.example\n' : 'phish.example\n');
    }) as unknown as typeof fetch;
    expect(await updateThreatList(path, fetchOk, () => new Date(0))).toBe(2);
    expect(fetched).toEqual([...SOURCES]);
    // A source that never answers must not hold the daily update forever.
    expect(signals.every((signal) => signal instanceof AbortSignal)).toBe(true);
    expect(readFileSync(path, 'utf8')).toContain('evil.example\nphish.example\n');
    const empty = (async () => new Response('# nothing\n')) as unknown as typeof fetch;
    await expect(updateThreatList(path, empty)).rejects.toThrow('empty list');
    const failing = (async () => new Response('', { status: 502 })) as unknown as typeof fetch;
    await expect(
      updateThreatList(path, failing, undefined, undefined, () => undefined),
    ).rejects.toThrow(/no threat source answered.*HTTP 502/);
    expect(readFileSync(path, 'utf8')).toContain('evil.example');
  });

  it('skips a failed source with a warning and updates from the others', async () => {
    const path = join(dir, 'partial.txt');
    const warnings: string[] = [];
    const goneFirst = (async (url: string) =>
      url === SOURCES[0]
        ? new Response('gone', { status: 410 })
        : new Response('phish.example\n')) as unknown as typeof fetch;
    expect(
      await updateThreatList(
        path,
        goneFirst,
        () => new Date(0),
        undefined,
        (m) => warnings.push(m),
      ),
    ).toBe(1);
    expect(readFileSync(path, 'utf8')).toContain('\nphish.example\n');
    expect(warnings).toEqual([`threat source skipped: ${SOURCES[0]}: HTTP 410`]);
    const unreachable = (async (url: string) => {
      if (url === SOURCES[1]) throw new TypeError('fetch failed');
      return new Response('evil.example\n');
    }) as unknown as typeof fetch;
    warnings.length = 0;
    expect(
      await updateThreatList(
        path,
        unreachable,
        () => new Date(0),
        undefined,
        (m) => warnings.push(m),
      ),
    ).toBe(1);
    expect(warnings).toEqual([`threat source skipped: ${SOURCES[1]}: fetch failed`]);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await updateThreatList(path, goneFirst, () => new Date(0));
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining('"level":"warn"'));
    stderr.mockRestore();
  });

  it('serves the list with an ETag and re-reads it only after a change', async () => {
    const path = join(dir, 'served.txt');
    const read = threatListReader(path);
    expect(read()).toBeUndefined();
    writeFileSync(path, 'evil.example\n');
    utimesSync(path, 1, 1);
    const first = read()!;
    expect(read()).toBe(first);
    writeFileSync(path, 'evil.example\nphish.example\n');
    utimesSync(path, 2, 2);
    expect(read()!.etag).not.toBe(first.etag);

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const options = {
      releases: () => [],
      signer: new CupSigner([{ version: 1, privateKey }]),
      sink: {
        crashReport: async () => undefined,
        eventLog: async () => undefined,
        threatReport: async () => undefined,
      },
      serverName: 'test',
    };
    const withList = createUpdateServer({ ...options, threatList: read });
    const withoutList = createUpdateServer(options);
    await Promise.all([withList, withoutList].map((s) => new Promise<void>((r) => s.listen(0, r))));
    afterAll(() => {
      withList.close();
      withoutList.close();
    });
    const at = (s: typeof withList) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
    const ok = await fetch(`${at(withList)}/protection/hosts.txt`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(await ok.text()).toBe('evil.example\nphish.example\n');
    const same = await fetch(`${at(withList)}/protection/hosts.txt`, {
      headers: { 'if-none-match': ok.headers.get('etag')! },
    });
    expect(same.status).toBe(304);
    const missing = await fetch(`${at(withoutList)}/protection/hosts.txt`);
    expect(missing.status).toBe(503);
    const report = (s: typeof withList) =>
      fetch(`${at(s)}/protection/report`, { method: 'POST', body: '{"host":"evil.example"}' });
    expect((await report(withList)).status).toBe(204);
    expect((await report(withoutList)).status).toBe(503);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
