import type { MessageSelectionLabels } from '@nexus-mail/design-system/native-ui';
import type { ClientTranslator } from '@nexus-mail/client-core';

/** The texts of the multiple selection in a message list, in the language of the app. */
export function selectionLabels(translator: ClientTranslator): MessageSelectionLabels {
  const t = translator.t;
  return {
    count: (count) => t('mail.selectedCount', { count }),
    clear: t('mail.clearSelection'),
    select: t('mail.select'),
    deselect: t('mail.deselect'),
  };
}
