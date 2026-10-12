'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { decyzja, sign, POMINIECIE } = require('../podpis-hak');

test('z certyfikatem plik jest podpisywany', () => {
  assert.equal(decyzja({ NEXUS_PODPIS_PFX: '/sekrety/podpis-authenticode.pfx' }), 'podpisz');
});

test('bez certyfikatu plik przechodzi bez podpisu', () => {
  assert.equal(decyzja({}), 'pomin');
  assert.equal(decyzja({ NEXUS_PODPIS_PFX: '' }), 'pomin');
});

test('jawne pominięcie przepuszcza plik bez podpisu, także z certyfikatem', () => {
  assert.equal(decyzja({ [POMINIECIE]: '1' }), 'pomin');
  assert.equal(decyzja({ [POMINIECIE]: '1', NEXUS_PODPIS_PFX: '/sekrety/podpis.pfx' }), 'pomin');
});

test('pominięcie nie woła podpisz.sh', async () => {
  const poprzednie = process.env[POMINIECIE];
  process.env[POMINIECIE] = '1';
  try {
    await sign({ path: '/nie/istnieje/plik.exe' });
  } finally {
    if (poprzednie === undefined) delete process.env[POMINIECIE];
    else process.env[POMINIECIE] = poprzednie;
  }
});
