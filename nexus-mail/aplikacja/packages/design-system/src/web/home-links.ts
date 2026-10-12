/** Anchor of the security section (password, second factor, signed-in devices) on the account page of Nexus Home. */
export const HOME_SECURITY_ANCHOR = 'bezpieczenstwo';

/**
 * The security section of the account page of Nexus Home. Passwords, second factors, passkeys and devices are
 * owned by Nexus Home; the mail portals only point there.
 */
export function homeSecurityUrl(accountUrl: string): string {
  const url = new URL(accountUrl);
  url.hash = HOME_SECURITY_ANCHOR;
  return url.toString();
}
