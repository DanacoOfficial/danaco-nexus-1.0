import { SessionExpiredError } from '@nexus-mail/bff';
import { CenterError, type MailboxContext } from './mailboxes';

export interface MfaState {
  totp: boolean;
  passkeys: number;
  backupCodesRemaining: number;
  required: boolean;
}

export interface TotpEnrolment {
  secret: string;
  otpauthUri: string;
}

export interface DeviceView {
  id: string;
  userAgent: string;
  ipAddress: string;
  authenticationMethods: string[];
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

/**
 * Security settings of the signed-in person (second factor and devices), from the account API of
 * Nexus Accounts with the person's own token for `urn:nexus:accounts` (scope `account`).
 */
export type SecurityAction =
  | { kind: 'state' }
  | { kind: 'begin-totp' }
  | { kind: 'confirm-totp'; code: string }
  | { kind: 'disable-totp'; code: string }
  | { kind: 'backup-codes' }
  | { kind: 'devices' }
  | { kind: 'revoke-device'; id: string };

async function accountToken(context: MailboxContext, sessionId: string | undefined): Promise<string> {
  if (!sessionId) throw new CenterError(401, 'sign-in-required', 'Sign-in required');
  try {
    return await context.sessions.accessToken(sessionId, 'urn:nexus:accounts', context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError)
      throw new CenterError(401, 'sign-in-required', 'Sign-in required');
    throw error;
  }
}

export async function security(
  context: MailboxContext,
  sessionId: string | undefined,
  action: SecurityAction,
): Promise<unknown> {
  const token = await accountToken(context, sessionId);
  const base = `${context.accountsUrl.replace(/\/+$/, '')}/v1/me`;
  const request = async (path: string, method = 'GET', body?: unknown): Promise<unknown> => {
    const response = await context.fetch(`${base}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.status === 204) return { ok: true };
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      // The problem type names the code (e.g. `…/invalid_second_factor`); only it and the title are passed on.
      const type = payload['type'];
      const code = typeof type === 'string' ? type.slice(type.lastIndexOf('/') + 1) : 'error';
      const title = typeof payload['title'] === 'string' ? payload['title'] : 'Request failed';
      throw new CenterError(response.status, code, title);
    }
    return payload;
  };
  switch (action.kind) {
    case 'state':
      return request('/mfa');
    case 'begin-totp':
      return request('/mfa/totp', 'POST');
    case 'confirm-totp':
      return request('/mfa/totp/confirm', 'POST', { code: action.code });
    case 'disable-totp':
      return request('/mfa/totp/disable', 'POST', { code: action.code });
    case 'backup-codes':
      return request('/mfa/backup-codes', 'POST');
    case 'devices':
      return request('/devices');
    case 'revoke-device':
      return request(`/devices/${encodeURIComponent(action.id)}`, 'DELETE');
  }
}
