import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the webmail BFF (ADR-0021), validated once per process. */
export const WebConfigSchema = z.object({
  /** Public origin of the webmail, for example `https://poczta.danaco-nexus.pl`. */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Home (accounts), for example `https://danaco-nexus.pl`. */
  HOME_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-mail-web'),
  /** Control plane exchanging the Home token for a token of the mail server (ADR-0031). */
  CONTROL_PLANE_URL: z.url(),
  /** Account Center: the settings of the mailbox (addresses, aliases, groups). It no longer creates mailboxes (decision of 12.10.2026 on the account starting at Nexus Home). */
  ACCOUNT_CENTER_URL: z.url(),
  /** Base URL of Stalwart's HTTP listener reachable from the server (JMAP). */
  JMAP_URL: z.url(),
  VALKEY_URL: z.url(),
  /** 32-byte key (base64) encrypting sessions at rest in Valkey. */
  SESSION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  /** Base URL of the assistant service (ADR-0024); without it the webmail offers no assistant. */
  ASSISTANT_URL: z.url().optional(),
  /** Public host of the mail server for programs outside Nexus (IMAP, SMTP, CalDAV, CardDAV); default `mail.` plus the mailbox domain. */
  MAIL_PUBLIC_HOST: z.string().min(3).optional(),
  /**
   * Service token of the webmail for the booking routes of the control plane (`BOOKING_SERVICE_TOKEN` or
   * `BOOKING_SERVICE_TOKEN_FILE`, ADR-0076); without it booking pages are not offered.
   */
  BOOKING_SERVICE_TOKEN: z.string().min(16).optional(),
});

export type WebConfig = z.output<typeof WebConfigSchema>;

let cached: WebConfig | null = null;

export function webConfig(environment: NodeJS.ProcessEnv = process.env): WebConfig {
  cached ??= WebConfigSchema.parse(withFileSecrets(environment));
  return cached;
}
