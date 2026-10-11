'use client';

import { Button, Input, Select } from '@nexus-mail/design-system/web';
import { useEffect, useRef, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage, readProblem, reasonText } from '../lib/problems';
import { useCaptcha } from './use-captcha';

interface Availability {
  address: string;
  available: boolean;
  reasonCode: string | null;
}

export interface CreatedMailbox {
  id: string;
  address: string;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
const CHECK_DELAY_MS = 300;

/**
 * The address form: the address is checked while it is typed and the mailbox is created in the chosen
 * domain. `heading` is `h2` text; `onCreated` receives the new mailbox.
 */
export function MailboxCreateForm({
  t,
  domains,
  displayName,
  heading,
  captchaSiteKey,
  onCreated,
}: {
  t: Record<MessageKey, string>;
  domains: readonly string[];
  displayName: string;
  heading: string;
  /** Site key of the captcha widget; without it the form works without a captcha. */
  captchaSiteKey?: string | null | undefined;
  onCreated: (mailbox: CreatedMailbox) => void;
}) {
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState(domains[0] ?? '');
  const [check, setCheck] = useState<Availability | null>(null);
  const [checkFailed, setCheckFailed] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const captcha = useCaptcha(captchaSiteKey, t);
  const { enabled, token: captchaToken, take } = captcha;
  // Until when the platform asked for no more checks (`Retry-After`), and for which input the last check ran.
  const pausedUntil = useRef<{ at: number; message: string } | null>(null);
  const checkedFor = useRef('');

  // A new address forgets the answer about the old one.
  useEffect(() => {
    setCheck(null);
    setCheckFailed(null);
    setChecking(false);
    checkedFor.current = '';
  }, [localPart, domain]);

  useEffect(() => {
    const wanted = `${localPart.trim()}@${domain}`;
    // A token works once, so a new token for an address already checked must not start another check.
    if (!localPart.trim() || !domain || checkedFor.current === wanted) return undefined;
    const paused = pausedUntil.current;
    if (paused && Date.now() < paused.at) {
      setCheckFailed(paused.message);
      return undefined;
    }
    setChecking(true);
    if (enabled && !captchaToken) return undefined;
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ localPart: localPart.trim(), domain });
      const sent = enabled ? take() : null;
      if (enabled && !sent) return;
      if (sent) query.set('captchaToken', sent);
      checkedFor.current = wanted;
      void fetch(withBasePath(`/api/availability?${query.toString()}`), { headers: HEADERS })
        .then(async (response) => {
          if (response.ok) return { result: (await response.json()) as Availability, failure: null };
          const refusal = await readProblem(response, t);
          if (refusal.retryAfterSeconds !== null)
            pausedUntil.current = { at: Date.now() + refusal.retryAfterSeconds * 1000, message: refusal.message };
          return { result: null, failure: refusal.message };
        })
        .catch(() => ({ result: null, failure: t.genericError }))
        .then(({ result, failure: message }) => {
          setCheck(result);
          setCheckFailed(result === null ? (message ?? t.genericError) : null);
          setChecking(false);
        });
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [localPart, domain, enabled, captchaToken, take, t]);

  async function submit() {
    setFailure(null);
    setCreating(true);
    try {
      const sent = enabled ? take() : null;
      const response = await fetch(withBasePath('/api/mailboxes'), {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
          localPart: localPart.trim(),
          domain,
          displayName,
          ...(sent ? { captchaToken: sent } : {}),
        }),
      });
      if (!response.ok) {
        setFailure(await problemMessage(response, t));
        return;
      }
      setLocalPart('');
      onCreated((await response.json()) as CreatedMailbox);
    } catch {
      setFailure(t.genericError);
    } finally {
      setCreating(false);
    }
  }

  const status = checking
    ? t.checking
    : checkFailed
      ? checkFailed
      : check
        ? check.available
          ? `${t.available}: ${check.address}`
          : reasonText(t, check.reasonCode)
        : '';
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl bg-surface p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="text-lg font-semibold">{heading}</h2>
      <div className="flex flex-wrap items-end gap-2">
        <Input
          className="min-w-40 flex-1"
          label={t.name}
          value={localPart}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="nm-availability"
          onChange={(event) => {
            setLocalPart(event.target.value);
          }}
        />
        <span className="pb-2">@</span>
        <Select
          label={t.domain}
          value={domain}
          options={domains.map((entry) => ({ value: entry, label: entry }))}
          onChange={(event) => {
            setDomain(event.target.value);
          }}
        />
      </div>
      <p
        id="nm-availability"
        role="status"
        className={check?.available === false || checkFailed ? 'text-danger' : 'text-muted'}
      >
        {status}
      </p>
      {captcha.widget}
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        className="self-start"
        disabled={!check?.available || creating || (enabled && !captchaToken)}
        loading={creating}
      >
        {creating ? t.creating : t.create}
      </Button>
    </form>
  );
}
