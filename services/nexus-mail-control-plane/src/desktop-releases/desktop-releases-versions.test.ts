// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/desktop-releases/desktop-releases-versions.test.ts
// Responsibility:   Implements desktop-releases-versions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppConfig } from '../config.js';
import { compareVersions, DesktopReleasesService } from './desktop-releases.service.js';

const version = (core: [number, number, number], pre: string | null = null) => ({ core, pre });

describe('compareVersions', () => {
  it.each([
    ['a lower core is older', version([1, 2, 3]), version([1, 3, 0]), -1],
    ['a higher core is newer', version([2, 0, 0]), version([1, 9, 9]), 1],
    ['the same version is equal', version([1, 2, 3], 'rc.1'), version([1, 2, 3], 'rc.1'), 0],
    ['a release is newer than its pre-release', version([1, 2, 3]), version([1, 2, 3], 'rc.1'), 1],
    ['a pre-release is older than its release', version([1, 2, 3], 'rc.1'), version([1, 2, 3]), -1],
    ['numeric identifiers compare as numbers', version([1, 0, 0], 'rc.2'), version([1, 0, 0], 'rc.10'), -1],
    ['a longer numeric identifier is larger', version([1, 0, 0], 'rc.10'), version([1, 0, 0], 'rc.2'), 1],
    ['text identifiers compare as text', version([1, 0, 0], 'beta'), version([1, 0, 0], 'alpha'), 1],
    ['a smaller text identifier is older', version([1, 0, 0], 'rc.1.a'), version([1, 0, 0], 'rc.1.b'), -1],
    ['a number is smaller than text', version([1, 0, 0], 'rc.1'), version([1, 0, 0], 'rc.x'), -1],
    ['fewer identifiers are older', version([1, 0, 0], 'alpha'), version([1, 0, 0], 'alpha.1'), -1],
    ['more identifiers are newer', version([1, 0, 0], 'alpha.1'), version([1, 0, 0], 'alpha'), 1],
    ['identifiers that read the same are equal', version([1, 0, 0], 'rc.01'), version([1, 0, 0], 'rc.1'), 0],
  ])('%s', (_name, left, right, expected) => {
    expect(compareVersions(left, right)).toBe(expected);
  });
});

describe('the update answer without optional manifest fields', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'desktop-releases-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const service = () =>
    new DesktopReleasesService({ DESKTOP_RELEASES_DIR: directory } as unknown as AppConfig);
  const platforms = { 'linux-x86_64': { url: 'https://dl.example.com/nexus.AppImage', signature: 'sig' } };

  it('leaves out the notes and the publication date the manifest does not have', async () => {
    await writeFile(join(directory, 'latest.json'), JSON.stringify({ version: '1.4.0', platforms }));
    expect(await service().check('linux-x86_64', '1.3.0')).toEqual({
      version: '1.4.0',
      url: 'https://dl.example.com/nexus.AppImage',
      signature: 'sig',
    });
  });

  it('passes the notes and the publication date on when the manifest has them', async () => {
    await writeFile(
      join(directory, 'latest.json'),
      JSON.stringify({ version: '1.4.0', notes: 'Poprawki', pub_date: '2026-10-11T08:00:00Z', platforms }),
    );
    expect(await service().check('linux-x86_64', '1.3.0')).toMatchObject({
      notes: 'Poprawki',
      pub_date: '2026-10-11T08:00:00Z',
    });
  });

  it('answers nothing for an app that is already on the newest version', async () => {
    await writeFile(join(directory, 'latest.json'), JSON.stringify({ version: '1.4.0', platforms }));
    expect(await service().check('linux-x86_64', '1.4.0')).toBeNull();
    expect(await service().check('linux-x86_64', '1.5.0-beta.1')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
