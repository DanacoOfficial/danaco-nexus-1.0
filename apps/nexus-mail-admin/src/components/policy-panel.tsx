// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/policy-panel.tsx
// Responsibility:   Implements policy-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, Input, homeSecurityUrl } from '@nexus-mail/design-system/web';
import { useEffect, useState } from 'react';
import type { SavingPanelProps } from './panel';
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
    <Card aria-label={t.policyRetention}>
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
            <Input
              className="w-32"
              label={t.retentionDays}
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(event) => {
                setDays(event.target.value);
              }}
            />
            <Button type="submit" variant="primary">
              {t.saveRetention}
            </Button>
          </form>
        )}
      </ResourceView>
    </Card>
  );
}

/**
 * Policies of the organization: mail retention (independent of the plan) and a pointer to Nexus Home, which owns
 * the sign-in rules of accounts (ADR-0031). Sending and receiving limits do not exist (ADR-0107).
 */
export function PolicyPanel(props: SavingPanelProps & { homeAccountUrl: string }) {
  const { t, homeAccountUrl } = props;
  return (
    <div className="flex flex-col gap-4">
      <Retention {...props} />
      <Card aria-label={t.policySignIn}>
        <h2 className="text-lg font-semibold">{t.policySignIn}</h2>
        <p>{t.policySignInNote}</p>
        <a href={homeSecurityUrl(homeAccountUrl)} className="self-start font-semibold text-accent underline">
          {t.policySignInLink}
        </a>
      </Card>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
