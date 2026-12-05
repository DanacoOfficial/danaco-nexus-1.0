// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/reader/sanitizer-protocol.ts
// Responsibility:   Implements sanitizer-protocol.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Messages between the app and the hidden sanitizer WebView (`scripts/sanitizer-entry.mjs`). */
export interface SanitizeJob {
  html: string;
  allowRemote: boolean;
  scheme: 'light' | 'dark';
  /** `data:` addresses of the inline images, by content id. */
  inline: Record<string, string>;
}

export interface SanitizeResult {
  /** Document for the isolated reading WebView. */
  document: string;
  /** Remote resources left out; above zero the reader offers to load them. */
  blockedRemote: number;
}

export type SanitizerAnswer =
  { ready: true } | { id: number; failed: true } | { id: number; document: string; blockedRemote: number };

export function parseAnswer(raw: string): SanitizerAnswer | null {
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (value['ready'] === true) return { ready: true };
    if (typeof value['id'] !== 'number') return null;
    if (value['failed'] === true) return { id: value['id'], failed: true };
    if (typeof value['document'] === 'string' && typeof value['blockedRemote'] === 'number')
      return { id: value['id'], document: value['document'], blockedRemote: value['blockedRemote'] };
    return null;
  } catch {
    return null;
  }
}

/** The script that hands a job to the page. The job travels as JSON data, never as code. */
export function jobScript(id: number, job: SanitizeJob): string {
  return `window.__sanitize(${JSON.stringify({ id, ...job })});true;`;
}

/** The page of the sanitizer WebView: scripts only from the page itself, no network. */
export function sanitizerPage(script: string): string {
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'">` +
    `</head><body><script>${script}</script></body></html>`
  );
}

/** Matches answers to waiting jobs; a job that gets no answer in time fails. */
export class JobBoard {
  private next = 1;
  private readonly waiting = new Map<
    number,
    { done: (result: SanitizeResult) => void; fail: (error: Error) => void }
  >();

  start(): { id: number; result: Promise<SanitizeResult> } {
    const id = this.next++;
    const result = new Promise<SanitizeResult>((done, fail) => {
      this.waiting.set(id, { done, fail });
    });
    return { id, result };
  }

  answer(answer: SanitizerAnswer): void {
    if (!('id' in answer)) return;
    const job = this.waiting.get(answer.id);
    if (!job) return;
    this.waiting.delete(answer.id);
    if ('failed' in answer) job.fail(new Error('the message could not be prepared for reading'));
    else job.done({ document: answer.document, blockedRemote: answer.blockedRemote });
  }

  expire(id: number): void {
    const job = this.waiting.get(id);
    if (!job) return;
    this.waiting.delete(id);
    job.fail(new Error('the message preparation took too long'));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
