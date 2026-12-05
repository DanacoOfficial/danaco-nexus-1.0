// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/latest-yml.test.js
// Responsibility:   Implements latest-yml.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { latestYml } = require('../latest-yml');

function installer(name, content) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-latest-yml-'));
  const file = path.join(directory, name);
  fs.writeFileSync(file, content);
  return { directory, file };
}

test('latest.yml niesie wersję z nazwy, sumę SHA-512 w base64 i rozmiar', () => {
  const { directory, file } = installer('Nexus-Desktop-Setup-1.3.0.exe', 'MZ-instalator');
  const oczekiwana = createHash('sha512').update('MZ-instalator').digest('base64');
  const tresc = latestYml(file, new Date('2026-10-11T10:00:00.000Z'));
  assert.match(tresc, /^version: 1\.3\.0$/m);
  assert.match(tresc, new RegExp(`^path: Nexus-Desktop-Setup-1\\.3\\.0\\.exe$`, 'm'));
  assert.equal(tresc.split(`sha512: ${oczekiwana}`).length - 1, 2);
  assert.match(tresc, /^    size: 13$/m);
  assert.match(tresc, /^releaseDate: '2026-10-11T10:00:00\.000Z'$/m);
  fs.rmSync(directory, { recursive: true, force: true });
});

test('nazwa spoza wzorca instalatora jest odrzucana', () => {
  const { directory, file } = installer('inny-plik.exe', 'x');
  assert.throws(() => latestYml(file), /nie pasuje/);
  fs.rmSync(directory, { recursive: true, force: true });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
