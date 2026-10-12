import { formatDuration } from '@nexus-mail/i18n';
import { count, format, languageOf, type MessageKey } from '../i18n/messages';

type Texts = Record<MessageKey, string>;

/** Why an address cannot be claimed; the codes of the control plane (`reasonCode`). */
export type AddressReason =
  | 'too-short'
  | 'too-long'
  | 'invalid-characters'
  | 'invalid-dots'
  | 'reserved'
  | 'confusable'
  | 'numeric-only'
  | 'taken';

const REASONS: Record<AddressReason, MessageKey> = {
  'too-short': 'reasonTooShort',
  'too-long': 'reasonTooLong',
  'invalid-characters': 'reasonInvalidCharacters',
  'invalid-dots': 'reasonInvalidDots',
  reserved: 'reasonReserved',
  confusable: 'reasonConfusable',
  'numeric-only': 'reasonNumericOnly',
  taken: 'reasonTaken',
};

/** The sentence telling a person why an address was refused; an unknown code gets the generic refusal. */
export function reasonText(t: Texts, code: string | null | undefined): string {
  const key = code ? REASONS[code as AddressReason] : undefined;
  return key ? t[key] : t.problemAddressUnavailable;
}

const PROBLEMS: Record<string, MessageKey> = {
  'sign-in-required': 'problemSignIn',
  'rate-limited': 'problemRateLimited',
  'invalid-request': 'problemInvalidRequest',
  'cross-site': 'problemCrossSite',
  'mailbox-limit': 'problemMailboxLimit',
  'alias-limit': 'problemAliasLimit',
  'list-limit': 'problemListLimit',
  'invalid-recipient': 'problemInvalidRecipient',
  'domain-exists': 'problemDomainExists',
  'domain-limit': 'problemDomainLimit',
  'invalid-domain': 'problemInvalidDomain',
  'domain-in-use': 'problemDomainInUse',
  'domain-not-verified': 'problemDomainNotVerified',
  'domain-not-self-service': 'problemDomainNotSelfService',
  'legal-hold': 'problemLegalHold',
  'mail-server-unavailable': 'problemMailServer',
  'captcha-required': 'problemCaptcha',
  'captcha-failed': 'problemCaptcha',
  'captcha-unavailable': 'problemCaptchaUnavailable',
};

interface Problem {
  type?: unknown;
  title?: unknown;
  limit?: unknown;
  reasonCode?: unknown;
  retryAfterSeconds?: unknown;
}

/** Waiting time offered when a refusal says "later" without saying when. */
export const DEFAULT_WAIT_SECONDS = 60;

/** Seconds to wait, from the `Retry-After` header (seconds) or the problem's own field; the default otherwise. */
function waitSeconds(response: Response, body: Problem): number {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  const field = typeof body.retryAfterSeconds === 'number' ? body.retryAfterSeconds : 0;
  return field > 0 ? Math.ceil(field) : DEFAULT_WAIT_SECONDS;
}

/** The sentence for a refusal and, for a "too many attempts" refusal, how long to wait before trying again. */
export async function readProblem(
  response: Response,
  t: Texts,
): Promise<{ message: string; retryAfterSeconds: number | null }> {
  const body = (await response.json().catch(() => ({}))) as Problem;
  const code = typeof body.type === 'string' ? body.type.slice(body.type.lastIndexOf('/') + 1) : '';
  if (code === 'too-many-attempts') {
    const seconds = waitSeconds(response, body);
    return {
      message: format(t, 'problemTooManyAttempts', { wait: formatDuration(languageOf(t), seconds) }),
      retryAfterSeconds: seconds,
    };
  }
  const message = ((): string => {
    if (code === 'address-unavailable') {
      return reasonText(t, typeof body.reasonCode === 'string' ? body.reasonCode : null);
    }
    if (code === 'member-limit' && typeof body.limit === 'number')
      return count(t, 'problemMemberLimit', body.limit);
    const key = PROBLEMS[code];
    if (!key) return t.genericError;
    return format(t, key, {
      limit: typeof body.limit === 'number' ? body.limit : '',
      detail: typeof body.title === 'string' ? body.title : '',
    });
  })();
  return { message, retryAfterSeconds: null };
}

/** A refusal of the BFF written for a person: the problem type decides the sentence, never the server's text. */
export async function problemMessage(response: Response, t: Texts): Promise<string> {
  return (await readProblem(response, t)).message;
}
