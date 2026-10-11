/** Origin that serves the Turnstile widget and its frame. */
export const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com';

/**
 * The page policy with room for the captcha widget: its frame may open, nothing else is loosened (the script is
 * loaded by our own nonced script, which `strict-dynamic` already trusts). Without a site key the policy is unchanged.
 */
export function withCaptchaPolicy(policy: string, siteKey: string | undefined): string {
  if (!siteKey) return policy;
  return policy
    .split('; ')
    .map((directive) => (directive === "frame-src 'self'" ? `${directive} ${CAPTCHA_ORIGIN}` : directive))
    .join('; ');
}
