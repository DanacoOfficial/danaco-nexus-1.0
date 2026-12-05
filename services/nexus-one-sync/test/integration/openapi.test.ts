// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/openapi.test.ts
// Responsibility:   Implements openapi.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { buildOpenApiDocument } from '@nexus/service-kit';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app';

// The contract is generated from the running controllers and committed, so clients generated from
// it (Nexus Home panel, other services) change only when the API does. `pnpm openapi` rewrites it.
const contractPath = fileURLToPath(new URL('../../openapi.json', import.meta.url));

describe('OpenAPI contract', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp();
  });
  afterAll(async () => t.close());

  it('matches the committed openapi.json', () => {
    const document = buildOpenApiDocument(t.app, {
      title: 'Nexus Account API',
      description:
        'Browser data of Nexus One accounts: Sync data, family filters and the Gaia-compatible token facade. Accounts and sign-in live at Nexus Home.',
      version: '1.0.0',
      serverUrl: 'https://account.nexus-one.app',
    });
    const text = `${JSON.stringify(document, null, 2)}\n`;
    if (process.env.DANACO_NEXUS_1_WRITE_OPENAPI === '1' || !existsSync(contractPath)) {
      writeFileSync(contractPath, text);
    }
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/v1/me/sync');
    expect(Object.keys(document.paths)).not.toContain('/v1/auth/login');
    expect(readFileSync(contractPath, 'utf8')).toBe(text);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
