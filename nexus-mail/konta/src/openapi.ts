import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config/config.js';

// `then` and Nest lifecycle hooks stay undefined: the injector must see neither a promise nor hooks.
const PASSIVE_KEYS = new Set<PropertyKey>([
  'then',
  'onModuleInit',
  'onApplicationBootstrap',
  'onModuleDestroy',
  'beforeApplicationShutdown',
  'onApplicationShutdown',
]);

/** A collaborator that fails on use; the document needs controller metadata only. */
export function inert(): never {
  return new Proxy(
    {},
    {
      get: (_target, key) =>
        PASSIVE_KEYS.has(key)
          ? undefined
          : () => {
              throw new Error('not available while building the OpenAPI document');
            },
    },
  ) as never;
}

/**
 * OpenAPI 3.1 description of the REST API, built from controller metadata without a database, Valkey
 * or network. The OIDC endpoints are described by the provider's discovery document instead.
 */
export async function buildOpenApiDocument(config: AppConfig): Promise<OpenAPIObject> {
  const app = await NestFactory.create(
    AppModule.register(config, {
      database: inert(),
      valkey: inert(),
      mailTransport: inert(),
      fetch: inert(),
    }),
    { logger: false },
  );
  try {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Nexus Accounts')
        .setDescription(
          'Accounts, sign-in security, devices and privacy of the Nexus ecosystem. OAuth 2.1 / OpenID Connect ' +
            'endpoints are published under /oidc (discovery: /oidc/.well-known/openid-configuration). ' +
            'Errors use RFC 9457 Problem Details.',
        )
        .setVersion('0.1.0')
        .addBearerAuth()
        .build(),
    );
    document.openapi = '3.1.0';
    return document;
  } finally {
    await app.close();
  }
}
