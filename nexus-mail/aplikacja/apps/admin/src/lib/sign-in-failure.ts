import type { MessageKey } from '../i18n/messages';

type Texts = Record<MessageKey, string>;

/** Sign-in refusals the person can act on; the codes are those of the sign-in flow (`OidcError.code`). */
const KNOWN: Record<string, MessageKey> = {
  login_expired: 'signInExpired',
  access_denied: 'signInDenied',
};

/**
 * The sentence for the sign-in error page. The `reason` of the address is only a code that picks one of
 * our own sentences; an unknown code, or any text a link might carry, gets the general sentence and is never shown.
 */
export function signInFailureText(t: Texts, reason: string | null | undefined): string {
  const key = reason && Object.hasOwn(KNOWN, reason) ? KNOWN[reason] : undefined;
  return t[key ?? 'signInFailed'];
}
