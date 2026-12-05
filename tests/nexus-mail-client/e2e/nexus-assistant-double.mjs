// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/nexus-assistant-double.mjs
// Responsibility:   Implements nexus-assistant-double.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Double of the Nexus assistant API for the E2E stack: the four calls the assistant service makes
// (conversation, message, run events, deletion). It answers with a fixed summary and echoes none of the
// page context, so the test can check that mail text reaches the assistant only as data.
import http from 'node:http';

const port = Number(process.env.E2E_PORT_NEXUS_API ?? 13005);
let sequence = 0;

const json = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
};

const server = http.createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
  if (request.method === 'GET' && pathname === '/health') {
    json(response, 200, { status: 'ok' });
    return;
  }
  if (!/^Bearer \S+$/.test(request.headers.authorization ?? '')) {
    json(response, 401, { error: 'unauthorized' });
    return;
  }
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
  });
  request.on('end', () => {
    if (request.method === 'POST' && pathname === '/api/conversations') {
      sequence += 1;
      json(response, 201, { id: `c${String(sequence)}` });
    } else if (request.method === 'POST' && /^\/api\/conversations\/[^/]+\/messages$/.test(pathname)) {
      const payload = JSON.parse(body || '{}');
      if (typeof payload.text !== 'string' || typeof payload.kontekst_strony?.tekst !== 'string') {
        json(response, 400, { error: 'invalid' });
        return;
      }
      json(response, 202, { run_id: `r${String(sequence)}` });
    } else if (request.method === 'GET' && /^\/api\/runs\/[^/]+\/events$/.test(pathname)) {
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      const events = [
        ['text.delta', { text: 'Narada zespołu w czwartek o 10:00 w sali B; ' }],
        ['text.delta', { text: 'trzeba przygotować raport kwartalny.' }],
        ['run.completed', {}],
      ];
      response.end(
        events.map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join(''),
      );
    } else if (request.method === 'DELETE' && /^\/api\/conversations\/[^/]+$/.test(pathname)) {
      json(response, 200, { ok: true });
    } else {
      json(response, 404, { error: 'not found' });
    }
  });
});

server.listen(port, '127.0.0.1');

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
