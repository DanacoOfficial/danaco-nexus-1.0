import type { PlanId } from '@nexus/service-kit';

export interface CheckoutRequest {
  accountId: string;
  email: string;
  plan: Exclude<PlanId, 'free'>;
  customerId: string | null;
  successUrl: string;
  cancelUrl: string;
}

export interface SubscriptionUpdate {
  accountId?: string;
  customerId: string;
  subscriptionId: string | null;
  plan: PlanId;
  status: 'active' | 'past_due' | 'canceled';
  currentPeriodEnd: Date | null;
}

/**
 * Payment provider boundary. Adding a provider means implementing this interface; the rest of the
 * billing module (plans, entitlements, audit) does not change.
 */
export interface PaymentProvider {
  readonly id: string;
  createCheckout(request: CheckoutRequest): Promise<{ url: string }>;
  createPortal(customerId: string, returnUrl: string): Promise<{ url: string }>;
  /** Verifies the webhook signature and translates the event; undefined for irrelevant events. */
  parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<SubscriptionUpdate | undefined>;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
