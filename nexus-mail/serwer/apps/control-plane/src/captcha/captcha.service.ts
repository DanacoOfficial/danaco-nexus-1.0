import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { DomainProblem } from '../problem.js';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 5_000;

export interface CaptchaSettings {
  required: boolean;
  provider: 'turnstile' | null;
  siteKey: string | null;
}

/**
 * Proof that a person is at the keyboard before a mailbox is created (ADR-0094). Cloudflare Turnstile: the widget in
 * Account Center yields a one-time token that this service verifies with the secret key. Without a secret key
 * the check is off and mailboxes are created as before; a verification service that does not answer refuses the request.
 */
@Injectable()
export class CaptchaService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  settings(): CaptchaSettings {
    const required = this.config.TURNSTILE_SECRET_KEY !== undefined;
    return {
      required,
      provider: required ? 'turnstile' : null,
      siteKey: required ? (this.config.TURNSTILE_SITE_KEY ?? null) : null,
    };
  }

  /** Passes when the check is off or the token is valid; a token is good for one verification. */
  async require(token: string | undefined, remoteIp: string | undefined): Promise<void> {
    const secret = this.config.TURNSTILE_SECRET_KEY;
    if (secret === undefined) return;
    if (!token) throw new DomainProblem(400, 'captcha-required', 'The captcha token is missing');
    let outcome: { success?: boolean } | null;
    try {
      const response = await fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret,
          response: token,
          ...(remoteIp && remoteIp !== 'unknown' ? { remoteip: remoteIp } : {}),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      outcome = response.ok ? ((await response.json()) as { success?: boolean }) : null;
    } catch {
      outcome = null;
    }
    if (outcome === null)
      throw new DomainProblem(503, 'captcha-unavailable', 'The captcha could not be verified', 'Try again later');
    if (outcome.success !== true)
      throw new DomainProblem(400, 'captcha-failed', 'The captcha token was not accepted');
  }
}
