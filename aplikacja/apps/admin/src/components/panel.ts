import type { AdminApi } from '../client/admin-client';
import type { MessageKey } from '../i18n/messages';

export type Texts = Record<MessageKey, string>;

/** What every section of the portal receives: the API, the chosen organization and the way to report errors. */
export interface PanelProps {
  client: AdminApi;
  organization: string;
  t: Texts;
  onError: (error: unknown) => void;
}

/** A section that changes data tells the shell to show the "saved" notice. */
export interface SavingPanelProps extends PanelProps {
  onSaved: () => void;
}

export const inputClass = 'rounded-lg border border-line bg-canvas px-3 py-2';
export const buttonClass = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover disabled:opacity-50';
export const primaryButtonClass =
  'rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50';
export const dangerButtonClass = 'rounded-lg border border-line px-3 py-1.5 text-danger hover:bg-hover';
export const cardClass = 'flex flex-col gap-3 rounded-xl border border-line bg-surface p-4';
