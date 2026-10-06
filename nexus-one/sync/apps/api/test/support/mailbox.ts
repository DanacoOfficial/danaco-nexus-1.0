import type { AddressInfo } from 'node:net';
import { SMTPServer } from 'smtp-server';

/** RFC 2047 encoded-words (=?UTF-8?Q?...?= / =?UTF-8?B?...?=). */
function decodeWords(value: string): string {
  return value.replace(
    /\s*=\?utf-8\?([qb])\?([^?]*)\?=\s*/gi,
    (_, encoding: string, text: string) =>
      encoding.toLowerCase() === 'b'
        ? Buffer.from(text, 'base64').toString('utf8')
        : Buffer.from(
            text
              .replace(/_/g, ' ')
              .replace(/=([0-9A-F]{2})/gi, (_m, hex: string) =>
                String.fromCharCode(Number.parseInt(hex, 16)),
              ),
            'latin1',
          ).toString('utf8'),
  );
}

function decodeQuotedPrintable(body: string): string {
  const bytes = body
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/gi, (_m, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
  return Buffer.from(bytes, 'latin1').toString('utf8');
}

/** Parses the single-part text/plain messages the service sends. */
export function parseMessage(raw: string): { to: string; subject: string; text: string } {
  const [head, ...rest] = raw.split(/\r?\n\r?\n/);
  const headers = new Map<string, string>();
  for (const line of head!.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const index = line.indexOf(':');
    if (index > 0) headers.set(line.slice(0, index).toLowerCase(), line.slice(index + 1).trim());
  }
  const body = rest.join('\n\n');
  const encoding = headers.get('content-transfer-encoding')?.toLowerCase();
  const text =
    encoding === 'quoted-printable'
      ? decodeQuotedPrintable(body)
      : encoding === 'base64'
        ? Buffer.from(body, 'base64').toString('utf8')
        : body;
  const to = (headers.get('to') ?? '').replace(/^.*<([^>]+)>.*$/, '$1');
  return {
    to,
    subject: decodeWords(headers.get('subject') ?? ''),
    text: text.replace(/\r\n/g, '\n').trim(),
  };
}

export interface CapturedMail {
  to: string;
  subject: string;
  text: string;
}

/** Local SMTP server capturing messages the service sends (real SMTP conversation). */
export class Mailbox {
  readonly messages: CapturedMail[] = [];
  private server!: SMTPServer;
  port = 0;

  async start(): Promise<void> {
    this.server = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS'],
      onData: (stream, _session, callback) => {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('end', () => {
          this.messages.push(parseMessage(Buffer.concat(chunks).toString('latin1')));
          callback();
        });
      },
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.port = (this.server.server.address() as AddressInfo).port;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  last(to: string): CapturedMail {
    const mail = [...this.messages].reverse().find((m) => m.to === to);
    if (!mail) throw new Error(`No mail to ${to}`);
    return mail;
  }

  /** Extracts the token query parameter from the last link sent to `to`. */
  token(to: string): string {
    const match = /token=([A-Za-z0-9_-]+)/.exec(this.last(to).text);
    if (!match) throw new Error('No token link in mail');
    return match[1]!;
  }
}
