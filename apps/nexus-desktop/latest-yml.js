#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/latest-yml.js
// Responsibility:   Implements latest-yml.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// latest.yml kanału aktualizacji z sumą podpisanego instalatora (buduj.sh podpisuje go po electron-builderze):
//   node desktop/latest-yml.js dist/Nexus-Desktop-Setup-1.3.0.exe

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const NAZWA = /^Nexus-Desktop-Setup-(\d{1,4}(?:\.\d{1,4}){1,3})\.exe$/;

function latestYml(installer, now = new Date()) {
  const name = path.basename(installer);
  const match = NAZWA.exec(name);
  if (!match) throw new Error(`Nazwa instalatora ${name} nie pasuje do Nexus-Desktop-Setup-<wersja>.exe.`);
  const data = fs.readFileSync(installer);
  const sha512 = createHash('sha512').update(data).digest('base64');
  return [
    `version: ${match[1]}`,
    'files:',
    `  - url: ${name}`,
    `    sha512: ${sha512}`,
    `    size: ${data.length}`,
    `path: ${name}`,
    `sha512: ${sha512}`,
    `releaseDate: '${now.toISOString()}'`,
    '',
  ].join('\n');
}

if (require.main === module) {
  const installer = process.argv[2];
  if (!installer) {
    console.error('Użycie: node desktop/latest-yml.js <Nexus-Desktop-Setup-wersja.exe>');
    process.exit(2);
  }
  const target = path.join(path.dirname(installer), 'latest.yml');
  fs.writeFileSync(target, latestYml(installer), 'utf8');
  console.log(target);
}

module.exports = { latestYml };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
