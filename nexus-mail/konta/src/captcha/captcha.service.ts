import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { Errors } from '../common/errors.js';

const VERIFY_URLS = {
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  hcaptcha: 'https://api.hcaptcha.com/siteverify',
} as const;

/**
 * Server-side captcha verification (Cloudflare Turnstile or hCaptcha — both accept the same form
 * fields). The `none` provider is rejected by the configuration schema in production.
 */
@Injectable()
export class CaptchaService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject('FETCH') private readonly fetchImpl: typeof fetch,
  ) {}

  async verify(token: string | undefined, remoteIp: string): Promise<void> {
    const provider = this.config.CAPTCHA_PROVIDER;
    if (provider === 'none') return;
    if (!token) throw Errors.captchaFailed();
    const body = new URLSearchParams({
      secret: this.config.CAPTCHA_SECRET ?? '',
      response: token,
      remoteip: remoteIp,
    });
    let success: boolean;
    try {
      const response = await this.fetchImpl(VERIFY_URLS[provider], {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5000),
      });
      success = response.ok && ((await response.json()) as { success?: unknown }).success === true;
    } catch {
      success = false;
    }
    if (!success) throw Errors.captchaFailed();
  }
}
