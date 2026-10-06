import { Alert, Badge, Button, Card } from '@nexus/react';
import { useSearchParams } from 'react-router';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { externalNavigation } from '../navigation';
import { useSession } from '../session';
import { ErrorMessage, Loadable, PageTitle, Section, useAction, useLoad } from '../ui';

export function Subscription() {
  const { t, date, bytes, number, money } = useI18n();
  const { api } = useSession();
  const [params] = useSearchParams();
  const data = useLoad(async () => {
    const [plans, subscription] = await Promise.all([
      call(api.client.GET('/v1/plans')),
      call(api.client.GET('/v1/me/subscription')),
    ]);
    return { plans, subscription };
  }, [api]);
  const checkout = useAction(async (plan: 'plus' | 'pro' | 'business') => {
    externalNavigation.assign(
      (await call(api.client.POST('/v1/me/subscription/checkout', { body: { plan } }))).url,
    );
  });
  const manage = useAction(async () => {
    externalNavigation.assign((await call(api.client.POST('/v1/me/subscription/portal'))).url);
  });
  const result = params.get('checkout');

  return (
    <>
      <PageTitle>{t('subscription.title')}</PageTitle>
      {result === 'success' ? (
        <Alert tone="success" heading={t('subscription.checkoutSuccess')} />
      ) : null}
      {result === 'canceled' ? (
        <Alert tone="info" heading={t('subscription.checkoutCanceled')} />
      ) : null}
      <ErrorMessage message={checkout.message ?? manage.message} />
      <Loadable state={data.state} reload={data.reload}>
        {({ plans, subscription }) => (
          <>
            <Section
              title={t('subscription.current')}
              actions={
                subscription.manageable ? (
                  <Button size="sm" loading={manage.pending} onClick={() => void manage.run()}>
                    {t('subscription.manage')}
                  </Button>
                ) : undefined
              }
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xl font-semibold">
                  {plans.plans.find((p) => p.id === subscription.plan)?.name}
                </span>
                <Badge
                  tone={
                    subscription.status === 'active'
                      ? 'success'
                      : subscription.status === 'past_due'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {t(`subscription.status.${subscription.status}`)}
                </Badge>
                {subscription.currentPeriodEnd ? (
                  <span className="text-sm text-fg-muted">
                    {t('subscription.renews', { date: date(subscription.currentPeriodEnd) })}
                  </span>
                ) : null}
              </div>
            </Section>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {plans.plans.map((plan) => (
                <Card key={plan.id} heading={plan.name}>
                  <p className="text-lg font-semibold">
                    {t('subscription.perMonth', { price: money(plan.monthlyPriceEurCents) })}
                  </p>
                  <ul className="my-3 flex flex-col gap-1 text-sm">
                    <li>
                      {t('subscription.storage', { size: bytes(plan.limits.cloudQuotaBytes) })}
                    </li>
                    <li>{t('subscription.devices', { count: plan.limits.devices })}</li>
                    <li>
                      {t('subscription.assistant', {
                        count: number(plan.limits.assistantMonthlyTokens),
                      })}
                    </li>
                    {plan.limits.sso ? <li>{t('subscription.sso')}</li> : null}
                  </ul>
                  {plan.id !== 'free' &&
                  plan.id !== subscription.plan &&
                  plans.provider !== 'none' ? (
                    <Button
                      variant="primary"
                      onClick={() => void checkout.run(plan.id as 'plus' | 'pro' | 'business')}
                    >
                      {t('subscription.choose', { plan: plan.name })}
                    </Button>
                  ) : null}
                </Card>
              ))}
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}
