// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/external-accounts-panel/external-accounts-panel.tsx
// Responsibility:   Implements external-accounts-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, Input, Select } from '@nexus-mail/design-system/web';
import {
  type ClientMessageKey,
  describeError,
  type DiscoveredSetup,
  type ExternalAccount,
  type PasswordAccountInput,
  type ServerEndpoint,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { useApp } from '../../app-context.js';
import { tauriShell } from '../../shell.js';
import { FailureView, LoadingView } from '../state-views.js';
import './external-accounts-panel.css';

interface Draft {
  kind: 'imap' | 'ews';
  email: string;
  displayName: string;
  username: string;
  password: string;
  imap: ServerEndpoint;
  smtp: ServerEndpoint;
  url: string;
  guess: boolean | null;
}

const BLANK: Draft = {
  kind: 'imap',
  email: '',
  displayName: '',
  username: '',
  password: '',
  imap: { host: '', port: 993, security: 'tls' },
  smtp: { host: '', port: 465, security: 'tls' },
  url: '',
  guess: null,
};

const SECURITY = ['tls', 'starttls'] as const;

function Endpoint(props: {
  title: string;
  value: ServerEndpoint;
  onChange: (value: ServerEndpoint) => void;
  portLabel: string;
  securityLabel: string;
  labels: Record<ServerEndpoint['security'], string>;
}) {
  const { value, onChange } = props;
  return (
    <div className="external-accounts-row">
      <Input
        label={props.title}
        value={value.host}
        onChange={(event) => {
          onChange({ ...value, host: event.target.value });
        }}
      />
      <Input
        label={props.portLabel}
        type="number"
        value={String(value.port)}
        onChange={(event) => {
          onChange({ ...value, port: Number(event.target.value) });
        }}
      />
      <Select
        label={props.securityLabel}
        value={value.security}
        options={SECURITY.map((entry) => ({ value: entry, label: props.labels[entry] }))}
        onChange={(event) => {
          onChange({ ...value, security: event.target.value as ServerEndpoint['security'] });
        }}
      />
    </div>
  );
}

/** Accounts at other providers: the list, and a wizard that finds the settings and saves the account on the server. */
export function ExternalAccountsPanel() {
  const { externalAccounts, translator } = useApp();
  const t = translator.t;
  const list = useLoad(async () => {
    const [capabilities, accounts] = await Promise.all([externalAccounts.capabilities(), externalAccounts.list()]);
    return { capabilities, accounts };
  }, [externalAccounts]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [renewing, setRenewing] = useState<{ account: ExternalAccount; password: string } | null>(null);

  const fail = (error: unknown) => {
    const human = describeError(error);
    setStatus(t(human.key, human.params));
  };

  const discover = async () => {
    if (!draft) return;
    setBusy(true);
    setStatus(t('external.discovering'));
    try {
      const setups = await externalAccounts.discover(draft.email);
      const found: DiscoveredSetup | undefined = setups.find((setup) => setup.kind === 'imap') ?? setups[0];
      if (found?.kind === 'imap' && found.imap && found.smtp) {
        setDraft({
          ...draft,
          username: found.usernameIsAddress ? draft.email : draft.username,
          imap: found.imap,
          smtp: found.smtp,
          guess: found.confidence === 'guess',
        });
        setStatus(found.confidence === 'guess' ? t('external.guess') : t('external.known'));
      } else setStatus(null);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const input: PasswordAccountInput = {
        kind: draft.kind,
        email: draft.email,
        username: draft.username || draft.email,
        password: draft.password,
        ...(draft.displayName ? { displayName: draft.displayName } : {}),
        ...(draft.kind === 'imap' ? { imap: draft.imap, smtp: draft.smtp } : { url: draft.url }),
      };
      await externalAccounts.addWithPassword(input);
      setDraft(null);
      setStatus(t('external.saved'));
      list.reload();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: 'google' | 'microsoft') => {
    try {
      await tauriShell.openExternal(await externalAccounts.startOAuth(provider, draft?.email || undefined));
      setStatus(t('external.oauthStarted'));
    } catch (error) {
      fail(error);
    }
  };

  const remove = async (account: ExternalAccount) => {
    try {
      await externalAccounts.remove(account.id);
      setStatus(t('external.removed'));
      list.reload();
    } catch (error) {
      fail(error);
    }
  };

  const changePassword = async () => {
    if (!renewing || renewing.password === '') return;
    try {
      await externalAccounts.updatePassword(renewing.account.id, renewing.password);
      setRenewing(null);
      list.reload();
    } catch (error) {
      fail(error);
    }
  };

  if (list.status === 'loading') return <LoadingView />;
  if (list.status === 'failed') return <FailureView error={list.error} onRetry={list.reload} />;
  const { capabilities, accounts } = list.data;
  if (!capabilities.enabled) return <p>{t('external.disabled')}</p>;
  const securityLabels = { tls: t('external.security.tls'), starttls: t('external.security.starttls') };

  return (
    <div className="external-accounts">
      <p className="external-accounts-hint">{t('external.intro')}</p>
      {accounts.length === 0 ? <p>{t('external.none')}</p> : null}
      <ul className="external-accounts-list">
        {accounts.map((account) => (
          <li key={account.id} className="external-accounts-item">
            <span className="external-accounts-name">
              {account.displayName} ({account.email})
            </span>
            <span>{t(`external.status.${account.status}` as ClientMessageKey)}</span>
            <span className="external-accounts-kind">{t(`external.kind.${account.kind}` as ClientMessageKey)}</span>
            {account.kind === 'imap' || account.kind === 'ews' ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setRenewing({ account, password: '' });
                }}
              >
                {t('external.updatePassword')}
              </Button>
            ) : null}
            <Button size="sm" variant="danger" onClick={() => void remove(account)}>
              {t('external.remove')}
            </Button>
          </li>
        ))}
      </ul>
      <div className="external-accounts-row">
        <Button
          disabled={accounts.length >= capabilities.maxAccounts}
          onClick={() => {
            setDraft(BLANK);
            setStatus(null);
          }}
        >
          {t('external.add')}
        </Button>
        <Button variant="ghost" onClick={list.reload}>
          {t('external.refresh')}
        </Button>
        {capabilities.providers.gmail ? (
          <Button onClick={() => void oauth('google')}>{t('external.google')}</Button>
        ) : null}
        {capabilities.providers.microsoft ? (
          <Button onClick={() => void oauth('microsoft')}>{t('external.microsoft')}</Button>
        ) : null}
      </div>
      {accounts.length >= capabilities.maxAccounts ? (
        <p>{t('external.limit', { count: capabilities.maxAccounts })}</p>
      ) : null}
      {renewing ? (
        <form
          className="external-accounts-row"
          onSubmit={(event) => {
            event.preventDefault();
            void changePassword();
          }}
        >
          <Input
            label={t('external.newPassword')}
            type="password"
            autoComplete="off"
            value={renewing.password}
            onChange={(event) => {
              setRenewing({ ...renewing, password: event.target.value });
            }}
          />
          <Button type="submit" variant="primary" disabled={renewing.password === ''}>
            {t('actions.save')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setRenewing(null);
            }}
          >
            {t('actions.cancel')}
          </Button>
        </form>
      ) : null}
      {draft ? (
        <form
          className="external-accounts-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Select
            label={t('external.kind')}
            value={draft.kind}
            options={[
              { value: 'imap', label: t('external.kind.imap') },
              ...(capabilities.providers.ews ? [{ value: 'ews', label: t('external.kind.ews') }] : []),
            ]}
            onChange={(event) => {
              setDraft({ ...draft, kind: event.target.value as Draft['kind'] });
            }}
          />
          <div className="external-accounts-row">
            <Input
              label={t('external.email')}
              type="email"
              value={draft.email}
              onChange={(event) => {
                setDraft({ ...draft, email: event.target.value });
              }}
            />
            <Button disabled={busy || draft.email === ''} onClick={() => void discover()}>
              {t('external.discover')}
            </Button>
          </div>
          <Input
            label={t('external.displayName')}
            value={draft.displayName}
            onChange={(event) => {
              setDraft({ ...draft, displayName: event.target.value });
            }}
          />
          <Input
            label={t('external.username')}
            value={draft.username}
            onChange={(event) => {
              setDraft({ ...draft, username: event.target.value });
            }}
          />
          <Input
            label={t('external.password')}
            type="password"
            autoComplete="off"
            value={draft.password}
            onChange={(event) => {
              setDraft({ ...draft, password: event.target.value });
            }}
          />
          {draft.kind === 'imap' ? (
            <>
              <Endpoint
                title={t('external.imapHost')}
                portLabel={t('external.imapPort')}
                securityLabel={t('external.security')}
                labels={securityLabels}
                value={draft.imap}
                onChange={(imap) => {
                  setDraft({ ...draft, imap });
                }}
              />
              <Endpoint
                title={t('external.smtpHost')}
                portLabel={t('external.smtpPort')}
                securityLabel={t('external.security')}
                labels={securityLabels}
                value={draft.smtp}
                onChange={(smtp) => {
                  setDraft({ ...draft, smtp });
                }}
              />
            </>
          ) : (
            <Input
              label={t('external.ewsUrl')}
              value={draft.url}
              onChange={(event) => {
                setDraft({ ...draft, url: event.target.value });
              }}
            />
          )}
          <div className="external-accounts-row">
            <Button type="submit" variant="primary" loading={busy} disabled={draft.email === '' || draft.password === ''}>
              {t('actions.save')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(null);
              }}
            >
              {t('actions.cancel')}
            </Button>
          </div>
        </form>
      ) : null}
      <p role="status">{status}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
