// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/signature-hook.test.js
// Responsibility:   Implements signature-hook.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decyzja, sign, POMINIECIE } = require('../signature-hook');

test('z certyfikatem plik jest podpisywany', () => {
  assert.equal(decyzja({ DANACO_NEXUS_1_SIGNATURE_PFX: '/sekrety/podpis-authenticode.pfx' }), 'podpisz');
});

test('bez certyfikatu plik przechodzi bez podpisu', () => {
  assert.equal(decyzja({}), 'pomin');
  assert.equal(decyzja({ DANACO_NEXUS_1_SIGNATURE_PFX: '' }), 'pomin');
});

test('jawne pominięcie przepuszcza plik bez podpisu, także z certyfikatem', () => {
  assert.equal(decyzja({ [POMINIECIE]: '1' }), 'pomin');
  assert.equal(decyzja({ [POMINIECIE]: '1', DANACO_NEXUS_1_SIGNATURE_PFX: '/sekrety/podpis.pfx' }), 'pomin');
});

test('pominięcie nie woła sign.sh', async () => {
  const poprzednie = process.env[POMINIECIE];
  process.env[POMINIECIE] = '1';
  try {
    await sign({ path: '/nie/istnieje/plik.exe' });
  } finally {
    if (poprzednie === undefined) delete process.env[POMINIECIE];
    else process.env[POMINIECIE] = poprzednie;
  }
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
