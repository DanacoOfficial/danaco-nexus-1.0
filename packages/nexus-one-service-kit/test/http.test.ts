// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/http.test.ts
// Responsibility:   Implements http.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { Controller, Get, HttpException, Module, Post } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodQuery,
  ApiZodResponse,
  buildOpenApiDocument,
  createLogger,
  createService,
  CurrentPrincipal,
  DomainError,
  HealthModule,
  JwtAuthGuard,
  JwtVerifier,
  NotFoundError,
  Public,
  RateLimitedError,
  RequireScopes,
  ZodBody,
  ZodQuery,
  type Principal,
} from '../src/index';

const echoSchema = z.object({ name: z.string().min(2), age: z.number().int().optional() });
const querySchema = z.object({ q: z.string(), limit: z.coerce.number().optional() });
const logLines: Record<string, unknown>[] = [];
const logger = createLogger(
  'test',
  'eu-central-1',
  'info',
  new Writable({
    write(chunk, _e, done) {
      logLines.push(JSON.parse(chunk.toString()));
      done();
    },
  }),
);

@Controller('t')
class TestController {
  @Public() @Get('domain') domain() {
    throw new NotFoundError('Widget');
  }
  @Public() @Get('server-domain') serverDomain() {
    throw new DomainError('dependency_down', 502, 'Upstream failed');
  }
  @Public() @Get('http') http() {
    throw new HttpException('Teapot', 418);
  }
  @Public() @Get('http-unauthorized') httpUnauthorized() {
    throw new HttpException('No', 401);
  }
  @Public() @Get('http-500') http500() {
    throw new HttpException('Boom', 503);
  }
  @Public() @Get('crash') crash() {
    throw new Error('secret internal detail');
  }
  @Public() @Get('limited') limited() {
    throw new RateLimitedError(7);
  }
  @Public()
  @Post('echo')
  @ApiZodBody(echoSchema, 'Echo')
  @ApiZodResponse(201, echoSchema, 'Echoed')
  @ApiProblems(422)
  echo(@ZodBody(echoSchema) body: z.infer<typeof echoSchema>) {
    return body;
  }
  @Public() @Get('search') @ApiZodQuery(querySchema) search(
    @ZodQuery(querySchema) query: z.infer<typeof querySchema>,
  ) {
    return query;
  }
  @Get('me') me(@CurrentPrincipal() principal: Principal) {
    return principal;
  }
  @Get('admin') @RequireScopes('admin') admin() {
    return { ok: true };
  }
}

let app: NestFastifyApplication;
let sign: (claims: Record<string, unknown>, expiresIn?: string) => Promise<string>;
const revoked = new Set<string>();

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'EdDSA' };
  sign = (claims, expiresIn = '5m') =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: 'k1' })
      .setIssuer('https://account.test')
      .setAudience('cloud')
      .setIssuedAt()
      .setExpirationTime(expiresIn)
      .sign(privateKey);
  const verifier = new JwtVerifier({
    issuer: 'https://account.test',
    audience: 'cloud',
    jwks: { keys: [jwk] },
    revocations: {
      exists: async (key: string) => (revoked.has(key.replace('revoked_session:', '')) ? 1 : 0),
    } as never,
  });

  @Module({
    imports: [HealthModule.register({ database: async () => undefined })],
    controllers: [TestController],
    providers: [
      { provide: JwtVerifier, useValue: verifier },
      {
        provide: APP_GUARD,
        useFactory: (r: Reflector) => new JwtAuthGuard(verifier, r),
        inject: [Reflector],
      },
    ],
  })
  class TestModule {}

  app = await createService(TestModule, { logger, corsOrigins: ['https://portal.test'] });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app.close();
});

const inject = (options: Parameters<NestFastifyApplication['inject']>[0]) => app.inject(options);

describe('problem details', () => {
  it('serialises domain errors with type, code and instance', async () => {
    const res = await inject({ method: 'GET', url: '/t/domain?x=1' });
    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.json()).toEqual({
      type: 'https://docs.nexus-one.app/problems/not_found',
      title: 'Resource not found',
      status: 404,
      code: 'not_found',
      detail: 'Widget does not exist',
      instance: '/t/domain',
    });
  });

  it('logs 5xx domain errors', async () => {
    const res = await inject({ method: 'GET', url: '/t/server-domain' });
    expect(res.statusCode).toBe(502);
    expect(logLines.some((l) => l.msg === 'Upstream failed')).toBe(true);
  });

  it('maps HttpExceptions and unknown routes', async () => {
    expect((await inject({ method: 'GET', url: '/t/http' })).json()).toMatchObject({
      status: 418,
      code: 'http_error',
      title: 'Teapot',
    });
    expect((await inject({ method: 'GET', url: '/t/http-unauthorized' })).json()).toMatchObject({
      code: 'unauthenticated',
    });
    expect((await inject({ method: 'GET', url: '/t/http-500' })).json()).toMatchObject({
      status: 503,
      code: 'internal_error',
    });
    expect((await inject({ method: 'GET', url: '/nope' })).json()).toMatchObject({
      status: 404,
      code: 'not_found',
    });
  });

  it('hides internal details of unexpected errors and logs them', async () => {
    const res = await inject({ method: 'GET', url: '/t/crash' });
    expect(res.json()).toEqual({
      type: 'https://docs.nexus-one.app/problems/internal_error',
      title: 'Internal server error',
      status: 500,
      code: 'internal_error',
      instance: '/t/crash',
    });
    expect(res.body).not.toContain('secret internal detail');
    expect(logLines.some((l) => l.msg === 'unhandled error')).toBe(true);
  });

  it('adds Retry-After to rate limit errors', async () => {
    const res = await inject({ method: 'GET', url: '/t/limited' });
    expect(res.statusCode).toBe(429);
    expect(res.headers['retry-after']).toBe('7');
  });
});

describe('validation', () => {
  it('returns 422 with JSON pointers for invalid bodies', async () => {
    const res = await inject({ method: 'POST', url: '/t/echo', payload: { name: 'x', age: 1.5 } });
    expect(res.statusCode).toBe(422);
    expect(res.json().errors.map((e: { pointer: string }) => e.pointer)).toEqual(['/name', '/age']);
  });

  it('passes parsed values to handlers', async () => {
    expect(
      (await inject({ method: 'POST', url: '/t/echo', payload: { name: 'Ada' } })).json(),
    ).toEqual({ name: 'Ada' });
    expect((await inject({ method: 'GET', url: '/t/search?q=a&limit=5' })).json()).toEqual({
      q: 'a',
      limit: 5,
    });
  });
});

describe('HTTP hardening', () => {
  it('sets security headers and a request id on every response', async () => {
    const res = await inject({ method: 'GET', url: '/health/live' });
    expect(res.headers['content-security-policy']).toBe(
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toContain('max-age=63072000');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(logLines.some((l) => l.msg === 'request completed' && l.url === '/health/live')).toBe(
      true,
    );
  });

  it('keeps a well-formed incoming request id and replaces malformed ones', async () => {
    expect(
      (
        await inject({
          method: 'GET',
          url: '/health/live',
          headers: { 'x-request-id': 'abcdef12-trace' },
        })
      ).headers['x-request-id'],
    ).toBe('abcdef12-trace');
    expect(
      (await inject({ method: 'GET', url: '/health/live', headers: { 'x-request-id': 'bad id!' } }))
        .headers['x-request-id'],
    ).not.toBe('bad id!');
  });

  it('allows CORS only for configured origins', async () => {
    const allowed = await inject({
      method: 'OPTIONS',
      url: '/t/echo',
      headers: { origin: 'https://portal.test', 'access-control-request-method': 'POST' },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('https://portal.test');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    const denied = await inject({
      method: 'OPTIONS',
      url: '/t/echo',
      headers: { origin: 'https://evil.test', 'access-control-request-method': 'POST' },
    });
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('authentication', () => {
  it('requires a bearer token', async () => {
    expect((await inject({ method: 'GET', url: '/t/me' })).json()).toMatchObject({
      status: 401,
      code: 'unauthenticated',
    });
    expect(
      (
        await inject({ method: 'GET', url: '/t/me', headers: { authorization: 'Basic abc' } })
      ).json(),
    ).toMatchObject({ code: 'unauthenticated' });
  });

  it('exposes the verified principal', async () => {
    const token = await sign({
      sub: 'acc-1',
      sid: 'sess-1',
      scope: 'files.read admin',
      amr: ['pwd', 'otp'],
      plan: 'pro',
    });
    const res = await inject({
      method: 'GET',
      url: '/t/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.json()).toEqual({
      accountId: 'acc-1',
      sessionId: 'sess-1',
      scopes: ['files.read', 'admin'],
      amr: ['pwd', 'otp'],
      plan: 'pro',
    });
  });

  it('applies defaults for minimal service tokens', async () => {
    const token = await sign({ sub: 'svc', svc: 'account' });
    expect(
      (
        await inject({ method: 'GET', url: '/t/me', headers: { authorization: `Bearer ${token}` } })
      ).json(),
    ).toEqual({
      accountId: 'svc',
      sessionId: '',
      scopes: [],
      amr: [],
      plan: 'free',
      service: 'account',
    });
  });

  it('enforces scopes', async () => {
    const without = await sign({ sub: 'a', sid: 's', scope: 'files.read' });
    expect(
      (
        await inject({
          method: 'GET',
          url: '/t/admin',
          headers: { authorization: `Bearer ${without}` },
        })
      ).json(),
    ).toMatchObject({ status: 403, code: 'insufficient_scope' });
    const withScope = await sign({ sub: 'a', sid: 's', scope: 'admin' });
    expect(
      (
        await inject({
          method: 'GET',
          url: '/t/admin',
          headers: { authorization: `Bearer ${withScope}` },
        })
      ).json(),
    ).toEqual({ ok: true });
  });

  it('rejects expired, forged and revoked tokens', async () => {
    const expired = await sign({ sub: 'a', sid: 's' }, '-1m');
    expect(
      (
        await inject({
          method: 'GET',
          url: '/t/me',
          headers: { authorization: `Bearer ${expired}` },
        })
      ).json(),
    ).toMatchObject({ code: 'token_expired' });
    expect(
      (
        await inject({
          method: 'GET',
          url: '/t/me',
          headers: { authorization: 'Bearer abc.def.ghi' },
        })
      ).json(),
    ).toMatchObject({ code: 'invalid_token' });
    revoked.add('sess-9');
    const token = await sign({ sub: 'a', sid: 'sess-9' });
    expect(
      (
        await inject({ method: 'GET', url: '/t/me', headers: { authorization: `Bearer ${token}` } })
      ).json(),
    ).toMatchObject({ code: 'session_revoked' });
  });

  it('builds remote JWKS verifiers and accepts key resolvers', async () => {
    expect(
      new JwtVerifier({
        issuer: 'i',
        audience: 'a',
        jwks: new URL('https://account.test/.well-known/jwks.json'),
      }),
    ).toBeInstanceOf(JwtVerifier);
    const resolver = new JwtVerifier({
      issuer: 'https://account.test',
      audience: 'cloud',
      jwks: async () => {
        throw new Error('no key');
      },
    });
    await expect(resolver.verify(await sign({ sub: 'a' }))).rejects.toMatchObject({
      code: 'invalid_token',
    });
  });
});

describe('health and OpenAPI', () => {
  it('reports readiness', async () => {
    expect((await inject({ method: 'GET', url: '/health/ready' })).json()).toEqual({
      status: 'ok',
      checks: { database: 'ok' },
    });
  });

  it('generates an OpenAPI 3.1 document from zod schemas', () => {
    const document = buildOpenApiDocument(app, {
      title: 'Test',
      description: 'd',
      version: '1.0.0',
      serverUrl: 'https://api.test',
    });
    expect(document.openapi).toBe('3.1.0');
    const echo = document.paths['/t/echo']!.post!;
    expect(echo.operationId).toBe('Test_echo');
    expect(JSON.stringify(echo.requestBody)).toContain('"minLength":2');
    expect(Object.keys(echo.responses)).toEqual(expect.arrayContaining(['201', '422']));
    expect(
      document.paths['/t/search']!.get!.parameters!.map((p) => ('name' in p ? p.name : '')),
    ).toEqual(['q', 'limit']);
    expect(document.paths['/health/live']).toBeUndefined();
    expect(document.security).toEqual([{ bearer: [] }]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
