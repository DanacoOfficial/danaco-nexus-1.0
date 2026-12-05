// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-styles/scripts/build-css.mjs
// Responsibility:   Implements build-css.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Writes dist/nexus.css: tokens, document base and all component rules in one stylesheet for
// portals (React) and documentation. Lit components adopt componentCss in their shadow roots.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baseCss, componentCss } from '../dist/lib/index.js';

const tokens = readFileSync(fileURLToPath(import.meta.resolve('@nexus/tokens/css')), 'utf8');
const target = fileURLToPath(new URL('../dist/nexus.css', import.meta.url));
mkdirSync(target.slice(0, target.lastIndexOf('/')), { recursive: true });
writeFileSync(target, `${tokens}\n${baseCss}\n${componentCss}\n`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
