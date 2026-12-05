// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/application.ts
// Responsibility:   Implements application.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { resolve } from 'node:path';

/** The binary under test: `DANACO_NEXUS_1_E2E_APPLICATION`, else the `pnpm build:e2e` output of `src-tauri/target`. */
export const application =
  process.env['DANACO_NEXUS_1_E2E_APPLICATION'] ??
  resolve(import.meta.dirname, '../src-tauri/target/release/nexus-mail-desktop');

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
