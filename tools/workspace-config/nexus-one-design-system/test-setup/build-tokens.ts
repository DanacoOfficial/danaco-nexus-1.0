// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/workspace-config/nexus-one-design-system/test-setup/build-tokens.ts
// Responsibility:   Implements build-tokens.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Tests read the generated outputs, so they always run against a fresh token build.
export default function setup() {
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL('../../../../packages/nexus-one-design-system-tokens/scripts/build.mjs', import.meta.url))],
    {
      stdio: 'inherit',
    },
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
