'use client';

import { useState } from 'react';
import type { Locale, MessageKey } from '../i18n/messages';
import { REGISTRARS, type RegistrarId, registrarHint } from '../i18n/registrars';

/** Where the person keeps the domain decides how the records are entered; the steps follow the choice. */
export function RegistrarHints({ t, locale }: { t: Record<MessageKey, string>; locale: Locale }) {
  const [registrar, setRegistrar] = useState<RegistrarId>('other');
  const hint = registrarHint(registrar, locale);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-subtle p-4">
      <label className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t.registrar}</span>
        <select
          className="rounded-lg border border-line bg-canvas px-2 py-1"
          value={registrar}
          onChange={(event) => {
            setRegistrar(event.target.value as RegistrarId);
          }}
        >
          {REGISTRARS.map((id) => (
            <option key={id} value={id}>
              {registrarHint(id, locale).name}
            </option>
          ))}
        </select>
      </label>
      <h4 className="text-muted">
        {t.registrarSteps}: {hint.name}
      </h4>
      <ol className="flex list-decimal flex-col gap-1 pl-6">
        {hint.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
