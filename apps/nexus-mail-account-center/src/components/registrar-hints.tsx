// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/registrar-hints.tsx
// Responsibility:   Implements registrar-hints.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Select } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { Locale, MessageKey } from '../i18n/messages';
import { REGISTRARS, type RegistrarId, registrarHint } from '../i18n/registrars';

/** Where the person keeps the domain decides how the records are entered; the steps follow the choice. */
export function RegistrarHints({ t, locale }: { t: Record<MessageKey, string>; locale: Locale }) {
  const [registrar, setRegistrar] = useState<RegistrarId>('other');
  const hint = registrarHint(registrar, locale);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-subtle p-4">
      <Select
        label={t.registrar}
        value={registrar}
        options={REGISTRARS.map((id) => ({ value: id, label: registrarHint(id, locale).name }))}
        onChange={(event) => {
          setRegistrar(event.target.value as RegistrarId);
        }}
      />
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
