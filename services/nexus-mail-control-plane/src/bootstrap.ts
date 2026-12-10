// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/bootstrap.ts
// Responsibility:   Implements bootstrap.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { INestApplication, LoggerService } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, type ControlPlaneDependencies } from './app.module.js';
import type { AppConfig } from './config.js';
import { WEBHOOK_PATH, webhookBody } from './trace/webhook-body.js';

/** Structured JSON lines on stdout; callers must not pass message content or personal data. */
export class JsonLogger implements LoggerService {
  constructor(private readonly write: (line: string) => void = (line) => process.stdout.write(`${line}\n`)) {}

  private emit(level: string, message: unknown, context?: unknown): void {
    const fields = typeof message === 'object' && message !== null ? message : { message: String(message) };
    this.write(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        service: 'control-plane',
        ...(typeof context === 'string' ? { context } : {}),
        ...fields,
      }),
    );
  }

  log(message: unknown, context?: unknown): void {
    this.emit('info', message, context);
  }
  error(message: unknown, _trace?: unknown, context?: unknown): void {
    this.emit('error', message, context);
  }
  warn(message: unknown, context?: unknown): void {
    this.emit('warn', message, context);
  }
  debug(message: unknown, context?: unknown): void {
    this.emit('debug', message, context);
  }
  verbose(message: unknown, context?: unknown): void {
    this.emit('verbose', message, context);
  }
}

export async function createApp(
  config: AppConfig,
  dependencies: ControlPlaneDependencies,
  logger: LoggerService | false = new JsonLogger(),
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config, dependencies), {
    rawBody: true,
    logger,
  });
  // Stalwart batches of webhook events have their own reader and limit, ahead of the parsers of the API.
  app.use(WEBHOOK_PATH, webhookBody());
  // Stalwart delivers webhook events in batches that exceed the 100 kB default of body-parser.
  app.useBodyParser('json', { limit: '8mb' });
  // Outlook autodiscover posts its request as XML.
  app.useBodyParser('text', { type: ['text/xml', 'application/xml'], limit: '16kb' });
  app.disable('x-powered-by');
  // The key directory is public content that the webmail reads from the browser (ADR-0078): the header goes on
  // every answer of the directory, errors included, or the browser reports a missing key as a network failure.
  app.use(
    '/.well-known/openpgpkey',
    (_request: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) => {
      response.setHeader('access-control-allow-origin', '*');
      next();
    },
  );
  // Without this the address of every caller behind the gateway is the gateway's own.
  app.set('trust proxy', config.TRUSTED_PROXY_HOPS);
  return app;
}

export function openApiDocument(app: INestApplication): OpenAPIObject {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Nexus Mail control plane')
      .setDescription(
        'Provisioning of domains, DKIM keys, mailboxes, aliases and distribution lists on the mail server, ' +
          'and message trace. Errors use RFC 9457 Problem Details.',
      )
      .setVersion('0.1.0')
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', in: 'header', name: 'X-Nexus-Sekret' }, 'home-event-secret')
      .build(),
  );
  document.openapi = '3.1.0';
  return document;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
