// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/home-plan.test.ts
// Responsibility:   Implements home-plan.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { UnsecuredJWT } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { HomeRejectedError, type HomeClient } from '../../src/home/home.client';
import type { HomeLinks } from '../../src/home/home-links';
import { HomeAwareJwtVerifier } from '../../src/sync/home-token.verifier';
import { SYNC_SCOPE } from '../../src/sync/sync.controller';

const ISSUER = 'https://home.example';

function verifier(
  accessOfToken: ReturnType<typeof vi.fn>,
  claims: Record<string, unknown> = {},
  linkedAccount: string | null = 'account-1',
) {
  const home = {
    configured: true,
    issuer: ISSUER,
    verify: async () => ({ sub: 'sub-1', sid: 'sid-1', scope: 'nexus.sync', ...claims }),
    accessOfToken,
  } as unknown as HomeClient;
  const links = { accountOf: async () => linkedAccount ?? undefined } as unknown as HomeLinks;
  return new HomeAwareJwtVerifier(
    {
      issuer: 'https://sync.example',
      audience: 'sync',
      jwks: async () => {
        throw new Error('no');
      },
    },
    home,
    links,
  );
}

const token = new UnsecuredJWT({}).setIssuer(ISSUER).encode();

describe('plan of a Home token in Sync', () => {
  it('takes the plan and limits from the answer of Home and keeps them for a minute', async () => {
    const accessOfToken = vi.fn(async () => ({
      plan: 'professional',
      limity: { synchronizacja: 1, wersjonowanie: 1 },
    }));
    const subject = verifier(accessOfToken);
    const principal = await subject.verify(token);
    expect(principal.plan).toBe('professional');
    expect(principal.limits).toEqual({ synchronizacja: true, wersjonowanie: true });
    await subject.verify(token);
    expect(accessOfToken).toHaveBeenCalledTimes(1);
  });

  it('ignores plan claims in the token: the plan comes only from /api/dostep/ja', async () => {
    const principal = await verifier(
      vi.fn(async () => ({ plan: null })),
      {
        nexus_plan: 'ultra',
        nexus_active: true,
        nexus_uslugi: ['agent', 'synchronizacja'],
      },
    ).verify(token);
    expect(principal.plan).toBe('free');
    expect(principal.limits).toEqual({ synchronizacja: false, wersjonowanie: false });
  });

  it('treats a plan Home reports as null as free', async () => {
    const principal = await verifier(vi.fn(async () => ({ plan: null }))).verify(token);
    expect(principal.plan).toBe('free');
    expect(principal.limits).toEqual({ synchronizacja: false, wersjonowanie: false });
  });

  it('does not stop Sync when Home does not answer', async () => {
    const principal = await verifier(
      vi.fn(async () => {
        throw new Error('home down');
      }),
    ).verify(token);
    expect(principal.plan).toBe('free');
    expect(principal.scopes).toEqual([SYNC_SCOPE]);
  });

  it('answers 401 token_revoked when Home refuses the token', async () => {
    const accessOfToken = vi.fn(async () => {
      throw new HomeRejectedError('Nexus Home does not accept the token');
    });
    const subject = verifier(accessOfToken);
    await expect(subject.verify(token)).rejects.toMatchObject({
      status: 401,
      code: 'token_revoked',
    });
    // The refusal is remembered for the token: no second request to Home.
    await expect(subject.verify(token)).rejects.toMatchObject({ status: 401 });
    expect(accessOfToken).toHaveBeenCalledTimes(1);
  });

  it('answers 401, not 403, when Home refuses the token of an account not linked here', async () => {
    const accessOfToken = vi
      .fn()
      .mockResolvedValueOnce({ plan: 'free' })
      .mockRejectedValue(new HomeRejectedError('account deleted'));
    const first = verifier(accessOfToken, {}, null);
    await expect(first.verify(token)).rejects.toMatchObject({
      status: 403,
      code: 'account_not_linked',
    });
    const second = verifier(accessOfToken, {}, null);
    await expect(second.verify(token)).rejects.toMatchObject({
      status: 401,
      code: 'token_revoked',
    });
  });

  it('does not hold a refusal of one token against a newer token of the account', async () => {
    const newer = new UnsecuredJWT({ jti: 'newer' }).setIssuer(ISSUER).encode();
    const accessOfToken = vi
      .fn()
      .mockRejectedValueOnce(new HomeRejectedError('revoked'))
      .mockResolvedValue({ plan: 'professional', limity: { synchronizacja: 1 } });
    const subject = verifier(accessOfToken);
    await expect(subject.verify(token)).rejects.toMatchObject({ status: 401 });
    expect((await subject.verify(newer)).plan).toBe('professional');
  });

  it('returns the stale plan at once and refreshes it once in the background', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(0);
      let release!: (answer: { plan: string; limity: Record<string, number> }) => void;
      const accessOfToken = vi
        .fn()
        .mockResolvedValueOnce({ plan: 'professional', limity: { synchronizacja: 1 } })
        .mockImplementation(
          () =>
            new Promise((resolve) => {
              release = resolve;
            }),
        );
      const subject = verifier(accessOfToken);
      expect((await subject.verify(token)).plan).toBe('professional');
      vi.setSystemTime(61_000);
      const [first, second] = await Promise.all([subject.verify(token), subject.verify(token)]);
      expect([first.plan, second.plan]).toEqual(['professional', 'professional']);
      expect(accessOfToken).toHaveBeenCalledTimes(2);
      release({ plan: 'ultra', limity: { synchronizacja: 1 } });
      await vi.advanceTimersByTimeAsync(0);
      expect((await subject.verify(token)).plan).toBe('ultra');
      expect(accessOfToken).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the previous plan when the background refresh fails', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(0);
      const accessOfToken = vi
        .fn()
        .mockResolvedValueOnce({ plan: 'professional', limity: { synchronizacja: 1 } })
        .mockRejectedValue(new Error('home down'));
      const subject = verifier(accessOfToken);
      await subject.verify(token);
      vi.setSystemTime(61_000);
      await subject.verify(token);
      await vi.advanceTimersByTimeAsync(0);
      expect((await subject.verify(token)).plan).toBe('professional');
    } finally {
      vi.useRealTimers();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
