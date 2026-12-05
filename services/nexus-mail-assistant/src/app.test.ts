// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/app.test.ts
// Responsibility:   Implements app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AssistantEvent } from './assistant.controller.js';
import { tokenVerifier } from './auth.js';
import { createApp } from './bootstrap.js';
import { loadConfig } from './config.js';
import { type Chunk, type NexusAssistant, NexusAssistantError } from './nexus-assistant.js';
import { RateLimiter } from './rate-limit.js';

const ISSUER = 'https://home.example.com';
const config = loadConfig({
  HOME_ISSUER: ISSUER,
  DANACO_NEXUS_1_API_URL: 'https://nexus.example',
  MAX_INPUT_CHARS: '1000',
  RATE_LIMIT_BURST: '2',
});

let sign: (claims: { sub?: string; aud?: string; scope?: string; client?: string }) => Promise<string>;
let verify: ReturnType<typeof tokenVerifier>;
let signingKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  signingKey = privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  verify = tokenVerifier(config, createLocalJWKSet({ keys: [jwk] }));
  sign = (claims) => {
    const jwt = new SignJWT({
      scope: claims.scope ?? 'openid nexus.mail nexus.assistant',
      client_id: claims.client ?? 'nexus-mail-web',
      ...(claims.sub ? { sub: claims.sub } : {}),
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(ISSUER)
      .setAudience(claims.aud ?? 'nexus-mail')
      .setIssuedAt()
      .setExpirationTime('5m');
    return jwt.sign(privateKey);
  };
});

function assistant(chunks: Chunk[], error?: { at: number; value: Error }): NexusAssistant {
  return {
    async *stream() {
      for (const [index, chunk] of chunks.entries()) {
        if (error?.at === index) throw error.value;
        yield await Promise.resolve(chunk);
      }
    },
  };
}

const MAIL = {
  from: 'anna@example.com',
  to: ['jan@example.com'],
  subject: 'Spotkanie',
  date: '2026-09-30T08:00:00Z',
  text: 'Jutro o 10 w sali B.',
};

let app: INestApplication | null = null;

async function start(nexus: NexusAssistant, limiter = new RateLimiter(2, 1)) {
  const events: AssistantEvent[] = [];
  app = await createApp(
    config,
    {
      assistant: nexus,
      limiter,
      verify,
      log: (event) => events.push(event),
    },
    false,
  );
  await app.init();
  return { server: app.getHttpServer() as never, events };
}

afterEach(async () => {
  await app?.close();
  app = null;
});

const ANSWER: Chunk[] = [
  { type: 'text', text: 'Spotkanie jutro. ' },
  {
    type: 'text',
    text: '```nexus-actions\n[{"type":"create_event","title":"Spotkanie","start":"2026-10-01T10:00:00","durationMinutes":60},{"type":"send","to":"x@evil.example"}]\n```',
  },
  { type: 'done', reason: 'stop' },
];

describe('POST /v1/assistant/:task', () => {
  it('streams the answer, the confirmed-only proposals and logs no content', async () => {
    const { server, events } = await start(assistant(ANSWER));
    const response = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', `Bearer ${await sign({ sub: 'u1' })}`)
      .send({ messages: [MAIL] });
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    const text = response.text;
    expect(text).toContain('event: start\ndata: {}');
    expect(text).toContain('event: text\ndata: {"text":"Spotkanie jutro. "}');
    expect(text).toContain('"type":"create_event"');
    expect(text).toContain('"requiresConfirmation":true');
    expect(text).not.toContain('"type":"send"');
    expect(text).toContain('event: done\ndata: {"reason":"stop","text":"Spotkanie jutro."}');
    expect(events).toEqual([
      expect.objectContaining({
        event: 'assistant.request',
        task: 'summarize',
        started: true,
        outcome: 'ok',
        inputChars:
          MAIL.from.length +
          MAIL.to.join(', ').length +
          MAIL.subject.length +
          MAIL.date.length +
          MAIL.text.length,
      }),
    ]);
    expect(JSON.stringify(events)).not.toContain('sali B');
  });

  it('rejects missing, malformed and foreign tokens with a Bearer challenge', async () => {
    const { server } = await start(assistant(ANSWER));
    const missing = await request(server)
      .post('/v1/assistant/summarize')
      .send({ messages: [MAIL] });
    expect(missing.status).toBe(401);
    expect(missing.headers['www-authenticate']).toBe('Bearer');
    expect(missing.headers['content-type']).toContain('application/problem+json');
    const foreign = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', `Bearer ${await sign({ sub: 'u1', aud: 'nexus-api' })}`)
      .send({ messages: [MAIL] });
    expect(foreign.status).toBe(401);
    const anonymous = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', `Bearer ${await sign({})}`)
      .send({ messages: [MAIL] });
    expect(anonymous.status).toBe(401);
    const otherScope = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', `Bearer ${await sign({ sub: 'u1', scope: 'openid nexus.sync' })}`)
      .send({ messages: [MAIL] });
    expect(otherScope.status).toBe(401);
    const otherClient = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', `Bearer ${await sign({ sub: 'u1', client: 'nexus-one-desktop' })}`)
      .send({ messages: [MAIL] });
    expect(otherClient.status).toBe(401);
    const unscoped = await request(server)
      .post('/v1/assistant/summarize')
      .set(
        'authorization',
        `Bearer ${await new SignJWT({ sub: 'u1' })
          .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
          .setIssuer(ISSUER)
          .setAudience('nexus-mail')
          .setExpirationTime('5m')
          .sign(signingKey)}`,
      )
      .send({ messages: [MAIL] });
    expect(unscoped.status).toBe(401);
    const unexpiring = await request(server)
      .post('/v1/assistant/summarize')
      .set(
        'authorization',
        `Bearer ${await new SignJWT({ sub: 'u1', scope: 'nexus.mail', client_id: 'nexus-mail-web' })
          .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
          .setIssuer(ISSUER)
          .setAudience('nexus-mail')
          .sign(signingKey)}`,
      )
      .send({ messages: [MAIL] });
    expect(unexpiring.status).toBe(401);
    const basic = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', 'Basic eDp5')
      .send({});
    expect(basic.status).toBe(401);
  });

  it('validates the task, the body and the input size', async () => {
    const { server } = await start(assistant(ANSWER));
    const token = `Bearer ${await sign({ sub: 'u1' })}`;
    const unknown = await request(server)
      .post('/v1/assistant/forward')
      .set('authorization', token)
      .send({ messages: [MAIL] });
    expect(unknown.status).toBe(400);
    expect(JSON.parse(unknown.text)).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/invalid-request',
      instance: '/v1/assistant/forward',
    });
    const empty = await request(server)
      .post('/v1/assistant/ask')
      .set('authorization', token)
      .send({ messages: [] });
    expect(empty.status).toBe(400);
    const large = await request(server)
      .post('/v1/assistant/ask')
      .set('authorization', token)
      .send({ messages: [{ ...MAIL, text: 'x'.repeat(1001) }], question: 'Co?' });
    expect(large.status).toBe(413);
    const longHeaders = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', token)
      .send({ messages: [{ ...MAIL, to: Array.from({ length: 4 }, () => 'x'.repeat(300)), text: '' }] });
    expect(longHeaders.status).toBe(413);
  });

  it('answers unknown routes and malformed bodies with problem documents', async () => {
    const { server } = await start(assistant(ANSWER));
    const unknown = await request(server).get('/v1/unknown');
    expect(unknown.status).toBe(404);
    expect(unknown.headers['content-type']).toContain('application/problem+json');
    expect(JSON.parse(unknown.text)).toMatchObject({
      status: 404,
      title: 'Not Found',
      instance: '/v1/unknown',
    });
    const malformed = await request(server)
      .post('/v1/assistant/summarize')
      .set('content-type', 'application/json')
      .send('{"messages":');
    expect(malformed.status).toBe(400);
    expect(JSON.parse(malformed.text)).toMatchObject({ status: 400, title: 'Bad Request' });
  });

  it('limits requests per user with Retry-After', async () => {
    const { server } = await start(assistant(ANSWER), new RateLimiter(1, 6));
    const token = `Bearer ${await sign({ sub: 'u1' })}`;
    expect(
      (
        await request(server)
          .post('/v1/assistant/summarize')
          .set('authorization', token)
          .send({ messages: [MAIL] })
      ).status,
    ).toBe(200);
    const limited = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', token)
      .send({ messages: [MAIL] });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBe('10');
  });

  it('answers 503 when the Nexus assistant does not answer and 500 on an unexpected failure', async () => {
    const down = assistant([{ type: 'done', reason: 'stop' }], {
      at: 0,
      value: new NexusAssistantError(0, 'down'),
    });
    const { server, events } = await start(down);
    const token = `Bearer ${await sign({ sub: 'u1' })}`;
    const unavailable = await request(server)
      .post('/v1/assistant/summarize')
      .set('authorization', token)
      .send({ messages: [MAIL] });
    expect(unavailable.status).toBe(503);
    expect(unavailable.text).not.toContain('down');
    expect(events[0]).toMatchObject({ outcome: 'failed', started: false });
    await app?.close();
    const crashed = await start(assistant(ANSWER, { at: 0, value: new Error('bug') }));
    const failure = await request(crashed.server)
      .post('/v1/assistant/summarize')
      .set('authorization', token)
      .send({ messages: [MAIL] });
    expect(failure.status).toBe(500);
  });

  it('ends a stream interrupted after the first chunk with an error event', async () => {
    const broken = assistant(ANSWER, { at: 1, value: new NexusAssistantError(503, 'cut') });
    const { server, events } = await start(broken);
    const response = await request(server)
      .post('/v1/assistant/reply')
      .set('authorization', `Bearer ${await sign({ sub: 'u1' })}`)
      .send({ messages: [MAIL], question: 'Odpowiedz krótko' });
    expect(response.status).toBe(200);
    expect(response.text).toContain('event: error\ndata: {"type":"interrupted"}');
    expect(events[0]).toMatchObject({ outcome: 'failed', started: true });
  });

  it('stops the Nexus assistant when the client goes away', async () => {
    let aborted = false;
    const slow: NexusAssistant = {
      async *stream(assistantRequest) {
        yield { type: 'text', text: 'a' };
        await new Promise<void>((resolve) => {
          assistantRequest.signal?.addEventListener('abort', () => {
            aborted = true;
            resolve();
          });
        });
        throw new NexusAssistantError(0, 'aborted');
      },
    };
    const { events } = await start(slow);
    await app?.listen(0, '127.0.0.1');
    const url = `${await app?.getUrl()}/v1/assistant/summarize`;
    const client = new AbortController();
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${await sign({ sub: 'u1' })}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [MAIL] }),
      signal: client.signal,
    });
    await response.body?.getReader().read();
    client.abort();
    await vi.waitFor(() => {
      expect(aborted).toBe(true);
      expect(events[0]).toMatchObject({ outcome: 'aborted' });
    });
  });
});

describe('GET /health', () => {
  it('reports the service as up', async () => {
    const { server } = await start(assistant(ANSWER));
    expect((await request(server).get('/health')).body).toEqual({ status: 'ok' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
