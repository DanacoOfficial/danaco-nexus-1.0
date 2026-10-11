import { type ComposeFields, mailtoFields, newFields } from '@nexus-mail/client-core';
import type { Identity } from '@nexus-mail/jmap-client';

/** What another app handed over through the share sheet (`expo-share-intent`). */
export interface SharedContent {
  text?: string | null;
  webUrl?: string | null;
  title?: string | null;
  files?: { path: string; fileName: string; mimeType: string; size: number | null }[] | null;
}

export interface SharedFile {
  path: string;
  name: string;
  type: string;
}

/** A new message holding the shared text and link; shared files are listed apart, to be uploaded as attachments. */
export function composeFromShare(
  content: SharedContent,
  identity: Identity,
): { fields: ComposeFields; files: SharedFile[] } {
  const base = newFields(identity);
  const body = [content.text, content.webUrl]
    .map((part) => part?.trim() ?? '')
    .filter((part, index, all) => part !== '' && all.indexOf(part) === index)
    .join('\n\n');
  return {
    fields: { ...base, subject: content.title?.trim() ?? '', text: body ? `${body}${base.text}` : base.text },
    files: (content.files ?? []).map((file) => ({
      path: file.path,
      name: file.fileName,
      type: file.mimeType,
    })),
  };
}

/** `mailto:` and `pl.danaco-core.nexus-mail://compose` links opened from another app or the widget. */
export function composeFromLink(url: string, identity: Identity): ComposeFields | null {
  if (url.startsWith('mailto:')) return mailtoFields(url, identity);
  if (url.startsWith('pl.danaco-core.nexus-mail://compose')) return newFields(identity);
  return null;
}
