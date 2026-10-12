/** Origin that serves the Turnstile widget, its script and its frame. */
export const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com';

/**
 * The page policy with room for the Turnstile widget (ADR-0094): the origin joins `script-src`, `connect-src` and
 * `frame-src`, the same loosening as the `turnstile` option of `contentSecurityPolicy` in `packages/bff` of the
 * server branch. The site key comes from the platform at run time, so the policy no longer depends on it; when the
 * `bff` package of this branch carries the option, this function is replaced by it.
 */
export function withTurnstilePolicy(policy: string): string {
  const widened = new Set(['script-src', 'connect-src', 'frame-src']);
  return policy
    .split('; ')
    .map((directive) => {
      const name = directive.split(' ')[0] ?? '';
      return widened.has(name) && !directive.includes(CAPTCHA_ORIGIN) ? `${directive} ${CAPTCHA_ORIGIN}` : directive;
    })
    .join('; ');
}
