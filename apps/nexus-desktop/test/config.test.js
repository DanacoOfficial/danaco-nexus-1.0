// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/config.test.js
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Config, DEFAULTS, siteHostname } = require('../src/config');

const safeStorage = {
  isEncryptionAvailable: () => false,
  encryptString: (value) => Buffer.from(value),
  decryptString: (data) => data.toString(),
};

const directories = [];
test.after(() => {
  for (const directory of directories) fs.rmSync(directory, { recursive: true, force: true });
});

function configWith(stored) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-desktop-config-'));
  directories.push(directory);
  if (stored) fs.writeFileSync(path.join(directory, 'ustawienia.json'), JSON.stringify(stored), 'utf8');
  return new Config(directory, safeStorage);
}

test('domyślny adres to aplikacja app.danaco-nexus.pl', () => {
  assert.equal(DEFAULTS.serverUrl, 'https://app.danaco-nexus.pl');
  assert.equal(configWith(null).get('serverUrl'), 'https://app.danaco-nexus.pl');
});

test('zapisany dawny adres domyślny przechodzi na app.danaco-nexus.pl', () => {
  assert.equal(configWith({ serverUrl: 'https://danaco-nexus.pl' }).get('serverUrl'), 'https://app.danaco-nexus.pl');
  assert.equal(configWith({ serverUrl: 'https://danaco-nexus.pl/' }).get('serverUrl'), 'https://app.danaco-nexus.pl');
});

test('inny zapisany adres zostaje bez zmian', () => {
  assert.equal(configWith({ serverUrl: 'https://test-app.danaco-nexus.pl' }).get('serverUrl'), 'https://test-app.danaco-nexus.pl');
  assert.equal(configWith({ serverUrl: 'http://localhost:8000' }).get('serverUrl'), 'http://localhost:8000');
});

test('domena witryny obejmuje Nexus Home pod domeną główną', () => {
  assert.equal(siteHostname('app.danaco-nexus.pl'), 'danaco-nexus.pl');
  assert.equal(siteHostname('test-app.danaco-nexus.pl'), 'danaco-nexus.pl');
  assert.equal(siteHostname('danaco-nexus.pl'), 'danaco-nexus.pl');
  assert.equal(siteHostname('localhost'), 'localhost');
  assert.equal(siteHostname('127.0.0.1'), '127.0.0.1');
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
