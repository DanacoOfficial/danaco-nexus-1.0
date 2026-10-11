import type { ComposeFields } from '@nexus-mail/client-core';
import type { SharedFile } from './share-intake';

/** Fields and files waiting for the compose screen to take them (what another app shared, or the assistant proposed). */
let pending: { fields: Partial<ComposeFields>; files: SharedFile[] } | null = null;

export function hand(fields: Partial<ComposeFields>, files: SharedFile[] = []): void {
  pending = { fields, files };
}

export function take(): { fields: Partial<ComposeFields>; files: SharedFile[] } | null {
  const value = pending;
  pending = null;
  return value;
}
