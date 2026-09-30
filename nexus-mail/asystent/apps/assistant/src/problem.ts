import type { Response } from 'express';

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
