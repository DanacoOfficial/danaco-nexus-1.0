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
    .set({ 'content-type': 'application/problem+json', ...headers })
    .send(JSON.stringify(document));
}
