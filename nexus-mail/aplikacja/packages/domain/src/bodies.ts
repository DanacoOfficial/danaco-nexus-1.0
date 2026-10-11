import type { Email } from '@nexus-mail/jmap-client';

type BodyFields = Pick<Email, 'textBody' | 'htmlBody' | 'bodyValues' | 'preview'>;

function joined(parts: Email['textBody'], values: Email['bodyValues']): string {
  return parts
    .map((part) => (part.partId ? values[part.partId]?.value : undefined))
    .filter((value): value is string => value !== undefined)
    .join('\n');
}

/** Plain text of a message: its text parts joined, as fetched with `fetchTextBodyValues`. */
export function messageText(email: Pick<BodyFields, 'textBody' | 'bodyValues' | 'preview'>): string {
  return joined(email.textBody, email.bodyValues) || email.preview;
}

/** HTML of a message when it has an HTML part (fetched with `fetchHTMLBodyValues`), else null. */
export function messageHtml(email: Pick<BodyFields, 'htmlBody' | 'bodyValues'>): string | null {
  const html = email.htmlBody.filter((part) => part.type === 'text/html');
  const text = joined(html, email.bodyValues);
  return text === '' ? null : text;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${String(character.charCodeAt(0))};`);
}

/** Plain text as HTML paragraphs: blank lines separate paragraphs, single line breaks stay. */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
