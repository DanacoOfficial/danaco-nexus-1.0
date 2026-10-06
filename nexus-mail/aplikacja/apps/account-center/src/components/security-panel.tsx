'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

interface MfaState {
  totp: boolean;
  passkeys: number;
  backupCodesRemaining: number;
  required: boolean;
}

interface Device {
  id: string;
  userAgent: string;
  ipAddress: string;
  lastSeenAt: string;
  current: boolean;
}

async function call<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: HEADERS,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = (await response.json().catch(() => ({}))) as T & { title?: string };
  if (!response.ok) throw new Error(payload.title ?? `HTTP ${response.status}`);
  return payload;
}

/**
 * Security of the Nexus account: the authenticator app (TOTP) with backup codes, and the devices
 * signed in to the account (ADR-0008). Every change is made by Nexus Accounts with the person's token.
 */
export function SecurityPanel({ t, locale }: { t: Record<MessageKey, string>; locale: string }) {
  const [state, setState] = useState<MfaState | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [enrolment, setEnrolment] = useState<{ secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await call<Partial<MfaState>>('/api/security');
      // Only a well-formed answer replaces the state; anything else leaves the section empty.
      setState(typeof next.totp === 'boolean' ? (next as MfaState) : null);
      const listed: unknown = await call('/api/security/devices');
      setDevices(Array.isArray(listed) ? (listed as Device[]) : []);
    } catch (error) {
      setFailure((error as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(action: () => Promise<void>) {
    setFailure(null);
    try {
      await action();
      await load();
    } catch (error) {
      setFailure((error as Error).message);
    }
  }

  const step = (name: string, body?: unknown) =>
    call<Record<string, unknown>>(`/api/security?step=${name}`, 'POST', body);

  return (
    <section aria-labelledby="nm-security" className="flex flex-col gap-3">
      <h2 id="nm-security" className="text-lg font-semibold">
        {t.security}
      </h2>
      <h3 className="font-semibold">{t.twoFactor}</h3>
      {state ? (
        <p>
          {state.totp ? t.twoFactorOn : t.twoFactorOff}
          {state.required && !state.totp ? ` ${t.twoFactorRequired}` : ''}
        </p>
      ) : null}

      {state && !state.totp && !enrolment ? (
        <button
          type="button"
          className="self-start rounded-lg bg-accent px-3 py-1 text-on-accent"
          onClick={() =>
            void act(async () => {
              const started = await step('begin-totp');
              setEnrolment({ secret: String(started['secret']) });
            })
          }
        >
          {t.enableTotp}
        </button>
      ) : null}

      {enrolment ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void act(async () => {
              const confirmed = await step('confirm-totp', { code });
              setCodes((confirmed['backupCodes'] as string[] | undefined) ?? []);
              setEnrolment(null);
              setCode('');
            });
          }}
        >
          <p>{t.totpScan}</p>
          <p>
            {t.totpSecret}: <code data-testid="totp-secret">{enrolment.secret}</code>
          </p>
          <label className="flex flex-col">
            <span>{t.code}</span>
            <input
              className="rounded-lg border border-line bg-canvas px-3 py-1"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
              }}
            />
          </label>
          <button type="submit" className="self-start rounded-lg bg-accent px-3 py-1 text-on-accent">
            {t.confirm}
          </button>
        </form>
      ) : null}

      {codes ? (
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">{t.backupCodes}</h3>
          <p>{t.backupCodesNote}</p>
          <ul aria-label={t.backupCodes} className="grid grid-cols-2 gap-1 font-mono">
            {codes.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {state?.totp ? (
        <>
          <p>
            {t.backupCodesLeft}: {state.backupCodesRemaining} · {t.passkeys}: {state.passkeys}
          </p>
          <button
            type="button"
            className="self-start rounded-lg px-3 py-1 text-accent"
            onClick={() =>
              void act(async () => {
                const renewed = await step('backup-codes');
                setCodes((renewed['backupCodes'] as string[] | undefined) ?? []);
              })
            }
          >
            {t.newBackupCodes}
          </button>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void act(async () => {
                await step('disable-totp', { code });
                setCodes(null);
                setCode('');
              });
            }}
          >
            <label className="flex flex-col">
              <span>{t.disableCode}</span>
              <input
                className="rounded-lg border border-line bg-canvas px-3 py-1"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                }}
              />
            </label>
            <button type="submit" className="rounded-lg px-3 py-1 text-danger">
              {t.disableTotp}
            </button>
          </form>
        </>
      ) : null}

      <h3 className="font-semibold">{t.devices}</h3>
      <ul className="flex flex-col gap-2">
        {devices.map((device) => (
          <li
            key={device.id}
            className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2"
          >
            <span>
              {device.userAgent} · {device.ipAddress} · {t.lastSeen}{' '}
              {new Date(device.lastSeenAt).toLocaleString(locale)}
              {device.current ? ` (${t.thisDevice})` : ''}
            </span>
            {device.current ? null : (
              <button
                type="button"
                className="text-danger"
                onClick={() =>
                  void act(async () => {
                    await call(`/api/security/devices/${encodeURIComponent(device.id)}`, 'DELETE');
                  })
                }
              >
                {t.signOutDevice}
              </button>
            )}
          </li>
        ))}
      </ul>

      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
    </section>
  );
}
