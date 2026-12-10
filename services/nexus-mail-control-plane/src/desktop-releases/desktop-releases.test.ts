// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/desktop-releases/desktop-releases.test.ts
// Responsibility:   Implements desktop-releases.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';
import { compareVersions } from './desktop-releases.service.js';

const manifest = {
  version: '0.3.0',
  notes: 'Poprawki',
  pub_date: '2026-10-11T12:00:00Z',
  platforms: {
    'linux-x86_64': {
      url: 'https://releases.example.com/nexus-mail_0.3.0_amd64.AppImage.tar.gz',
      signature: 'sig-linux',
    },
    'windows-x86_64': {
      url: 'https://releases.example.com/nexus-mail_0.3.0_x64.msi.zip',
      signature: 'sig-win',
    },
  },
};

let h: Harness | undefined;
afterEach(async () => {
  await h?.app.close();
  h = undefined;
});

async function serve(content?: unknown): Promise<ReturnType<typeof request>> {
  const directory = mkdtempSync(join(tmpdir(), 'releases-'));
  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true });
  });
  mkdirSync(directory, { recursive: true });
  if (content !== undefined) writeFileSync(join(directory, 'latest.json'), JSON.stringify(content));
  h = await createHarness({ DESKTOP_RELEASES_DIR: directory });
  return request(h.app.getHttpServer());
}

describe('versions', () => {
  const parse = (value: string) => {
    const [core = '', pre] = value.split('-');
    const [a = 0, b = 0, c = 0] = core.split('.').map(Number);
    return { core: [a, b, c] as [number, number, number], pre: pre ?? null };
  };
  it('order releases and pre-releases', () => {
    expect(compareVersions(parse('0.3.0'), parse('0.2.9'))).toBe(1);
    expect(compareVersions(parse('0.3.0'), parse('0.3.0'))).toBe(0);
    expect(compareVersions(parse('0.3.0'), parse('0.3.0-rc.1'))).toBe(1);
    expect(compareVersions(parse('0.3.0-rc.2'), parse('0.3.0-rc.10'))).toBe(-1);
    expect(compareVersions(parse('0.3.0-alpha'), parse('0.3.0-beta'))).toBe(-1);
  });
});

describe('desktop update route', () => {
  it('answers with the signed package of the platform when the app is older', async () => {
    const api = await serve(manifest);
    const response = await api.get('/desktop-releases/linux-x86_64/0.2.0').expect(200);
    expect(response.body).toEqual({
      version: '0.3.0',
      notes: 'Poprawki',
      pub_date: '2026-10-11T12:00:00Z',
      url: 'https://releases.example.com/nexus-mail_0.3.0_amd64.AppImage.tar.gz',
      signature: 'sig-linux',
    });
  });

  it('answers 204 when the app is current or newer, or the platform has no package', async () => {
    const api = await serve(manifest);
    await api.get('/desktop-releases/linux-x86_64/0.3.0').expect(204);
    await api.get('/desktop-releases/linux-x86_64/1.0.0').expect(204);
    await api.get('/desktop-releases/darwin-aarch64/0.1.0').expect(204);
  });

  it('answers 404 without a manifest, so the app switches update checks off', async () => {
    const api = await serve();
    await api.get('/desktop-releases/linux-x86_64/0.2.0').expect(404);
    await h?.app.close();
    h = await createHarness();
    await request(h.app.getHttpServer()).get('/desktop-releases/linux-x86_64/0.2.0').expect(404);
  });

  it('answers 404 for a manifest that does not hold up, and 400 for a malformed request', async () => {
    const broken = await serve({
      ...manifest,
      platforms: { 'linux-x86_64': { url: 'http://x', signature: '' } },
    });
    await broken.get('/desktop-releases/linux-x86_64/0.2.0').expect(404);
    await h?.app.close();
    const api = await serve(manifest);
    await api.get('/desktop-releases/linux/0.2.0').expect(400);
    await api.get('/desktop-releases/linux-x86_64/latest').expect(400);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
