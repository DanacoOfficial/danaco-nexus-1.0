import { describe, expect, it } from 'vitest';
import { jsonLines, lines, serverSentEvents } from './streams.js';
import { all, bytes } from './test-support/streams.js';

describe('lines', () => {
  it('splits across chunks, strips CR and keeps a last unterminated line', async () => {
    expect(await all(lines(bytes('ab\r\ncd\nżó', [1, 5, 9])))).toEqual(['ab', 'cd', 'żó']);
  });
});

describe('serverSentEvents', () => {
  it('joins data lines, reads event names and skips comments', async () => {
    const text = ': ping\nevent: delta\ndata: {"a":1}\n\ndata: one\ndata:two\n\n\ndata: last';
    expect(await all(serverSentEvents(bytes(text, [7, 20])))).toEqual([
      { event: 'delta', data: '{"a":1}' },
      { event: 'message', data: 'one\ntwo' },
      { event: 'message', data: 'last' },
    ]);
  });
});

describe('jsonLines', () => {
  it('parses each non-empty line', async () => {
    expect(await all(jsonLines('p', bytes('{"a":1}\n\n{"b":2}\n', [3])))).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('reports a malformed line as a provider failure', async () => {
    await expect(all(jsonLines('p', bytes('{"a":\n')))).rejects.toMatchObject({
      provider: 'p',
      status: 502,
      retryable: true,
    });
  });
});
