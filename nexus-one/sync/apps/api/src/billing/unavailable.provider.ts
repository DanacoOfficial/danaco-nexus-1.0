import { DomainError } from '@nexus/service-kit';
import type { PaymentProvider } from './payment-provider.js';

const unavailable = () =>
  new DomainError(
    'payment_unavailable',
    503,
    'Payments are not available',
    'No payment provider is configured for this deployment',
  );

/** Used when PAYMENT_PROVIDER=none: plans are visible, purchasing is reported as unavailable. */
export class UnavailablePaymentProvider implements PaymentProvider {
  readonly id = 'none';
  async createCheckout(): Promise<{ url: string }> {
    throw unavailable();
  }
  async createPortal(): Promise<{ url: string }> {
    throw unavailable();
  }
  async parseWebhook(): Promise<undefined> {
    throw unavailable();
  }
}
