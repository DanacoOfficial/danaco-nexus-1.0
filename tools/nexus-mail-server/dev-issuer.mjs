#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-server/dev-issuer.mjs
// Responsibility:   Implements dev-issuer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Stand-in for the control plane on its development port while no control plane runs there (dev-stack.sh up).
//
//   node scripts/dev-issuer.mjs <port>
//
// Stalwart checks every OIDC directory at a settings reload, and the development plan names the mail-token
// issuer of the control plane (http://127.0.0.1:<port>/mail-tokens). Without an answer the reload of
// `dev-stack.sh up` fails on a fresh .run/. This process serves the metadata document and a key set with a
// key generated at start, so the directory validates; no token is ever signed with it. Webhook deliveries
// of the plan are acknowledged and dropped. Integration tests run their own control planes on other ports.
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port <= 0) {
  process.stderr.write('usage: dev-issuer.mjs <port>\n');
  process.exit(2);
}

const issuer = `http://127.0.0.1:${String(port)}/mail-tokens`;
const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const key = { ...publicKey.export({ format: 'jwk' }), kid: randomUUID(), alg: 'ES256', use: 'sig' };

const documents = new Map([
  [
    '/mail-tokens/.well-known/openid-configuration',
    {
      issuer,
      jwks_uri: `${issuer}/jwks`,
      userinfo_endpoint: `${issuer}/userinfo`,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['ES256'],
      scopes_supported: ['mail'],
      claims_supported: ['sub', 'email', 'name'],
    },
  ],
  ['/mail-tokens/jwks', { keys: [key] }],
]);

const server = createServer((request, response) => {
  const path = new URL(request.url ?? '/', issuer).pathname;
  const body = request.method === 'GET' ? documents.get(path) : undefined;
  if (body) {
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  } else if (request.method === 'POST' && path === '/internal/webhooks/stalwart') {
    request.resume();
    response.writeHead(204).end();
  } else {
    response.writeHead(404).end();
  }
});

server.listen(port, '127.0.0.1');
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
