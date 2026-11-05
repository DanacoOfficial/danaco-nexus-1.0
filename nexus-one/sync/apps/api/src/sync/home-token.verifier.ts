import {
  ForbiddenError,
  JwtVerifier,
  planId,
  planLimits,
  UnauthorizedError,
  type PlanLimits,
  type Principal,
} from '@nexus/service-kit';
import { createHash } from 'node:crypto';
import { decodeJwt, errors as joseErrors } from 'jose';
import {
  HOME_ACCESS_TOKEN_TYPE,
  HOME_SYNC_AUDIENCE,
  HOME_SYNC_SCOPE,
  HomeRejectedError,
  PLAN_REQUEST_TIMEOUT_MS,
  type HomeClient,
} from '../home/home.client.js';
import { endedAtHome, type LogoutRecords } from '../home/home-logout.js';
import type { HomeLinks } from '../home/home-links.js';
import { SYNC_SCOPE } from './sync.controller.js';

const PLAN_TTL_MS = 60_000;
const PLAN_FAILURE_TTL_MS = 10_000;
const PLAN_CACHE_SIZE = 1_000;

interface CachedPlan {
  plan: string;
  limits: PlanLimits;
  until: number;
  /** Fingerprint of the token Home refused (401): revoked, signed out or of a blocked account. */
  rejectedToken?: string;
}

/** The token itself is not kept in memory longer than the request needs it. */
function fingerprint(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

/**
 * Sync accepts its own tokens (Chromium's Gaia flow) and Home access tokens meant for it
 * (`aud=nexus-one-sync`, scope `nexus.sync`, Home's JWKS). A Home `sub` maps to the local account
 * linked at the first sign-in. Revocation at Home shows at the next plan lookup (`/api/dostep/ja`
 * answers 401 for a refused token): within a minute the token gets 401 `token_revoked`.
 */
export class HomeAwareJwtVerifier extends JwtVerifier {
  private readonly plans = new Map<string, CachedPlan>();
  private readonly refreshing = new Map<string, Promise<CachedPlan>>();

  constructor(
    options: ConstructorParameters<typeof JwtVerifier>[0], // quality-check: no-mutation — index into a type, not a value
    private readonly home: HomeClient,
    private readonly links: HomeLinks,
    /** Back-channel logouts received from Home (`home-logout.ts`); absent in tests without Valkey. */
    private readonly logouts?: LogoutRecords,
  ) {
    super(options);
  }

  override async verify(token: string): Promise<Principal> {
    if (!this.home.configured || this.issuerOf(token) !== this.home.issuer)
      return super.verify(token);
    let payload;
    try {
      payload = await this.home.verify(token, HOME_SYNC_AUDIENCE, HOME_ACCESS_TOKEN_TYPE);
    } catch (error) {
      const expired = error instanceof joseErrors.JWTExpired;
      throw new UnauthorizedError(
        expired ? 'token_expired' : 'invalid_token',
        expired ? 'Access token expired' : 'Access token is not valid',
      );
    }
    // A back-channel logout of Home (sid of this token, or the whole account after its issue) ends
    // the token at once, without waiting for the plan lookup.
    if (this.logouts && (await endedAtHome(this.logouts, payload)))
      throw new UnauthorizedError('token_revoked', 'The session ended at Nexus Home');
    const accountId = await this.links.accountOf(String(payload.sub));
    if (!accountId)
      throw new ForbiddenError(
        'account_not_linked',
        'Sign in to Nexus One with this Nexus Home account first',
      );
    const scopes = typeof payload.scope === 'string' ? payload.scope.split(' ') : [];
    const { plan, limits, rejectedToken } = await this.planOf(String(payload.sub), token);
    // Home refuses a revoked token although its signature and expiry are fine (sign-out, password
    // change, blocked account): Sync answers 401 as soon as it learns that, not after the expiry.
    if (rejectedToken === fingerprint(token))
      throw new UnauthorizedError('token_revoked', 'Access token was revoked');
    return {
      accountId,
      sessionId: String(payload.sid ?? ''),
      scopes: scopes.includes(HOME_SYNC_SCOPE) ? [SYNC_SCOPE] : [],
      amr: ['ext'],
      plan,
      limits,
    };
  }

  /**
   * Plan and limits of the account from Home (`/api/dostep/ja`), kept for a minute per `sub`. A
   * stale entry is returned at once and refreshed in the background, with one request in flight per
   * `sub`, so a slow Home never delays token verification. Only an account without any entry waits
   * for the lookup, and only for `PLAN_REQUEST_TIMEOUT_MS`. When Home does not answer, the previous
   * entry stays (or `free` when there is none) for ten seconds: no Sync request depends on a plan
   * limit, so a lookup failure must not stop Sync. Only an explicit refusal of the token by Home
   * (401) is not a failure: it is remembered for the token (its fingerprint) and ends in 401.
   */
  private async planOf(sub: string, token: string): Promise<CachedPlan> {
    const found = this.plans.get(sub);
    // An entry that records the refusal of another token says nothing about this one.
    const cached =
      found?.rejectedToken && found.rejectedToken !== fingerprint(token) ? undefined : found;
    if (cached && cached.until > Date.now()) return cached;
    const refresh = this.refresh(sub, token, cached);
    return cached ?? refresh;
  }

  private refresh(
    sub: string,
    token: string,
    previous: CachedPlan | undefined,
  ): Promise<CachedPlan> {
    const running = this.refreshing.get(sub);
    if (running) return running;
    const started = this.lookup(token, previous)
      .then((entry) => {
        this.plans.delete(sub);
        this.plans.set(sub, entry);
        if (this.plans.size > PLAN_CACHE_SIZE) this.plans.delete(this.plans.keys().next().value!);
        return entry;
      })
      .finally(() => this.refreshing.delete(sub));
    this.refreshing.set(sub, started);
    return started;
  }

  /** Never rejects: a failed lookup keeps the previous entry for a short time. */
  private async lookup(token: string, previous: CachedPlan | undefined): Promise<CachedPlan> {
    const now = Date.now();
    try {
      const access = await this.home.accessOfToken(token, PLAN_REQUEST_TIMEOUT_MS);
      return {
        plan: planId(access.plan),
        limits: planLimits(access.plan, access.limity),
        until: now + PLAN_TTL_MS,
      };
    } catch (error) {
      if (error instanceof HomeRejectedError)
        return {
          plan: 'free',
          limits: planLimits('free'),
          until: now + PLAN_TTL_MS,
          rejectedToken: fingerprint(token),
        };
      const kept = previous ?? { plan: 'free', limits: planLimits('free'), until: 0 };
      return { ...kept, until: now + PLAN_FAILURE_TTL_MS };
    }
  }

  private issuerOf(token: string): string | undefined {
    try {
      return decodeJwt(token).iss?.replace(/\/+$/, '');
    } catch {
      return undefined;
    }
  }
}
