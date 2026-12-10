// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/webhook-body.test.ts
// Responsibility:   Implements webhook-body.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createServer, type IncomingMessage } from 'node:http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { webhookBody } from './webhook-body.js';

/** A server that answers with the length of the raw body the reader kept. */
function server(limit: number) {
  const read = webhookBody(limit);
  return createServer((incoming, response) => {
    read(incoming, response, (error) => {
      const raw = (incoming as IncomingMessage & { rawBody?: Buffer }).rawBody;
      response.end(error ? 'error' : `read ${String(raw?.length ?? -1)}`);
    });
  });
}

describe('webhook body', () => {
  it('keeps the raw bytes of a body within the limit', async () => {
    const response = await request(server(1024))
      .post('/')
      .set('content-type', 'application/json')
      .send('"x"')
      .expect(200);
    expect(response.text).toBe('read 3');
  });

  it('answers 413 above the limit without passing the request on', async () => {
    const response = await request(server(1024))
      .post('/')
      .set('content-type', 'application/json')
      .send(`"${'x'.repeat(2048)}"`)
      .expect(413);
    expect(response.text).toContain('Content Too Large');
  });

  it('leaves other methods and other content types to the next handler', async () => {
    expect((await request(server(1024)).get('/').expect(200)).text).toBe('read -1');
    const text = await request(server(1024))
      .post('/')
      .set('content-type', 'text/plain')
      .send('x')
      .expect(200);
    expect(text.text).toBe('read -1');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
