// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/plans.ts
// Responsibility:   Implements plans.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Plans of Nexus Home and what they mean for Sync. Plans are defined and sold only by Nexus Home
 * (`KATALOG` of Home, accounts contract); Sync reads the plan code from `GET /api/dostep/ja` and the
 * limits it enforces (`synchronizacja`, `wersjonowanie`) from the same answer. The table below is the
 * fallback for an answer without `limity`; it repeats the catalog of Home and changes with it.
 */
export type PlanId = 'free' | 'standard' | 'premium' | 'professional' | 'ultra' | 'bez_limitu';

export interface PlanLimits {
  /** File synchronisation with the computer (Nexus Cloud); browser Sync does not depend on it. */
  synchronizacja: boolean;
  /** File versions kept by the cloud of Nexus. */
  wersjonowanie: boolean;
}

export const PLAN_IDS: readonly PlanId[] = [
  'free',
  'standard',
  'premium',
  'professional',
  'ultra',
  'bez_limitu',
];

const NONE: PlanLimits = { synchronizacja: false, wersjonowanie: false };
const FULL: PlanLimits = { synchronizacja: true, wersjonowanie: true };

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: NONE,
  standard: NONE,
  premium: NONE,
  professional: FULL,
  ultra: FULL,
  bez_limitu: FULL,
};

/** Plan code of Home; an absent or unknown plan (Home sends `null` below the paid agent plans) is `free`. */
export function planId(plan: string | null | undefined): PlanId {
  return PLAN_IDS.find((id) => id === plan) ?? 'free';
}

/**
 * Limits of a plan: the `limity` map of Home's answer when it has the two keys, otherwise the
 * catalog table. Home sends the limits as 0 and 1.
 */
export function planLimits(
  plan: string | null | undefined,
  fromHome?: Record<string, number> | null,
): PlanLimits {
  const known = PLAN_LIMITS[planId(plan)];
  if (!fromHome) return known;
  return {
    synchronizacja:
      fromHome.synchronizacja === undefined ? known.synchronizacja : fromHome.synchronizacja > 0,
    wersjonowanie:
      fromHome.wersjonowanie === undefined ? known.wersjonowanie : fromHome.wersjonowanie > 0,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
