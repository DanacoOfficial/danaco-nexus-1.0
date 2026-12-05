// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/reader/sanitizer-protocol.test.ts
// Responsibility:   Implements sanitizer-protocol.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { JobBoard, jobScript, parseAnswer, sanitizerPage } from './sanitizer-protocol';

describe('parseAnswer', () => {
  it('reads the three kinds of answers', () => {
    expect(parseAnswer('{"ready":true}')).toEqual({ ready: true });
    expect(parseAnswer('{"id":3,"failed":true}')).toEqual({ id: 3, failed: true });
    expect(parseAnswer('{"id":4,"document":"<p>x</p>","blockedRemote":2}')).toEqual({
      id: 4,
      document: '<p>x</p>',
      blockedRemote: 2,
    });
  });

  it('ignores anything else', () => {
    expect(parseAnswer('nie json')).toBeNull();
    expect(parseAnswer('{"id":"x"}')).toBeNull();
    expect(parseAnswer('{"id":1}')).toBeNull();
    expect(parseAnswer('{"id":1,"document":5,"blockedRemote":0}')).toBeNull();
  });
});

describe('jobScript', () => {
  it('passes the message as data, so markup in it cannot end the script', () => {
    const script = jobScript(7, {
      html: '</script><script>alert(1)</script>',
      allowRemote: false,
      scheme: 'dark',
      inline: {},
    });
    expect(script.startsWith('window.__sanitize({"id":7,')).toBe(true);
    expect(script.endsWith(');true;')).toBe(true);
    const argument = script.slice('window.__sanitize('.length, -');true;'.length);
    expect(JSON.parse(argument)).toMatchObject({
      id: 7,
      html: '</script><script>alert(1)</script>',
      scheme: 'dark',
    });
  });
});

describe('sanitizerPage', () => {
  it('allows only its own inline script and no network', () => {
    const page = sanitizerPage('console_free();');
    expect(page).toContain("default-src 'none'; script-src 'unsafe-inline'");
    expect(page).toContain('<script>console_free();</script>');
  });
});

describe('JobBoard', () => {
  it('delivers an answer to the job that asked', async () => {
    const board = new JobBoard();
    const first = board.start();
    const second = board.start();
    board.answer({ id: second.id, document: 'B', blockedRemote: 1 });
    board.answer({ id: first.id, document: 'A', blockedRemote: 0 });
    expect(await first.result).toEqual({ document: 'A', blockedRemote: 0 });
    expect(await second.result).toEqual({ document: 'B', blockedRemote: 1 });
  });

  it('fails a job the page could not handle and one that took too long', async () => {
    const board = new JobBoard();
    const failed = board.start();
    board.answer({ id: failed.id, failed: true });
    await expect(failed.result).rejects.toThrow('could not be prepared');
    const slow = board.start();
    board.expire(slow.id);
    await expect(slow.result).rejects.toThrow('took too long');
  });

  it('ignores answers for unknown jobs and the ready signal', () => {
    const board = new JobBoard();
    board.answer({ ready: true });
    board.answer({ id: 99, document: 'x', blockedRemote: 0 });
    board.expire(99);
    expect(board.start().id).toBe(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
