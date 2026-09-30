/**
 * Domain errors carry a stable machine-readable code, the HTTP status and a public message. They are
 * rendered as RFC 9457 problem details; nothing else from an internal error reaches the client.
 */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const Errors = {
  unauthorized: () => new DomainError('unauthorized', 401, 'Authentication is required.'),
  forbidden: () => new DomainError('forbidden', 403, 'You are not allowed to perform this action.'),
  notFound: (what: string) => new DomainError('not_found', 404, `${what} was not found.`),
  conflict: (code: string, message: string) => new DomainError(code, 409, message),
  rateLimited: (retryAfterSeconds: number) =>
    new DomainError('rate_limited', 429, 'Too many requests. Try again later.', { retryAfterSeconds }),
  invalidCredentials: () =>
    new DomainError('invalid_credentials', 401, 'The e-mail address or password is incorrect.'),
  accountLocked: (retryAfterSeconds: number) =>
    new DomainError(
      'account_locked',
      423,
      'The account is temporarily locked after failed sign-in attempts.',
      {
        retryAfterSeconds,
      },
    ),
  invalidToken: () => new DomainError('invalid_token', 400, 'The link is invalid or has expired.'),
  captchaFailed: () => new DomainError('captcha_failed', 400, 'The captcha check did not pass.'),
  weakPassword: (problems: string[]) =>
    new DomainError('weak_password', 422, 'The password does not meet the password policy.', { problems }),
  invalidSecondFactor: () =>
    new DomainError('invalid_second_factor', 401, 'The verification code is incorrect.'),
} as const;

/**
 * The error to show a person: domain errors keep their message and status; anything unexpected becomes
 * a generic error of the given message, so internal details never reach a page or a response body.
 */
export function failure(
  error: unknown,
  fallback: string,
  fallbackCode = 'internal_error',
  fallbackStatus = 500,
): DomainError {
  return error instanceof DomainError ? error : new DomainError(fallbackCode, fallbackStatus, fallback);
}
