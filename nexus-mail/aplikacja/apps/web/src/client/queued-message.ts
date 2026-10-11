import type { ComposeFields } from './composer';

/** A message written without a connection: what the outbox keeps until the server can take it. */
export interface QueuedMessage {
  kind: 'send' | 'draft';
  fields: ComposeFields;
  identityId: string;
  /** Moment to release a scheduled message (ISO 8601). */
  sendAt?: string;
}
