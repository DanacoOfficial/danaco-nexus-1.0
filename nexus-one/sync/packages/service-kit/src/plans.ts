/**
 * Subscription plans and their limits. Shared by every service: Account sells them, Cloud and
 * the assistant enforce them from the `plan` claim of the access token (no extra round trip).
 */
export type PlanId = 'free' | 'plus' | 'pro' | 'business';

export interface PlanLimits {
  /** Nexus Cloud storage quota in bytes. */
  cloudQuotaBytes: number;
  /** Largest single upload in bytes. */
  maxUploadBytes: number;
  /** File versions kept per file. */
  fileVersions: number;
  /** Days a deleted file stays in the trash. */
  trashRetentionDays: number;
  /** Assistant tokens per calendar month on Nexus-hosted models. */
  assistantMonthlyTokens: number;
  /** Assistant requests per minute. */
  assistantRequestsPerMinute: number;
  /** Signed-in browsers/devices. */
  devices: number;
  /** Organisation single sign-on. */
  sso: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  monthlyPriceEurCents: number;
  limits: PlanLimits;
}

const GB = 1024 ** 3;

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    monthlyPriceEurCents: 0,
    limits: {
      cloudQuotaBytes: 5 * GB,
      maxUploadBytes: 2 * GB,
      fileVersions: 10,
      trashRetentionDays: 30,
      assistantMonthlyTokens: 100_000,
      assistantRequestsPerMinute: 10,
      devices: 5,
      sso: false,
    },
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    monthlyPriceEurCents: 399,
    limits: {
      cloudQuotaBytes: 100 * GB,
      maxUploadBytes: 20 * GB,
      fileVersions: 50,
      trashRetentionDays: 30,
      assistantMonthlyTokens: 2_000_000,
      assistantRequestsPerMinute: 30,
      devices: 10,
      sso: false,
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    monthlyPriceEurCents: 999,
    limits: {
      cloudQuotaBytes: 1024 * GB,
      maxUploadBytes: 50 * GB,
      fileVersions: 100,
      trashRetentionDays: 60,
      assistantMonthlyTokens: 10_000_000,
      assistantRequestsPerMinute: 60,
      devices: 25,
      sso: false,
    },
  },
  business: {
    id: 'business',
    name: 'Business',
    monthlyPriceEurCents: 1499,
    limits: {
      cloudQuotaBytes: 1024 * GB,
      maxUploadBytes: 50 * GB,
      fileVersions: 100,
      trashRetentionDays: 90,
      assistantMonthlyTokens: 10_000_000,
      assistantRequestsPerMinute: 60,
      devices: 50,
      sso: true,
    },
  },
};

export function planLimits(plan: string): PlanLimits {
  return (PLANS[plan as PlanId] ?? PLANS.free).limits;
}
