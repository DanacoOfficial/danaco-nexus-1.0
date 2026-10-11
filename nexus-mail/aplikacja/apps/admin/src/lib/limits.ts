import type { SendingLimits } from '../client/admin-client';

const MB = 1024 * 1024;

/** The limits as text fields: the message size in whole megabytes, an empty field for the default. */
export interface LimitFields {
  dailyRecipients: string;
  maxMessageMegabytes: string;
  maxRecipients: string;
}

export function toFields(limits: SendingLimits): LimitFields {
  return {
    dailyRecipients: limits.dailyRecipients === null ? '' : String(limits.dailyRecipients),
    maxMessageMegabytes:
      limits.maxMessageBytes === null ? '' : String(Math.round(limits.maxMessageBytes / MB)),
    maxRecipients: limits.maxRecipients === null ? '' : String(limits.maxRecipients),
  };
}

function whole(text: string, min: number, max: number): number | null | undefined {
  const value = text.trim();
  if (value === '') return null;
  if (!/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  return number >= min && number <= max ? number : undefined;
}

/** The limits to send, or `null` when a field holds something outside its range. */
export function fromFields(fields: LimitFields): SendingLimits | null {
  const dailyRecipients = whole(fields.dailyRecipients, 1, 1_000_000);
  const megabytes = whole(fields.maxMessageMegabytes, 1, 2047);
  const maxRecipients = whole(fields.maxRecipients, 1, 1000);
  if (dailyRecipients === undefined || megabytes === undefined || maxRecipients === undefined) return null;
  return {
    dailyRecipients,
    maxMessageBytes: megabytes === null ? null : megabytes * MB,
    maxRecipients,
  };
}
