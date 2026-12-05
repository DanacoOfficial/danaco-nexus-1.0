// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/mime.ts
// Responsibility:   Implements mime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * The little MIME this module needs (RFC 2045, 2046, 2047, 5322): building the entity that is signed or encrypted and
 * the message around it, and splitting a received message so that the exact bytes a signature covers are at hand.
 * Everything is bytes; text is UTF-8.
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

export const bytesOf = (text: string): Uint8Array => encoder.encode(text);
export const textOf = (bytes: Uint8Array): string => decoder.decode(bytes);

export function concat(...parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const joined = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  return joined;
}

/** Line breaks as CRLF, which is what a signature over a text part is computed over. */
export const crlf = (text: string): string => text.replace(/\r\n|\r|\n/g, '\r\n');

function base64Of(bytes: Uint8Array): string {
  let text = '';
  // Small slices: a call with tens of thousands of arguments overflows the stack of Hermes on the phone.
  for (let at = 0; at < bytes.length; at += 0x1000) {
    text += String.fromCharCode(...bytes.subarray(at, at + 0x1000));
  }
  return btoa(text);
}

export function fromBase64(text: string): Uint8Array {
  const binary = atob(text.replace(/[^A-Za-z0-9+/=]/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Base64 in lines of 76 characters (RFC 2045). */
export function base64Lines(bytes: Uint8Array): string {
  return (base64Of(bytes).match(/.{1,76}/g) ?? []).join('\r\n');
}

/** Quoted-printable (RFC 2045 §6.7) of UTF-8 text, soft line breaks at 76 characters. */
export function quotedPrintable(text: string): string {
  const out: string[] = [];
  for (const rawLine of crlf(text).split('\r\n')) {
    let line = '';
    const bytes = bytesOf(rawLine);
    for (let index = 0; index < bytes.length; index += 1) {
      const byte = bytes[index] ?? 0;
      const last = index === bytes.length - 1;
      const safe = (byte >= 33 && byte <= 126 && byte !== 61) || ((byte === 32 || byte === 9) && !last);
      const piece = safe ? String.fromCharCode(byte) : `=${byte.toString(16).toUpperCase().padStart(2, '0')}`;
      if (line.length + piece.length > 75) {
        out.push(`${line}=`);
        line = '';
      }
      line += piece;
    }
    out.push(line);
  }
  return out.join('\r\n');
}

/** A header value with non-ASCII text as encoded words (RFC 2047). */
export function encodeWords(value: string): string {
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  const words: string[] = [];
  let current = '';
  for (const character of value) {
    if (bytesOf(current + character).length > 36) {
      words.push(current);
      current = '';
    }
    current += character;
  }
  if (current) words.push(current);
  return words.map((word) => `=?UTF-8?B?${base64Of(bytesOf(word))}?=`).join('\r\n ');
}

/** `name: value` folded at 76 characters on spaces. */
export function headerLine(name: string, value: string): string {
  const line = `${name}: ${value}`;
  if (line.length <= 76 || value.includes('\r\n')) return line;
  const words = line.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (current && (current + ' ' + word).length > 76) {
      lines.push(current);
      current = ` ${word}`;
    } else current = current ? `${current} ${word}` : word;
  }
  lines.push(current);
  return lines.join('\r\n');
}

export type Header = readonly [string, string];

export interface MimeEntity {
  headers: Header[];
  body: Uint8Array;
}

/** The bytes of an entity: its headers, an empty line, the body. */
export function entityBytes(entity: MimeEntity): Uint8Array {
  const head = entity.headers.map(([name, value]) => headerLine(name, value)).join('\r\n');
  return concat(bytesOf(`${head}\r\n\r\n`), entity.body);
}

export function textEntity(text: string, subtype: 'plain' | 'html' = 'plain'): MimeEntity {
  return {
    headers: [
      ['Content-Type', `text/${subtype}; charset=utf-8`],
      ['Content-Transfer-Encoding', 'quoted-printable'],
    ],
    body: bytesOf(quotedPrintable(text)),
  };
}

const quote = (value: string): string => `"${value.replace(/["\\]/g, '\\$&')}"`;

/** Content-Disposition and Content-Type parameters for a file name (RFC 2231 for non-ASCII). */
function fileParameter(name: string): string {
  if (/^[\x20-\x7e]*$/.test(name)) return `filename=${quote(name)}`;
  // `encodeURIComponent` leaves ' ( ) * alone, which RFC 2231 does not allow in the value.
  const value = encodeURIComponent(name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  return `filename*=UTF-8''${value}`;
}

export function fileEntity(file: {
  name: string;
  type: string;
  bytes: Uint8Array;
  cid?: string | null | undefined;
}): MimeEntity {
  const inline = Boolean(file.cid);
  return {
    headers: [
      ['Content-Type', `${file.type}; name=${quote(file.name.replace(/[^\x20-\x7e]/g, '_'))}`],
      ['Content-Transfer-Encoding', 'base64'],
      ['Content-Disposition', `${inline ? 'inline' : 'attachment'}; ${fileParameter(file.name)}`],
      ...(file.cid ? ([['Content-ID', `<${file.cid}>`]] as Header[]) : []),
    ],
    body: bytesOf(base64Lines(file.bytes)),
  };
}

export function newBoundary(random: () => Uint8Array = () => crypto.getRandomValues(new Uint8Array(12))): string {
  return `nexus-${Array.from(random(), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function multipartEntity(
  subtype: string,
  parts: readonly MimeEntity[],
  parameters: Record<string, string> = {},
  boundary = newBoundary(),
): MimeEntity {
  const extra = Object.entries(parameters)
    .map(([name, value]) => `; ${name}=${quote(value)}`)
    .join('');
  const chunks: Uint8Array[] = [];
  for (const part of parts) chunks.push(bytesOf(`--${boundary}\r\n`), entityBytes(part), bytesOf('\r\n'));
  chunks.push(bytesOf(`--${boundary}--\r\n`));
  return {
    headers: [['Content-Type', `multipart/${subtype}; boundary="${boundary}"${extra}`]],
    body: concat(...chunks),
  };
}

export interface ContentFile {
  name: string;
  type: string;
  bytes: Uint8Array;
  cid?: string | null;
}

/** The entity of a message body as the composer shapes it: text, HTML with its pictures, attachments. */
export function contentEntity(content: { text: string; html?: string | null; files: readonly ContentFile[] }): MimeEntity {
  const inline = content.files.filter((file) => file.cid);
  const attached = content.files.filter((file) => !file.cid);
  const body: MimeEntity = (() => {
    if (content.html === null || content.html === undefined) return textEntity(content.text);
    const html =
      inline.length > 0
        ? multipartEntity('related', [textEntity(content.html, 'html'), ...inline.map(fileEntity)])
        : textEntity(content.html, 'html');
    return multipartEntity('alternative', [textEntity(content.text), html]);
  })();
  return attached.length > 0 ? multipartEntity('mixed', [body, ...attached.map(fileEntity)]) : body;
}

export interface MessageHeaders {
  from: string;
  to: readonly string[];
  cc?: readonly string[];
  subject: string;
  date?: Date;
  messageId?: string;
  inReplyTo?: readonly string[];
  references?: readonly string[];
  /** Further headers, for example `Autocrypt` or `Importance`. */
  extra?: readonly Header[];
}

/** A whole message: the headers of the envelope, `MIME-Version`, and the entity. */
export function messageBytes(headers: MessageHeaders, entity: MimeEntity): Uint8Array {
  const own: Header[] = [
    ['From', headers.from],
    // Only Bcc recipients: the header may not be empty (RFC 5322), and the envelope names the real ones.
    ['To', headers.to.length > 0 ? headers.to.join(', ') : 'undisclosed-recipients:;'],
    ...(headers.cc?.length ? ([['Cc', headers.cc.join(', ')]] as Header[]) : []),
    ['Subject', encodeWords(headers.subject)],
    ['Date', (headers.date ?? new Date()).toUTCString().replace('GMT', '+0000')],
    ...(headers.messageId ? ([['Message-ID', headers.messageId]] as Header[]) : []),
    ...(headers.inReplyTo?.length ? ([['In-Reply-To', headers.inReplyTo.join(' ')]] as Header[]) : []),
    ...(headers.references?.length ? ([['References', headers.references.join(' ')]] as Header[]) : []),
    ...(headers.extra ?? []),
    ['MIME-Version', '1.0'],
  ];
  return entityBytes({ headers: [...own, ...entity.headers], body: entity.body });
}

// --- splitting --------------------------------------------------------------------------------------

export interface ParsedEntity {
  /** Header names in lower case; folded values joined. */
  headers: Map<string, string>;
  body: Uint8Array;
}

function indexOfSequence(bytes: Uint8Array, pattern: Uint8Array, from = 0): number {
  outer: for (let at = from; at <= bytes.length - pattern.length; at += 1) {
    for (let offset = 0; offset < pattern.length; offset += 1) {
      if (bytes[at + offset] !== pattern[offset]) continue outer;
    }
    return at;
  }
  return -1;
}

const BLANK = bytesOf('\r\n\r\n');
const BLANK_LF = bytesOf('\n\n');

export function parseEntity(bytes: Uint8Array): ParsedEntity {
  let end = indexOfSequence(bytes, BLANK);
  let gap = 4;
  if (end < 0) {
    end = indexOfSequence(bytes, BLANK_LF);
    gap = 2;
  }
  const head = end < 0 ? textOf(bytes) : textOf(bytes.subarray(0, end));
  const body = end < 0 ? new Uint8Array(0) : bytes.subarray(end + gap);
  const headers = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    if (!headers.has(name)) headers.set(name, line.slice(colon + 1).trim());
  }
  return { headers, body };
}

/** One parameter of a header value (`boundary`, `protocol`, `smime-type`), unquoted; null when absent. */
export function headerParameter(value: string | undefined, name: string): string | null {
  if (!value) return null;
  const match = new RegExp(`(?:^|;)\\s*${name}\\s*=\\s*(?:"([^"]*)"|([^;\\s]*))`, 'i').exec(value);
  return match?.[1] ?? match?.[2] ?? null;
}

/** `type/subtype` of a Content-Type value, lower case. */
export const mediaType = (value: string | undefined): string => (value ?? 'text/plain').split(';')[0]?.trim().toLowerCase() ?? '';

/**
 * The parts of a multipart body as the exact bytes between the boundary lines (without the line break that
 * belongs to the boundary): what `multipart/signed` signs.
 */
export function splitMultipart(body: Uint8Array, boundary: string): Uint8Array[] {
  const marker = bytesOf(`--${boundary}`);
  const parts: Uint8Array[] = [];
  let at = indexOfSequence(body, marker);
  while (at >= 0) {
    let start = at + marker.length;
    if (body[start] === 0x2d && body[start + 1] === 0x2d) break;
    if (body[start] === 0x0d) start += 1;
    if (body[start] === 0x0a) start += 1;
    const next = indexOfSequence(body, marker, start);
    if (next < 0) break;
    let stop = next;
    if (body[stop - 1] === 0x0a) stop -= 1;
    if (body[stop - 1] === 0x0d) stop -= 1;
    parts.push(body.subarray(start, stop));
    at = next;
  }
  return parts;
}

/** The body of a leaf entity with its transfer encoding undone. */
export function decodedBody(entity: ParsedEntity): Uint8Array {
  const encoding = (entity.headers.get('content-transfer-encoding') ?? '7bit').toLowerCase();
  if (encoding === 'base64') return fromBase64(textOf(entity.body));
  if (encoding === 'quoted-printable') {
    const text = textOf(entity.body).replace(/=\r?\n/g, '');
    const out: number[] = [];
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index] ?? '';
      if (character === '=' && /^[0-9A-Fa-f]{2}$/.test(text.slice(index + 1, index + 3))) {
        out.push(Number.parseInt(text.slice(index + 1, index + 3), 16));
        index += 2;
      } else out.push(...bytesOf(character));
    }
    return Uint8Array.from(out);
  }
  return entity.body;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
