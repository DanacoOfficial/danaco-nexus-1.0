import { DomainError, UnauthorizedError, type PlanId } from '@nexus/service-kit';
import { z } from 'zod';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { CheckoutRequest, PaymentProvider, SubscriptionUpdate } from './payment-provider.js';

export interface StripeSettings {
  apiKey: string;
  webhookSecret: string;
  prices: Partial<Record<Exclude<PlanId, 'free'>, string>>;
  apiBase?: string;
  now?: () => number;
}

const SIGNATURE_TOLERANCE_SECONDS = 300;
const eventSchema = z.object({
  type: z.string(),
  data: z.object({ object: z.record(z.string(), z.unknown()) }),
});

/** Stripe Checkout, Billing Portal and signed webhooks over the REST API (no SDK). */
export class StripeProvider implements PaymentProvider {
  readonly id = 'stripe';
  private readonly base: string;

  constructor(private readonly settings: StripeSettings) {
    this.base = settings.apiBase ?? 'https://api.stripe.com';
  }

  private async call(path: string, form: Record<string, string>): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.base}${path}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.settings.apiKey}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(form),
    });
    const body = (await response.json()) as Record<string, unknown>;
    if (!response.ok)
      throw new Error(`Stripe ${path} failed: ${JSON.stringify(body.error ?? body)}`);
    return body;
  }

  async createCheckout(request: CheckoutRequest): Promise<{ url: string }> {
    const price = this.settings.prices[request.plan];
    if (!price) throw new Error(`No Stripe price configured for plan ${request.plan}`);
    const session = await this.call('/v1/checkout/sessions', {
      mode: 'subscription',
      'line_items[0][price]': price,
      'line_items[0][quantity]': '1',
      client_reference_id: request.accountId,
      success_url: request.successUrl,
      cancel_url: request.cancelUrl,
      'metadata[plan]': request.plan,
      'subscription_data[metadata][account_id]': request.accountId,
      'subscription_data[metadata][plan]': request.plan,
      ...(request.customerId
        ? { customer: request.customerId }
        : { customer_email: request.email }),
    });
    return { url: String(session.url) };
  }

  async createPortal(customerId: string, returnUrl: string): Promise<{ url: string }> {
    const session = await this.call('/v1/billing_portal/sessions', {
      customer: customerId,
      return_url: returnUrl,
    });
    return { url: String(session.url) };
  }

  /** Stripe-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">; rejects stale timestamps (replay). */
  verifySignature(rawBody: Buffer, header: string | undefined): void {
    const parts = new Map((header ?? '').split(',').map((kv) => kv.split('=') as [string, string]));
    const timestamp = Number(parts.get('t'));
    const signature = parts.get('v1') ?? '';
    const now = Math.floor((this.settings.now ?? Date.now)() / 1000);
    if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > SIGNATURE_TOLERANCE_SECONDS)
      throw new UnauthorizedError('invalid_webhook_signature', 'Stale or missing timestamp');
    const expected = createHmac('sha256', this.settings.webhookSecret)
      .update(`${timestamp}.${rawBody.toString('utf8')}`)
      .digest();
    const given = Buffer.from(signature, 'hex');
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      throw new UnauthorizedError('invalid_webhook_signature', 'Signature mismatch');
  }

  private planForPrice(priceId: string | undefined): PlanId {
    const entry = Object.entries(this.settings.prices).find(([, id]) => id === priceId);
    return (entry?.[0] as PlanId | undefined) ?? 'free';
  }

  async parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<SubscriptionUpdate | undefined> {
    const signature = headers['stripe-signature'];
    this.verifySignature(rawBody, Array.isArray(signature) ? signature[0] : signature);
    let event: z.infer<typeof eventSchema>;
    try {
      event = eventSchema.parse(JSON.parse(rawBody.toString('utf8')));
    } catch {
      throw new DomainError('invalid_webhook_payload', 400, 'Malformed webhook event');
    }
    const object = event.data.object;
    switch (event.type) {
      case 'checkout.session.completed':
        return {
          accountId: String(object.client_reference_id),
          customerId: String(object.customer),
          subscriptionId: object.subscription ? String(object.subscription) : null,
          plan:
            ((object.metadata as Record<string, string> | undefined)?.plan as PlanId | undefined) ??
            'free',
          status: 'active',
          currentPeriodEnd: null,
        };
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const items = object.items as { data?: { price?: { id?: string } }[] } | undefined;
        const deleted =
          event.type === 'customer.subscription.deleted' || object.status === 'canceled';
        const status = deleted
          ? 'canceled'
          : object.status === 'past_due' || object.status === 'unpaid'
            ? 'past_due'
            : 'active';
        const metadata = object.metadata as Record<string, string> | undefined;
        return {
          ...(metadata?.account_id ? { accountId: metadata.account_id } : {}),
          customerId: String(object.customer),
          subscriptionId: String(object.id),
          plan: deleted ? 'free' : this.planForPrice(items?.data?.[0]?.price?.id),
          status,
          currentPeriodEnd:
            typeof object.current_period_end === 'number'
              ? new Date(object.current_period_end * 1000)
              : null,
        };
      }
      default:
        return undefined;
    }
  }
}
