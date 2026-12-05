// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/contract.test.ts
// Responsibility:   Implements contract.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { AccountClient, startApp, type TestApp } from '../support/app';

/**
 * The OpenAPI document is generated from zod response schemas, and clients are generated from the
 * document; this test proves real responses satisfy those schemas, so the contract cannot drift.
 */
let t: TestApp;

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => t.close());

type Operation = { responses?: Record<string, { content?: Record<string, { schema?: unknown }> }> };

/** Validates a response body against the JSON Schema published for that operation and status. */
async function conforms(path: string, method: string, status: number, body: unknown) {
  const { buildOpenApiDocument } = await import('@nexus/service-kit');
  const document = buildOpenApiDocument(t.app, {
    title: 'x',
    description: 'x',
    version: '1',
    serverUrl: 'https://x.test',
  });
  const operation = (document.paths[path] as Record<string, Operation>)[method];
  const schema = operation?.responses?.[String(status)]?.content?.['application/json']?.schema;
  expect(schema, `${method.toUpperCase()} ${path} ${status} has a documented schema`).toBeDefined();
  const { z: zod } = await import('zod');
  const validator = zod.fromJSONSchema(
    schema as Parameters<typeof zod.fromJSONSchema>[0],
  ) as z.ZodType;
  const parsed = validator.safeParse(body);
  expect(parsed.success, `${method.toUpperCase()} ${path}: ${parsed.error?.message}`).toBe(true);
}

describe('response contracts', () => {
  it('match the published schemas for the browser data endpoints', async () => {
    const parent = await AccountClient.create(t, 'Parent');
    const child = await AccountClient.create(t, 'Child');
    const sync = await parent.request('GET', '/v1/me/sync');
    expect(sync.status).toBe(200);
    await conforms('/v1/me/sync', 'get', 200, sync.json);

    const invite = await parent.request('POST', '/v1/me/family/invites');
    expect(invite.status).toBe(410);
    for (const [client, path] of [
      [parent, '/v1/me/family/children'],
      [child, '/v1/me/family/parents'],
    ] as const) {
      const listed = await client.request('GET', path);
      expect(listed.status).toBe(200);
      await conforms(path, 'get', 200, listed.json);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
