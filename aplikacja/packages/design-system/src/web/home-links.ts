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

/** Page of Nexus Home where an account is registered; the account is also the person's `@nexus.mail.pl` mailbox. */
export const HOME_REGISTRATION_PATH = '/zaloz-konto';

/**
 * The registration page of Nexus Home, on the host of its account page. A mail portal does not create
 * accounts or mailboxes; it sends the person here (decisions 33 and 34).
 */
export function homeRegistrationUrl(accountUrl: string): string {
  return new URL(HOME_REGISTRATION_PATH, accountUrl).toString();
}
