// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/login-home/services.mjs
// Responsibility:   Implements services.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Services of the sign-in E2E without the mail server (uruchom.sh): the control plane and admin-api
// from their builds on in-memory databases, with a mail-server double; tokens are checked for real
// against the local Nexus Home. Next to them a JMAP double that accepts only mail tokens the control
// plane signed: checked by its userinfo (signature, issuer, audience, expiry) and the `mail` scope.
import http from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};
const ROOT = new URL('../../../../', import.meta.url).pathname;
const SERVER = `${ROOT}services/nexus-mail-control-plane/dist`;
const ADMIN = `${ROOT}services/nexus-mail-admin-api/dist`;

// Nest needs reflect-metadata before the first decorated class; it is a dependency of the services.
const fromServer = createRequire(`${SERVER}/../package.json`);
await import(pathToFileURL(fromServer.resolve('reflect-metadata')).href);

const controlPlanePort = Number(required('E2E_PORT_CONTROL_PLANE'));
const adminApiPort = Number(required('E2E_PORT_ADMIN_API'));
const jmapPort = Number(required('E2E_PORT_JMAP'));
const controlPlaneUrl = `http://127.0.0.1:${controlPlanePort}`;
const serviceToken = required('E2E_SERVICE_TOKEN');

async function startControlPlane() {
  const { createApp } = await import(`${SERVER}/bootstrap.js`);
  const { loadConfig } = await import(`${SERVER}/config.js`);
  const { migrate } = await import(`${SERVER}/database/database.js`);
  const { homeAccounts, homeTokenVerifier } = await import(`${SERVER}/home.js`);
  const { FakeDns, memoryPool } = await import(`${SERVER}/test-support/harness.js`);
  const { FakeStalwart } = await import(`${SERVER}/test-support/fake-stalwart.js`);
  const { productionDependencies } = await import(`${SERVER}/app.module.js`);
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://e2e@127.0.0.1/e2e',
    STALWART_URL: `http://127.0.0.1:${jmapPort}`,
    STALWART_API_KEY: 'api_e2e',
    SERVICE_TOKENS: serviceToken,
    WEBHOOK_SECRET: required('E2E_WEBHOOK_SECRET'),
    HOME_ISSUER: required('HOME_ISSUER'),
    HOME_APP_KEY: required('E2E_HOME_APP_KEY'),
    MAIL_TOKEN_ISSUER: `${controlPlaneUrl}/mail-tokens`,
    MAIL_TOKEN_SIGNING_KEY: required('E2E_MAIL_TOKEN_KEY'),
    SYSTEM_DOMAINS: 'example.com',
    SELF_SERVICE_DOMAINS: 'example.com',
    REPORT_DOMAIN: 'example.com',
    MAIL_HOST: 'mail.example.com',
    WEB_HOST: 'mail.example.com',
    MAIL_HOST_IPV4: '127.0.0.1',
    PROBATION_DAYS: '0',
  });
  const pool = memoryPool();
  await migrate(pool);
  const app = await createApp(
    config,
    {
      // Dependencies the scenario does not replace (logout tokens, certificates, external mail, push) are the
      // production ones; the database pool of productionDependencies stays unused.
      ...productionDependencies(config),
      pool,
      stalwart: new FakeStalwart(),
      dns: new FakeDns().query,
      clock: () => new Date(),
      verifyAccessToken: homeTokenVerifier(config),
      home: homeAccounts(config),
    },
    false,
  );
  await app.listen(controlPlanePort, '127.0.0.1');
  const created = await fetch(`${controlPlaneUrl}/v1/domains`, {
    method: 'POST',
    headers: { authorization: `Bearer ${serviceToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'example.com' }),
  });
  if (!created.ok) throw new Error(`domain example.com: HTTP ${created.status}`);
}

async function startAdminApi() {
  const { createApp } = await import(`${ADMIN}/bootstrap.js`);
  const { loadConfig } = await import(`${ADMIN}/config.js`);
  const { tokenVerifier } = await import(`${ADMIN}/auth.js`);
  const { PortalService } = await import(`${ADMIN}/portal.service.js`);
  const { AuditStore, RoleStore } = await import(`${ADMIN}/stores.js`);
  const { ControlPlaneClient, HomeClient } = await import(`${ADMIN}/upstream.js`);
  const { memoryDatabase } = await import(`${ADMIN}/test-support/database.js`);
  const config = loadConfig({
    DATABASE_URL: 'postgres://e2e@127.0.0.1/e2e',
    HOME_ISSUER: required('HOME_ISSUER'),
    HOME_APP_KEY: required('E2E_HOME_APP_KEY'),
    PLATFORM_OWNERS: required('E2E_PLATFORM_OWNER'),
    CONTROL_PLANE_URL: controlPlaneUrl,
    CONTROL_PLANE_TOKEN: serviceToken,
  });
  const db = await memoryDatabase();
  const portal = new PortalService(
    new RoleStore(db),
    new AuditStore(db),
    new ControlPlaneClient(config.CONTROL_PLANE_URL, config.CONTROL_PLANE_TOKEN),
    new HomeClient({ issuer: config.HOME_ISSUER, appKey: config.HOME_APP_KEY }),
    config.PLATFORM_OWNERS,
  );
  const app = await createApp({ portal, verify: tokenVerifier(config) }, false);
  await app.listen(adminApiPort, '127.0.0.1');
}

/** Generic answers of a JMAP account with one empty Inbox; enough for the webmail to open. */
function answer([method, args, tag], accountId) {
  const [type, operation] = method.split('/');
  const base = { accountId: args.accountId ?? accountId };
  if (method === 'Mailbox/get') {
    const inbox = {
      id: 'inbox',
      name: 'Inbox',
      parentId: null,
      role: 'inbox',
      sortOrder: 0,
      totalEmails: 0,
      unreadEmails: 0,
      totalThreads: 0,
      unreadThreads: 0,
      isSubscribed: true,
      myRights: Object.fromEntries(
        [
          'mayReadItems',
          'mayAddItems',
          'mayRemoveItems',
          'maySetSeen',
          'maySetKeywords',
          'mayCreateChild',
          'mayRename',
          'mayDelete',
          'maySubmit',
        ].map((right) => [right, true]),
      ),
    };
    return [method, { ...base, state: 's0', list: [inbox], notFound: [] }, tag];
  }
  if (operation === 'get') return [method, { ...base, state: 's0', list: [], notFound: [] }, tag];
  if (operation === 'query')
    return [
      method,
      { ...base, queryState: 'q0', canCalculateChanges: false, position: 0, ids: [], total: 0 },
      tag,
    ];
  if (operation === 'changes')
    return [
      method,
      {
        ...base,
        oldState: args.sinceState,
        newState: 's0',
        hasMoreChanges: false,
        created: [],
        updated: [],
        destroyed: [],
      },
      tag,
    ];
  return [`${type}/${operation}`, { ...base, oldState: 's0', newState: 's0' }, tag];
}

async function mailAddress(header) {
  const token = header.replace(/^Bearer /, '');
  const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8') || '{}');
  if (claims.scope !== 'mail' || claims.aud !== 'nexus-mail') return null;
  const response = await fetch(`${controlPlaneUrl}/mail-tokens/userinfo`, {
    headers: { authorization: header },
  });
  return response.ok ? (await response.json()).email : null;
}

function startJmapDouble() {
  const seen = [];
  const server = http.createServer(async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (request.url === '/e2e/seen') return send(200, seen);
    const email = await mailAddress(request.headers.authorization ?? '').catch(() => null);
    if (!email) return send(401, { type: 'about:blank', status: 401 });
    if (!seen.includes(email)) seen.push(email);
    const accountId = 'acc1';
    if (request.url === '/.well-known/jmap') {
      response.writeHead(307, { location: '/jmap/session' });
      return response.end();
    }
    if (request.url === '/jmap/session') {
      return send(200, {
        capabilities: {
          'urn:ietf:params:jmap:core': {
            maxSizeUpload: 50_000_000,
            maxConcurrentUpload: 4,
            maxSizeRequest: 10_000_000,
            maxConcurrentRequests: 4,
            maxCallsInRequest: 16,
            maxObjectsInGet: 500,
            maxObjectsInSet: 500,
            collationAlgorithms: [],
          },
          'urn:ietf:params:jmap:mail': {},
          'urn:ietf:params:jmap:submission': {},
        },
        accounts: {
          [accountId]: {
            name: email,
            isPersonal: true,
            isReadOnly: false,
            accountCapabilities: { 'urn:ietf:params:jmap:mail': {}, 'urn:ietf:params:jmap:submission': {} },
          },
        },
        primaryAccounts: {
          'urn:ietf:params:jmap:mail': accountId,
          'urn:ietf:params:jmap:submission': accountId,
        },
        username: email,
        apiUrl: `http://127.0.0.1:${jmapPort}/jmap/`,
        downloadUrl: `http://127.0.0.1:${jmapPort}/jmap/download/{accountId}/{blobId}/{name}?accept={type}`,
        uploadUrl: `http://127.0.0.1:${jmapPort}/jmap/upload/{accountId}/`,
        eventSourceUrl: `http://127.0.0.1:${jmapPort}/jmap/eventsource/?types={types}&closeafter={closeafter}&ping={ping}`,
        state: 'session0',
      });
    }
    if (request.url?.startsWith('/jmap') && request.method === 'POST') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      return send(200, {
        methodResponses: body.methodCalls.map((call) => answer(call, accountId)),
        sessionState: 'session0',
      });
    }
    return send(404, { type: 'about:blank', status: 404 });
  });
  return new Promise((resolve) => server.listen(jmapPort, '127.0.0.1', resolve));
}

await startControlPlane();
await startAdminApi();
await startJmapDouble();
process.stdout.write('services ready\n');

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
