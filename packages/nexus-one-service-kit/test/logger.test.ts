// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/logger.test.ts
// Responsibility:   Implements logger.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger';

describe('createLogger', () => {
  it('writes JSON with service metadata and redacts secrets', () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk, _enc, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logger = createLogger('account', 'eu-central-1', 'info', sink);
    logger.info(
      {
        body: { password: 'hunter2', refresh_token: 'rt', email: 'a@b.c' },
        req: { headers: { authorization: 'Bearer x', cookie: 'c' } },
      },
      'login',
    );
    const entry = JSON.parse(lines[0]!);
    expect(entry).toMatchObject({
      level: 'info',
      service: 'account',
      region: 'eu-central-1',
      msg: 'login',
    });
    expect(entry.body).toEqual({
      password: '[redacted]',
      refresh_token: '[redacted]',
      email: 'a@b.c',
    });
    expect(entry.req.headers).toEqual({ authorization: '[redacted]', cookie: '[redacted]' });
    expect(entry.time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('defaults to stdout at info level', () => {
    expect(createLogger('x', 'eu-central-1').level).toBe('info');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
