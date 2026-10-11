import { UnsecuredJWT } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import type { HomeClient } from '../../src/home/home.client';
import type { HomeLinks } from '../../src/home/home-links';
import { HomeAwareJwtVerifier } from '../../src/sync/home-token.verifier';
import { SYNC_SCOPE } from '../../src/sync/sync.controller';

const ISSUER = 'https://home.example';

function verifier(accessOfToken: ReturnType<typeof vi.fn>) {
  const home = {
    configured: true,
    issuer: ISSUER,
    verify: async () => ({ sub: 'sub-1', sid: 'sid-1', scope: 'nexus.sync' }),
    accessOfToken,
  } as unknown as HomeClient;
  const links = { accountOf: async () => 'account-1' } as unknown as HomeLinks;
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
});
