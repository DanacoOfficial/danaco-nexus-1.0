'use client';

import { useEffect, useState } from 'react';
import type { SendingLimits } from '../client/admin-client';
import { fromFields, type LimitFields, toFields } from '../lib/limits';
import { inputClass, primaryButtonClass, type Texts } from './panel';
import { ResourceView, useResource } from './resource';

/** Sending limits of one organization or mailbox; an empty field keeps the platform default. */
export function LimitsForm({
  t,
  label,
  inputs,
  load,
  save,
  onError,
  onSaved,
}: {
  t: Texts;
  label: string;
  inputs: readonly unknown[];
  load: () => Promise<SendingLimits>;
  save: (limits: SendingLimits) => Promise<SendingLimits>;
  onError: (error: unknown) => void;
  onSaved: () => void;
}) {
  const { state, reload } = useResource(load, inputs, onError);
  const [fields, setFields] = useState<LimitFields | null>(null);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (state.status === 'ready') setFields(toFields(state.data));
  }, [state]);
  const field = (key: keyof LimitFields, text: string, hint: string) => (
    <label className="flex flex-col gap-1">
      {text}
      <input
        inputMode="numeric"
        className={`${inputClass} w-44`}
        placeholder={hint}
        value={fields?.[key] ?? ''}
        onChange={(event) => {
          setInvalid(false);
          setFields((current) => (current ? { ...current, [key]: event.target.value } : current));
        }}
      />
    </label>
  );
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {() => (
        <form
          aria-label={label}
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const limits = fields ? fromFields(fields) : null;
            if (!limits) {
              setInvalid(true);
              return;
            }
            save(limits).then((saved) => {
              setFields(toFields(saved));
              onSaved();
            }, onError);
          }}
        >
          <h3 className="font-semibold">{label}</h3>
          <div className="flex flex-wrap items-end gap-3">
            {field('dailyRecipients', t.limitDailyRecipients, '1–1 000 000')}
            {field('maxMessageMegabytes', t.limitMessageSize, '1–2047')}
            {field('maxRecipients', t.limitRecipients, '1–1000')}
            <button type="submit" className={primaryButtonClass}>
              {t.saveLimits}
            </button>
          </div>
          <p className="text-muted">{t.limitsHint}</p>
          {invalid ? (
            <p role="alert" className="text-danger">
              {t.limitsInvalid}
            </p>
          ) : null}
        </form>
      )}
    </ResourceView>
  );
}
