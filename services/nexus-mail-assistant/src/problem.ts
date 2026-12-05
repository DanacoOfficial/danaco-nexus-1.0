// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/problem.ts
// Responsibility:   Implements problem.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

const PROBLEM_BASE = 'https://docs.danaco-nexus.pl/nexus-mail/problems/';

export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
}

/** Sends an RFC 9457 problem; `detail` never carries mail content or provider error text. */
export function sendProblem(
  response: Response,
  instance: string,
  status: number,
  type: string,
  title: string,
  detail?: string,
  headers: Record<string, string> = {},
): void {
  const document: ProblemDocument = {
    type: PROBLEM_BASE + type,
    title,
    status,
    instance,
    ...(detail !== undefined ? { detail } : {}),
  };
  response
    .status(status)
    // `instance` echoes the request path: nosniff keeps a browser from rendering the JSON as HTML.
    .set({ 'content-type': 'application/problem+json', 'x-content-type-options': 'nosniff', ...headers })
    .send(JSON.stringify(document));
}

/** Failures outside the controller (unknown route, malformed or oversized body) as RFC 9457 problems. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    if (response.headersSent) {
      response.end();
      return;
    }
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const type = status === 404 ? 'not-found' : status >= 500 ? 'internal' : 'invalid-request';
    sendProblem(
      response,
      context.getRequest<Request>().originalUrl,
      status,
      type,
      STATUS_CODES[status] ?? 'Error',
    );
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
