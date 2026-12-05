// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/sharing-panel/sharing-panel.tsx
// Responsibility:   Implements sharing-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, ConfirmAction, Input, Select } from '@nexus-mail/design-system/web';
import { describeError } from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import type { DelegateAccess } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { FailureView, LoadingView } from '../state-views.js';
import './sharing-panel.css';

/** Delegation of the person's own mailbox to colleagues (JMAP Sharing): read, or read and send as the owner. */
export function SharingPanel() {
  const { ownAccount, account, translator } = useApp();
  const t = translator.t;
  const sharing = ownAccount.sharing();
  const own = account.mail.accountId === ownAccount.mail.accountId;
  const delegates = useLoad(() => sharing.delegates(), [ownAccount]);
  const [email, setEmail] = useState('');
  const [access, setAccess] = useState<DelegateAccess>('read');
  const [status, setStatus] = useState<string | null>(null);

  if (!own) return <p>{t('shared.onlyOwn')}</p>;
  if (delegates.status === 'loading') return <LoadingView />;
  if (delegates.status === 'failed')
    return <FailureView error={delegates.error} onRetry={delegates.reload} />;

  const grant = async () => {
    try {
      const person = await sharing.findPrincipal(email.trim());
      if (!person) {
        setStatus(t('shared.notFound'));
        return;
      }
      await sharing.share(person.id, access);
      setEmail('');
      setStatus(t('shared.granted'));
      delegates.reload();
    } catch (error) {
      const human = describeError(error);
      setStatus(t(human.key, human.params));
    }
  };

  const revoke = async (id: string) => {
    try {
      await sharing.share(id, null);
      setStatus(t('shared.revoked'));
      delegates.reload();
    } catch (error) {
      const human = describeError(error);
      setStatus(t(human.key, human.params));
    }
  };

  return (
    <div className="sharing-panel">
      <p className="sharing-panel-hint">{t('shared.intro')}</p>
      {delegates.data.length === 0 ? <p>{t('shared.none')}</p> : null}
      <ul className="sharing-panel-list">
        {delegates.data.map((delegate) => (
          <li key={delegate.id} className="sharing-panel-row">
            <span className="sharing-panel-name">
              {delegate.name} ({delegate.email})
            </span>
            <span>{delegate.access === 'read' ? t('shared.read') : t('shared.readSend')}</span>
            <ConfirmAction
              label={t('shared.revoke')}
              accessibleName={`${t('shared.revoke')} ${delegate.email}`}
              title={t('confirm.revokeTitle')}
              description={t('confirm.irreversible')}
              target={delegate.email}
              confirmLabel={t('shared.revoke')}
              cancelLabel={t('actions.cancel')}
              closeLabel={t('actions.close')}
              variant="danger"
              size="sm"
              onConfirm={() => revoke(delegate.id)}
            />
          </li>
        ))}
      </ul>
      <form
        className="sharing-panel-row"
        onSubmit={(event) => {
          event.preventDefault();
          void grant();
        }}
      >
        <Input
          label={t('shared.address')}
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <Select
          label={t('shared.access')}
          value={access}
          options={[
            { value: 'read', label: t('shared.read') },
            { value: 'read-send', label: t('shared.readSend') },
          ]}
          onChange={(event) => {
            setAccess(event.target.value as DelegateAccess);
          }}
        />
        <Button type="submit" variant="primary" disabled={email.trim() === ''}>
          {t('shared.grant')}
        </Button>
      </form>
      <p role="status">{status}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
