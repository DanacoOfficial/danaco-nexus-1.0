import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, PLANS, type PlanId } from '@nexus/service-kit';
import { eq } from 'drizzle-orm';
import { AccountsService } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { subscriptions } from '../database/schema.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';

@Injectable()
export class BillingService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  plans() {
    return { provider: this.provider.id, plans: Object.values(PLANS) };
  }

  async subscription(accountId: string) {
    const [row] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.accountId, accountId));
    const plan = row?.plan ?? 'free';
    return {
      plan,
      status: row?.status ?? 'active',
      currentPeriodEnd: row?.currentPeriodEnd?.toISOString() ?? null,
      manageable: Boolean(row?.providerCustomerId),
      limits: PLANS[plan].limits,
    };
  }

  async checkout(accountId: string, plan: Exclude<PlanId, 'free'>) {
    const current = await this.subscription(accountId);
    if (current.plan === plan && current.status === 'active')
      throw new ConflictError('plan_already_active');
    const account = await this.accounts.findById(accountId);
    const [row] = await this.db
      .select({ customerId: subscriptions.providerCustomerId })
      .from(subscriptions)
      .where(eq(subscriptions.accountId, accountId));
    return this.provider.createCheckout({
      accountId,
      email: account.email,
      plan,
      customerId: row?.customerId ?? null,
      successUrl: `${this.config.PORTAL_ORIGIN}/subscription?checkout=success`,
      cancelUrl: `${this.config.PORTAL_ORIGIN}/subscription?checkout=canceled`,
    });
  }

  async portal(accountId: string) {
    const [row] = await this.db
      .select({ customerId: subscriptions.providerCustomerId })
      .from(subscriptions)
      .where(eq(subscriptions.accountId, accountId));
    if (!row?.customerId)
      throw new ConflictError('no_paid_subscription', 'There is no paid subscription to manage');
    return this.provider.createPortal(row.customerId, `${this.config.PORTAL_ORIGIN}/subscription`);
  }

  /** Applies a verified provider event; unknown customers are ignored (events for other systems). */
  async handleWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<void> {
    const update = await this.provider.parseWebhook(rawBody, headers);
    if (!update) return;
    const [target] = update.accountId
      ? await this.db
          .select({ accountId: subscriptions.accountId })
          .from(subscriptions)
          .where(eq(subscriptions.accountId, update.accountId))
      : await this.db
          .select({ accountId: subscriptions.accountId })
          .from(subscriptions)
          .where(eq(subscriptions.providerCustomerId, update.customerId));
    if (!target) return;
    await this.db
      .update(subscriptions)
      .set({
        plan: update.plan,
        status: update.status,
        provider: this.provider.id,
        providerCustomerId: update.customerId,
        providerSubscriptionId: update.subscriptionId,
        currentPeriodEnd: update.currentPeriodEnd,
        updatedAt: this.clock.now(),
      })
      .where(eq(subscriptions.accountId, target.accountId));
    await this.audit.record('subscription_changed', target.accountId, undefined, {
      plan: update.plan,
      status: update.status,
    });
  }
}
