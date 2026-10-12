'use client';

import { Button } from '@nexus-mail/design-system/web';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { loadTurnstile, type TurnstileApi } from '../lib/turnstile';

export type CaptchaStatus = 'off' | 'loading' | 'ready' | 'failed';

export interface Captcha {
  /** False while no site key is configured: nothing is shown and no token is sent. */
  enabled: boolean;
  status: CaptchaStatus;
  /** The answer of the widget, not yet used; the widget gives a new one after `take`. */
  token: string | null;
  /** Hands over the token for one request and asks the widget for the next one. */
  take: () => string | null;
  /** The widget and its messages; render it where the person is to see it. */
  widget: ReactNode;
}

/**
 * Cloudflare Turnstile in the mode that asks the person only when it has to. A token works once, so every
 * request takes one and the widget solves again in the background. With no site key everything here is inert.
 */
export function useCaptcha(siteKey: string | null | undefined, t: Record<MessageKey, string>): Captcha {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<CaptchaStatus>(siteKey ? 'loading' : 'off');
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const tokenRef = useRef<string | null>(null);
  const api = useRef<{ turnstile: TurnstileApi; id: string } | null>(null);

  useEffect(() => {
    if (!siteKey || !host) return undefined;
    let cancelled = false;
    setStatus('loading');
    loadTurnstile().then(
      (turnstile) => {
        if (cancelled) return;
        try {
          const id: string = turnstile.render(host, {
            sitekey: siteKey,
            appearance: 'interaction-only',
            callback: (answer) => {
              tokenRef.current = answer;
              setToken(answer);
              setStatus('ready');
            },
            'expired-callback': () => {
              tokenRef.current = null;
              setToken(null);
              setStatus('loading');
              turnstile.reset(id);
            },
            'error-callback': () => {
              tokenRef.current = null;
              setToken(null);
              setStatus('failed');
            },
          });
          api.current = { turnstile, id };
        } catch {
          // A key the widget refuses must not leave the form waiting for ever.
          setStatus('failed');
        }
      },
      () => {
        if (!cancelled) setStatus('failed');
      },
    );
    return () => {
      cancelled = true;
      if (api.current) api.current.turnstile.remove(api.current.id);
      api.current = null;
      tokenRef.current = null;
      setToken(null);
    };
  }, [siteKey, host, attempt]);

  const take = useCallback(() => {
    const taken = tokenRef.current;
    tokenRef.current = null;
    setToken(null);
    if (taken) setStatus('loading');
    if (api.current) api.current.turnstile.reset(api.current.id);
    return taken;
  }, []);

  const widget: ReactNode = siteKey ? (
    <div className="flex flex-col gap-2">
      <div ref={setHost} />
      {status === 'loading' ? (
        <p role="status" className="text-muted">
          {t.captchaWaiting}
        </p>
      ) : null}
      {status === 'failed' ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-danger">
          <span>{t.captchaUnavailable}</span>
          <Button
            size="sm"
            onClick={() => {
              setAttempt((value) => value + 1);
            }}
          >
            {t.captchaRetry}
          </Button>
        </div>
      ) : null}
    </div>
  ) : null;

  return { enabled: Boolean(siteKey), status, token, take, widget };
}
