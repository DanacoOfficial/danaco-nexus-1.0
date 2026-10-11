import { describe, expect, it, vi } from 'vitest';
import { controlPlanePolicy } from './policy.js';

const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));

describe('controlPlanePolicy', () => {
  it('asks with the person’s token and keeps the answer for a minute', async () => {
    let now = 0;
    const fetchImpl = vi.fn(() =>
      answer({ localOnly: true, organizationLocalOnly: true, userLocalOnly: false }),
    );
    const policy = controlPlanePolicy('http://cp:1/', fetchImpl, () => now);
    expect(await policy('tok', 'u1')).toBe(true);
    expect(await policy('tok', 'u1')).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://cp:1/v1/me/assistant-policy');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer tok');
    now = 61_000;
    await policy('tok', 'u1');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await policy('tok', 'u2');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('lets cloud models be used when the rule says so', async () => {
    const policy = controlPlanePolicy('http://cp', () =>
      answer({ localOnly: false }));
    expect(await policy('tok', 'u1')).toBe(false);
  });

  it('falls back to local only when the rule cannot be read, and does not remember that', async () => {
    const fetchImpl = vi
      .fn()
      .mockImplementationOnce(() => answer({}, 503))
      .mockImplementationOnce(() => Promise.reject(new TypeError('down')))
      .mockImplementationOnce(() => answer({ localOnly: 'maybe' }))
      .mockImplementationOnce(() => answer({ localOnly: false }));
    const policy = controlPlanePolicy('http://cp', fetchImpl);
    expect(await policy('tok', 'u1')).toBe(true);
    expect(await policy('tok', 'u1')).toBe(true);
    expect(await policy('tok', 'u1')).toBe(true);
    expect(await policy('tok', 'u1')).toBe(false);
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn(() => answer({ localOnly: false }));
    try {
      expect(await controlPlanePolicy('http://cp')('tok', 'u1')).toBe(false);
    } finally {
      globalThis.fetch = original;
    }
  });
});
