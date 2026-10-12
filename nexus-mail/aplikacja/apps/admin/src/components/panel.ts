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
