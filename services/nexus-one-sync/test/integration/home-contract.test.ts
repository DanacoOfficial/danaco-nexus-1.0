// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/home-contract.test.ts
// Responsibility:   Implements home-contract.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { decodeJwt } from 'jose';
import { HOME_APPLICATION, HOME_SYNC_AUDIENCE, HOME_SYNC_SCOPE } from '../../src/home/home.client';
import { loadAccountConfig } from '../../src/config';
import { startApp, type TestApp } from '../support/app';
import { FakeHome, HOME_APP_KEY } from '../support/home';

/**
 * Nexus One's side of the accounts contract (`contracts/schemas/accounts.openapi.yaml` in the repository, the single
 * source of truth). The path comes from DANACO_NEXUS_1_HOME_CONTRACT; the default is the file in the repository checkout.
 */
const CONTRACT =
  process.env.DANACO_NEXUS_1_HOME_CONTRACT ??
  'contracts/schemas/accounts.openapi.yaml';

interface Operation {
  operationId: string;
  security?: Record<string, unknown>[];
  parameters?: { name?: string; $ref?: string; in?: string; required?: boolean }[];
  responses: Record<string, unknown>;
}
const spec = parse(readFileSync(CONTRACT, 'utf8')) as {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, { enum?: string[] }> } & Record<string, unknown>;
};

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema({ $id: 'umowa', components: spec.components });
function validate(schema: string, value: unknown): string[] {
  const check = ajv.getSchema(`umowa#/components/schemas/${schema}`);
  if (!check) throw new Error(`The contract has no schema ${schema}`);
  return check(value) ? [] : (check.errors ?? []).map((e) => `${e.instancePath} ${e.message}`);
}

let home: FakeHome;
let t: TestApp;

beforeAll(async () => {
  home = await new FakeHome().start();
  t = await startApp({ DANACO_NEXUS_1_HOME_ISSUER: home.issuer, DANACO_NEXUS_1_HOME_APP_KEY: HOME_APP_KEY });
});
afterAll(async () => {
  await t.close();
  await home.stop();
});

describe('Nexus One against the accounts contract', () => {
  it('uses only operations the contract declares, with the credential the contract names', () => {
    const own = spec.paths['/api/access/me']!.get!;
    expect(own.security).toEqual([{ tokenDostepu: [] }]);
    const byAccount = spec.paths['/api/access/accounts/{konto_id}']!.get!;
    expect(byAccount.security).toEqual([{ kluczAplikacji: [] }]);
    expect(spec.paths['/.well-known/jwks.json']!.get).toBeDefined();
    // `aplikacja` is required on /ja; /konta takes the application from the key.
    expect(own.parameters).toContainEqual({ $ref: '#/components/parameters/Aplikacja' });
    expect(byAccount.parameters?.map((p) => p.name)).toEqual(['konto_id']);
  });

  it('names itself, its audience, scope and clients as the contract does', () => {
    const schemas = spec.components.schemas;
    expect(schemas.Aplikacja!.enum).toContain(HOME_APPLICATION);
    expect(schemas.Zakres!.enum).toContain(HOME_SYNC_SCOPE);
    const audiences = (
      spec.components.schemas.TokenDostepu as unknown as {
        properties: { aud: { oneOf: { enum?: string[] }[] } };
      }
    ).properties.aud.oneOf[0]!.enum;
    expect(audiences).toContain(HOME_SYNC_AUDIENCE);
    const defaults = loadAccountConfig({
      PORT: '8080',
      DANACO_NEXUS_1_REGION: 'eu-central-1',
      DATABASE_URL: 'postgres://u:p@db/n',
      VALKEY_URL: 'redis://c:6379',
      PUBLIC_ORIGIN: 'https://a.test',
      DANACO_NEXUS_1_KEK: `k1:${Buffer.alloc(32).toString('base64')}`,
    }).DANACO_NEXUS_1_HOME_CLIENT_IDS;
    for (const id of defaults) expect(schemas.IdentyfikatorKlienta!.enum).toContain(id);
  });

  it('shows the contract that the Home stand-in used by the tests speaks it', async () => {
    const sub = crypto.randomUUID();
    home.addAccount(sub);
    home.addAccount('00000000-0000-4000-8000-000000000001', { active: false });
    for (const [id, application] of [
      [sub, 'nexus-one'],
      ['00000000-0000-4000-8000-000000000001', 'nexus-one'],
      ['00000000-0000-4000-8000-000000000002', 'nexus-mail'],
    ] as const)
      expect(validate('Dostep', home.decision(id, application))).toEqual([]);
    expect(validate('ZestawKluczy', { keys: [home.jwk] })).toEqual([]);
    const access = decodeJwt(await home.syncToken(sub));
    expect(validate('TokenDostepu', { ...access, iss: home.issuer })).toEqual([]);
    const id = decodeJwt(await home.idToken(sub));
    expect(validate('TokenId', id)).toEqual([]);
  });

  it('rejects an answer that breaks the contract', () => {
    const answer = home.decision(crypto.randomUUID(), 'nexus-one');
    expect(validate('Dostep', { ...answer, dostep: 'tak' })).not.toEqual([]);
    expect(validate('Dostep', { ...answer, extra: 1 })).not.toEqual([]);
    expect(validate('Dostep', { ...answer, aplikacja: 'inna' })).not.toEqual([]);
  });

  it('sends the requests the contract describes', async () => {
    const sub = crypto.randomUUID();
    home.addAccount(sub);
    const exchange = await t.app.inject({
      method: 'POST',
      url: '/oauth2/v4/token',
      payload: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        client_id: 'nexus-browser',
        subject_token: await home.syncToken(sub),
        subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
        actor_token: await home.idToken(sub),
        actor_token_type: 'urn:ietf:params:oauth:token-type:id_token',
      }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(exchange.statusCode).toBe(200);
    const refresh = await t.app.inject({
      method: 'POST',
      url: '/oauth2/v4/token',
      payload: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: 'nexus-browser',
        refresh_token: exchange.json().refresh_token,
      }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(refresh.statusCode).toBe(200);
    const paths = home.requests.filter((r) => r.path.includes(sub)).concat(home.requests.slice(-2));
    const declared = Object.keys(spec.paths).map(
      (path) => new RegExp(`^${path.replace(/\{[^}]+\}/g, '[^/]+')}$`),
    );
    for (const request of new Set(paths)) {
      expect(declared.some((pattern) => pattern.test(request.path))).toBe(true);
      expect(request.authorization).toMatch(/^Bearer \S+$/);
    }
    const [own, byAccount] = home.requests.slice(-2);
    expect(own).toMatchObject({ path: '/api/access/me', application: HOME_APPLICATION });
    expect(byAccount!.authorization).toMatch(/^Bearer nxa_[A-Za-z0-9_-]{43}$/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
