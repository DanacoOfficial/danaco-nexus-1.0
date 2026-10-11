'use client';

import { useEffect, useState } from 'react';
import { LimitsForm } from './limits-form';
import { cardClass, inputClass, primaryButtonClass, type SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

/** Mail retention of the organization; legal hold is set per mailbox (Users). */
function Retention({ client, organization, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(
    () => client.retention(organization),
    [client, organization],
    onError,
  );
  const [days, setDays] = useState('');
  useEffect(() => {
    if (state.status === 'ready')
      setDays(state.data.retentionDays === null ? '' : String(state.data.retentionDays));
  }, [state]);
  return (
    <section aria-label={t.policyRetention} className={cardClass}>
      <h2 className="text-lg font-semibold">{t.policyRetention}</h2>
      <ResourceView state={state} t={t} onRetry={reload}>
        {() => (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const value = days.trim() === '' ? null : Number(days);
              client.setRetention(organization, value).then((saved) => {
                setDays(saved.retentionDays === null ? '' : String(saved.retentionDays));
                onSaved();
              }, onError);
            }}
          >
            <label className="flex flex-col gap-1">
              {t.retentionDays}
              <input
                type="number"
                min={1}
                max={3650}
                className={`${inputClass} w-32`}
                value={days}
                onChange={(event) => {
                  setDays(event.target.value);
                }}
              />
            </label>
            <button type="submit" className={primaryButtonClass}>
              {t.saveRetention}
            </button>
          </form>
        )}
      </ResourceView>
    </section>
  );
}

/**
 * Policies of the organization: mail retention, sending limits and a pointer to Nexus Home, which owns
 * the sign-in rules of accounts (ADR-0031).
 */
export function PolicyPanel(props: SavingPanelProps & { homeAccountUrl: string }) {
  const { client, organization, t, onError, onSaved, homeAccountUrl } = props;
  return (
    <div className="flex flex-col gap-4">
      <Retention {...props} />
      <section aria-label={t.limitsTitle} className={cardClass}>
        <LimitsForm
          t={t}
          label={t.limitsTitle}
          inputs={[client, organization]}
          load={() => client.limits(organization)}
          save={(limits) => client.setLimits(organization, limits)}
          onError={onError}
          onSaved={onSaved}
        />
      </section>
      <section aria-label={t.policySignIn} className={cardClass}>
        <h2 className="text-lg font-semibold">{t.policySignIn}</h2>
        <p>{t.policySignInNote}</p>
        <a href={homeAccountUrl} className="self-start font-semibold text-accent underline">
          {t.policySignInLink}
        </a>
      </section>
    </div>
  );
}
