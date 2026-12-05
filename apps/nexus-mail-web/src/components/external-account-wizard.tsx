// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/external-account-wizard.tsx
// Responsibility:   Implements external-account-wizard.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useState } from 'react';
import {
  type DiscoveredSetup,
  type ExternalAccount,
  type ExternalAccountsApi,
  ExternalApiError,
  type ExternalCapabilities,
  type ServerEndpoint,
} from '../client/external-accounts';
import type { MessageKey } from '../i18n/messages';
import { Dialog } from './dialog';

type Method = 'google' | 'microsoft' | 'imap' | 'ews';

export interface ExternalAccountWizardProps {
  t: Record<MessageKey, string>;
  api: Pick<ExternalAccountsApi, 'discover' | 'startOAuth' | 'addWithPassword'>;
  capabilities: ExternalCapabilities;
  onClose: () => void;
  onAdded: (account: ExternalAccount) => void;
  /** Sends the browser to the provider's consent page. */
  navigate?: (url: string) => void;
}

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const primary = 'rounded-lg bg-accent px-3 py-2 text-on-accent disabled:opacity-50';
const secondary = 'rounded-lg border border-line px-3 py-2 hover:bg-hover disabled:opacity-50';

const EMPTY: ServerEndpoint = { host: '', port: 993, security: 'tls' };

function methodsOf(setups: readonly DiscoveredSetup[], capabilities: ExternalCapabilities): Method[] {
  const kinds = new Set(setups.map((setup) => setup.kind));
  const methods: Method[] = [];
  if (kinds.has('gmail') && capabilities.providers.gmail) methods.push('google');
  if (kinds.has('microsoft') && capabilities.providers.microsoft) methods.push('microsoft');
  methods.push('imap');
  if (capabilities.providers.ews) methods.push('ews');
  return methods;
}

function EndpointFields({
  t,
  label,
  value,
  onChange,
}: {
  t: Record<MessageKey, string>;
  label: string;
  value: ServerEndpoint;
  onChange: (value: ServerEndpoint) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <input
          aria-label={label}
          className={`${field} min-w-0 flex-1`}
          value={value.host}
          onChange={(event) => {
            onChange({ ...value, host: event.target.value.trim() });
          }}
        />
        <input
          aria-label={`${label}: ${t.wizardPort}`}
          type="number"
          min={1}
          max={65535}
          className={`${field} w-24`}
          value={value.port}
          onChange={(event) => {
            onChange({ ...value, port: Number(event.target.value) });
          }}
        />
        <select
          aria-label={`${label}: ${t.wizardSecurity}`}
          className={field}
          value={value.security}
          onChange={(event) => {
            onChange({ ...value, security: event.target.value === 'starttls' ? 'starttls' : 'tls' });
          }}
        >
          <option value="tls">{t.wizardTls}</option>
          <option value="starttls">{t.wizardStarttls}</option>
        </select>
      </div>
    </fieldset>
  );
}

function errorText(t: Record<MessageKey, string>, error: unknown): string {
  if (!(error instanceof ExternalApiError)) return t.wizardErrorGeneric;
  if (error.type === 'external-account/auth') return t.wizardErrorAuth;
  if (error.type === 'external-account/unreachable' || error.type === 'external-account/protocol') {
    return t.wizardErrorUnreachable;
  }
  if (error.type === 'external-account/forbidden-host') return t.wizardErrorForbidden;
  if (error.type === 'external-account-exists') return t.wizardErrorExists;
  if (error.type === 'external-account-limit') return t.wizardErrorLimit;
  if (error.type === 'provider-not-configured') return t.wizardProviderUnavailable;
  return t.wizardErrorGeneric;
}

/** Adds an account at another provider: address, detected settings, then sign-in through the provider or a password. */
export function ExternalAccountWizard({
  t,
  api,
  capabilities,
  onClose,
  onAdded,
  navigate = (url) => {
    window.location.assign(url);
  },
}: ExternalAccountWizardProps) {
  const [step, setStep] = useState<'address' | 'method'>('address');
  const [address, setAddress] = useState('');
  const [setups, setSetups] = useState<DiscoveredSetup[]>([]);
  const [method, setMethod] = useState<Method>('imap');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [guessed, setGuessed] = useState(false);
  const [imap, setImap] = useState<ServerEndpoint>(EMPTY);
  const [smtp, setSmtp] = useState<ServerEndpoint>({ host: '', port: 465, security: 'tls' });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [displayName, setDisplayName] = useState('');

  async function detect() {
    const email = address.trim();
    setBusy(true);
    setProblem(null);
    try {
      const found = await api.discover(email);
      const best = found.find((setup) => setup.imap) ?? null;
      setSetups(found);
      setGuessed(best?.confidence === 'guess');
      if (best?.imap) setImap(best.imap);
      if (best?.smtp) setSmtp(best.smtp);
      setUsername(best && !best.usernameIsAddress ? (email.split('@')[0] ?? email) : email);
      setMethod(methodsOf(found, capabilities)[0] ?? 'imap');
      setStep('method');
    } catch (error) {
      setProblem(errorText(t, error));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setProblem(null);
    const email = address.trim();
    try {
      if (method === 'google' || method === 'microsoft') {
        navigate(await api.startOAuth(method, email));
        return;
      }
      const common = {
        email,
        username: username.trim(),
        password,
        ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      };
      const added = await api.addWithPassword(
        method === 'imap'
          ? { kind: 'imap', imap, smtp, ...common }
          : { kind: 'ews', url: url.trim(), ...common },
      );
      onAdded(added);
      onClose();
    } catch (error) {
      setProblem(errorText(t, error));
    } finally {
      setBusy(false);
    }
  }

  const available = methodsOf(setups, capabilities);
  const unavailableProvider = setups.some(
    (setup) =>
      (setup.kind === 'gmail' && !capabilities.providers.gmail) ||
      (setup.kind === 'microsoft' && !capabilities.providers.microsoft),
  );
  const labels: Record<Method, string> = {
    google: t.wizardGoogle,
    microsoft: t.wizardMicrosoft,
    imap: t.wizardImap,
    ews: t.wizardEws,
  };
  const passwordMethod = method === 'imap' || method === 'ews';

  return (
    <Dialog title={t.wizardTitle} closeLabel={t.close} onClose={onClose}>
      {!capabilities.enabled ? (
        <p role="status">{t.wizardUnavailable}</p>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (step === 'address') void detect();
            else void submit();
          }}
        >
          <label className="flex flex-col gap-1">
            {t.wizardAddress}
            <input
              data-autofocus
              type="email"
              required
              autoComplete="email"
              disabled={step !== 'address'}
              className={field}
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
              }}
            />
          </label>
          {step === 'method' ? (
            <>
              {setups.length === 0 ? <p role="status">{t.wizardNoSetup}</p> : null}
              {guessed ? <p role="status">{t.wizardGuess}</p> : null}
              {unavailableProvider ? <p role="status">{t.wizardProviderUnavailable}</p> : null}
              <fieldset className="flex flex-col gap-1">
                <legend className="font-medium">{t.wizardMethod}</legend>
                {available.map((entry) => (
                  <label key={entry} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="method"
                      checked={method === entry}
                      onChange={() => {
                        setMethod(entry);
                      }}
                    />
                    {labels[entry]}
                  </label>
                ))}
              </fieldset>
              {method === 'imap' ? (
                <>
                  <EndpointFields t={t} label={t.wizardImapHost} value={imap} onChange={setImap} />
                  <EndpointFields t={t} label={t.wizardSmtpHost} value={smtp} onChange={setSmtp} />
                </>
              ) : null}
              {method === 'ews' ? (
                <label className="flex flex-col gap-1">
                  {t.wizardEwsUrl}
                  <input
                    type="url"
                    required
                    placeholder="https://mail.example.com/EWS/Exchange.asmx"
                    className={field}
                    value={url}
                    onChange={(event) => {
                      setUrl(event.target.value);
                    }}
                  />
                </label>
              ) : null}
              {passwordMethod ? (
                <>
                  <label className="flex flex-col gap-1">
                    {t.wizardUsername}
                    <input
                      required
                      autoComplete="username"
                      className={field}
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value);
                      }}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    {t.wizardPassword}
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      className={field}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                      }}
                    />
                  </label>
                  <p className="text-sm text-muted">{t.wizardPasswordHint}</p>
                  <label className="flex flex-col gap-1">
                    {t.wizardDisplayName}
                    <input
                      className={field}
                      value={displayName}
                      onChange={(event) => {
                        setDisplayName(event.target.value);
                      }}
                    />
                  </label>
                </>
              ) : null}
            </>
          ) : null}
          {problem ? <p role="alert">{problem}</p> : null}
          {busy ? <p role="status">{step === 'address' ? t.wizardDetecting : t.wizardSaving}</p> : null}
          <div className="flex justify-end gap-2">
            {step === 'method' ? (
              <button
                type="button"
                className={secondary}
                disabled={busy}
                onClick={() => {
                  setStep('address');
                  setProblem(null);
                }}
              >
                {t.wizardBack}
              </button>
            ) : null}
            <button type="submit" className={primary} disabled={busy || address.trim() === ''}>
              {step === 'address' ? t.wizardDetect : passwordMethod ? t.wizardSave : labels[method]}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
