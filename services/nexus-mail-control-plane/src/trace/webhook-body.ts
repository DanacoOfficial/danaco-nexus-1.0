// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/webhook-body.ts
// Responsibility:   Implements webhook-body.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Path of the Stalwart webhook (TraceController). */
export const WEBHOOK_PATH = '/internal/webhooks/stalwart';

/**
 * Largest webhook batch the control plane accepts. Stalwart sends every event of its throttle window in one request
 * and, with `lossy: false`, adds the events of failed requests to the next one: a burst of mail (10 000 messages in
 * the performance run) produced batches above the 8 MB limit of the JSON API, every retry failed with 413 and the
 * backlog only grew until `discardAfter` dropped it.
 */
export const WEBHOOK_BODY_LIMIT = 64 * 1024 * 1024;

type WebhookRequest = IncomingMessage & { rawBody?: Buffer; body?: unknown; _body?: boolean };

/**
 * Reads the webhook body as raw bytes (the HMAC signature covers them) up to its own limit, ahead of the JSON parser
 * of the API; `_body` tells the body parsers of Express that the body is already read.
 */
export function webhookBody(limit = WEBHOOK_BODY_LIMIT) {
  return (request: WebhookRequest, response: ServerResponse, next: (error?: unknown) => void): void => {
    // Stalwart sends JSON; any other request is left to the parsers of the API, which answer it as before.
    if (request.method !== 'POST' || !/^application\/json\b/i.test(request.headers['content-type'] ?? '')) {
      next();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let finished = false;
    request.on('data', (chunk: Buffer) => {
      if (finished) return;
      size += chunk.length;
      if (size > limit) {
        finished = true;
        response.statusCode = 413;
        response.setHeader('content-type', 'application/problem+json');
        response.end(JSON.stringify({ type: 'about:blank', title: 'Content Too Large', status: 413 }));
        request.resume();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (finished) return;
      finished = true;
      request.rawBody = Buffer.concat(chunks);
      request.body = {};
      request._body = true;
      next();
    });
    request.on('error', (error) => {
      if (finished) return;
      finished = true;
      next(error);
    });
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
