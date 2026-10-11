import {
  ForbiddenError,
  JwtVerifier,
  planId,
  planLimits,
  UnauthorizedError,
  type PlanLimits,
  type Principal,
} from '@nexus/service-kit';
import { decodeJwt, errors as joseErrors } from 'jose';
import {
  HOME_ACCESS_TOKEN_TYPE,
  HOME_SYNC_AUDIENCE,
  HOME_SYNC_SCOPE,
  PLAN_REQUEST_TIMEOUT_MS,
  type HomeClient,
} from '../home/home.client.js';
import type { HomeLinks } from '../home/home-links.js';
import { SYNC_SCOPE } from './sync.controller.js';

const PLAN_TTL_MS = 60_000;
const PLAN_FAILURE_TTL_MS = 10_000;
const PLAN_CACHE_SIZE = 1_000;

interface CachedPlan {
  plan: string;
  limits: PlanLimits;
  until: number;
}

/**
 * Sync accepts its own tokens (Chromium's Gaia flow) and Home access tokens meant for it
 * (`aud=nexus-one-sync`, scope `nexus.sync`, Home's JWKS). A Home `sub` maps to the local account
 * linked at the first sign-in. Revocation at Home shows when the token expires or is refreshed.
 */
export class HomeAwareJwtVerifier extends JwtVerifier {
  private readonly plans = new Map<string, CachedPlan>();
  private readonly refreshing = new Map<string, Promise<CachedPlan>>();

  constructor(
    options: ConstructorParameters<typeof JwtVerifier>[0], // bramka: bez-mutacji — index into a type, not a value
    private readonly home: HomeClient,
    private readonly links: HomeLinks,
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
    const accountId = await this.links.accountOf(String(payload.sub));
    if (!accountId)
      throw new ForbiddenError(
        'account_not_linked',
        'Sign in to Nexus One with this Nexus Home account first',
      );
    const scopes = typeof payload.scope === 'string' ? payload.scope.split(' ') : [];
    const { plan, limits } = await this.planOf(String(payload.sub), token);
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
   * limit, so a lookup failure must not stop Sync.
   */
  private async planOf(sub: string, token: string): Promise<CachedPlan> {
    const cached = this.plans.get(sub);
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
    } catch {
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
