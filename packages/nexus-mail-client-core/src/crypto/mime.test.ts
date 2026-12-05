// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/mime.test.ts
// Responsibility:   Implements mime.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  base64Lines,
  bytesOf,
  concat,
  contentEntity,
  crlf,
  decodedBody,
  encodeWords,
  entityBytes,
  fileEntity,
  fromBase64,
  headerLine,
  headerParameter,
  mediaType,
  messageBytes,
  multipartEntity,
  newBoundary,
  parseEntity,
  quotedPrintable,
  splitMultipart,
  textEntity,
  textOf,
} from './mime.js';

describe('byte helpers', () => {
  it('joins byte arrays and normalises line breaks to CRLF', () => {
    expect(concat(new Uint8Array([1]), new Uint8Array(), new Uint8Array([2, 3]))).toEqual(new Uint8Array([1, 2, 3]));
    expect(crlf('a\nb\r\nc\rd')).toBe('a\r\nb\r\nc\r\nd');
  });

  it('writes base64 in lines of 76 characters and reads it back ignoring everything else', () => {
    const bytes = Uint8Array.from({ length: 200 }, (_, index) => index);
    const lines = base64Lines(bytes).split('\r\n');
    expect(lines.slice(0, -1).every((line) => line.length === 76)).toBe(true);
    expect(fromBase64(lines.join('\r\n') + '\r\n ** \t')).toEqual(bytes);
    expect(base64Lines(new Uint8Array())).toBe('');
  });

  it('encodes large inputs without overflowing the stack', () => {
    const big = new Uint8Array(100_000).fill(65);
    expect(fromBase64(base64Lines(big))).toEqual(big);
  });
});

describe('quoted-printable', () => {
  it('escapes the equals sign, non-ASCII bytes and a space or tab at the end of a line', () => {
    expect(quotedPrintable('a=b')).toBe('a=3Db');
    expect(quotedPrintable('ą')).toBe('=C4=85');
    expect(quotedPrintable('end \nnext\t')).toBe('end=20\r\nnext=09');
    expect(quotedPrintable('mid dle\ttab')).toBe('mid dle\ttab');
  });

  it('breaks long lines with soft breaks that decode back to the same text', () => {
    const text = `${'ąę '.repeat(60)}koniec\nsecond line`;
    const encoded = quotedPrintable(text);
    expect(encoded.split('\r\n').every((line) => line.length <= 76)).toBe(true);
    expect(encoded).toContain('=\r\n');
    const decoded = textOf(decodedBody({ headers: new Map([['content-transfer-encoding', 'quoted-printable']]), body: bytesOf(encoded) }));
    expect(decoded).toBe(text.replace(/\n/g, '\r\n'));
  });
});

describe('headers', () => {
  it('leaves ASCII as it is and encodes the rest as words of UTF-8 that fit a line', () => {
    expect(encodeWords('Temat')).toBe('Temat');
    const encoded = encodeWords('Zażółć gęślą jaźń — bardzo długi temat wiadomości');
    const words = encoded.split('\r\n ');
    expect(words.length).toBeGreaterThan(1);
    expect(words.every((word) => /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/.test(word))).toBe(true);
    const decoded = words.map((word) => atob(word.slice(10, -2))).join('');
    expect(textOf(Uint8Array.from(decoded, (char) => char.charCodeAt(0)))).toBe('Zażółć gęślą jaźń — bardzo długi temat wiadomości');
  });

  it('folds a long header on spaces and keeps a short or already folded one', () => {
    expect(headerLine('Subject', 'short')).toBe('Subject: short');
    const long = headerLine('References', Array.from({ length: 10 }, (_, index) => `<message-${String(index)}@example.pl>`).join(' '));
    const lines = long.split('\r\n');
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(1).every((line) => line.startsWith(' '))).toBe(true);
    expect(lines.every((line) => line.length <= 76)).toBe(true);
    expect(headerLine('Subject', 'a\r\n b')).toBe('Subject: a\r\n b');
    const word = 'oneverylongwordwithoutanyspacethatcannotbefolded'.repeat(3);
    expect(headerLine('X', word)).toBe(`X:\r\n ${word}`);
  });

  it('reads parameters quoted or not, and the media type with a default', () => {
    expect(headerParameter('multipart/signed; protocol="application/pgp-signature"; boundary=abc', 'boundary')).toBe('abc');
    expect(headerParameter('multipart/signed; protocol="application/pgp-signature"', 'protocol')).toBe('application/pgp-signature');
    expect(headerParameter('text/plain', 'charset')).toBeNull();
    expect(headerParameter(undefined, 'charset')).toBeNull();
    expect(headerParameter('a; BOUNDARY = "x y"', 'boundary')).toBe('x y');
    expect(mediaType('Text/HTML; charset=utf-8')).toBe('text/html');
    expect(mediaType(undefined)).toBe('text/plain');
    expect(mediaType('')).toBe('');
  });
});

describe('entities', () => {
  it('makes a text entity in quoted-printable and a file entity in base64', () => {
    const text = textOf(entityBytes(textEntity('<b>x</b>', 'html')));
    expect(text).toContain('Content-Type: text/html; charset=utf-8');
    expect(text).toContain('Content-Transfer-Encoding: quoted-printable');
    const file = textOf(entityBytes(fileEntity({ name: 'raport "Q1".pdf', type: 'application/pdf', bytes: new Uint8Array([1, 2]) })));
    expect(file).toContain('name="raport \\"Q1\\".pdf"');
    expect(file).toContain('Content-Disposition: attachment; filename="raport \\"Q1\\".pdf"');
    expect(file).not.toContain('Content-ID');
  });

  it('writes a name with letters beyond ASCII as an RFC 2231 parameter and a picture as inline with a content ID', () => {
    const file = textOf(entityBytes(fileEntity({ name: "zażółć (1)'*.png", type: 'image/png', bytes: new Uint8Array([1]), cid: 'logo@x' })));
    expect(file).toContain("filename*=UTF-8''za%C5%BC%C3%B3%C5%82%C4%87%20%281%29%27%2A.png");
    expect(file).toContain('Content-Disposition: inline;');
    expect(file).toContain('Content-ID: <logo@x>');
    expect(file).toContain('name="za____');
  });

  it('draws a boundary from the random source it is given', () => {
    expect(newBoundary(() => new Uint8Array([0, 15, 255]))).toBe('nexus-000fff');
    expect(newBoundary()).toMatch(/^nexus-[0-9a-f]{24}$/);
  });

  it('builds multipart entities with parameters and a closing boundary', () => {
    const entity = multipartEntity('encrypted', [textEntity('a'), textEntity('b')], { protocol: 'application/x' }, 'BND');
    expect(entity.headers[0]).toEqual(['Content-Type', 'multipart/encrypted; boundary="BND"; protocol="application/x"']);
    const body = textOf(entity.body);
    expect(body.match(/--BND\r\n/g)).toHaveLength(2);
    expect(body.endsWith('--BND--\r\n')).toBe(true);
  });

  it('shapes the content as text, alternative, related and mixed', () => {
    const type = (entity: ReturnType<typeof contentEntity>) => mediaType(entity.headers[0]?.[1]);
    const file = { name: 'a.txt', type: 'text/plain', bytes: bytesOf('a') };
    const picture = { name: 'p.png', type: 'image/png', bytes: bytesOf('p'), cid: 'p@x' };
    expect(type(contentEntity({ text: 't', files: [] }))).toBe('text/plain');
    expect(type(contentEntity({ text: 't', html: null, files: [] }))).toBe('text/plain');
    expect(type(contentEntity({ text: 't', html: '<p>t</p>', files: [] }))).toBe('multipart/alternative');
    expect(type(contentEntity({ text: 't', html: '<p>t</p>', files: [file] }))).toBe('multipart/mixed');
    const related = textOf(contentEntity({ text: 't', html: '<img src="cid:p@x">', files: [picture] }).body);
    expect(related).toContain('multipart/related');
    expect(related).toContain('Content-ID: <p@x>');
  });
});

describe('whole messages', () => {
  it('writes the envelope headers, the optional ones and the entity headers', () => {
    const text = textOf(
      messageBytes(
        {
          from: 'a@x.pl',
          to: ['b@x.pl', 'c@x.pl'],
          cc: ['d@x.pl'],
          subject: 'Zażółć',
          date: new Date('2026-11-06T10:00:00Z'),
          messageId: '<id@x.pl>',
          inReplyTo: ['<a@x>'],
          references: ['<a@x>', '<b@x>'],
          extra: [['X-Extra', '1']],
        },
        textEntity('hi'),
      ),
    );
    expect(text).toContain('To: b@x.pl, c@x.pl\r\n');
    expect(text).toContain('Cc: d@x.pl\r\n');
    expect(text).toContain('Subject: =?UTF-8?B?');
    expect(text).toContain('Date: Fri, 06 Nov 2026 10:00:00 +0000\r\n');
    expect(text).toContain('Message-ID: <id@x.pl>\r\n');
    expect(text).toContain('In-Reply-To: <a@x>\r\n');
    expect(text).toContain('References: <a@x> <b@x>\r\n');
    expect(text).toContain('X-Extra: 1\r\nMIME-Version: 1.0\r\nContent-Type: text/plain');
  });

  it('leaves the optional headers out and names undisclosed recipients when there are none', () => {
    const text = textOf(messageBytes({ from: 'a@x.pl', to: [], cc: [], subject: 'S', inReplyTo: [], references: [] }, textEntity('hi')));
    expect(text).toContain('To: undisclosed-recipients:;');
    for (const name of ['Cc:', 'Message-ID:', 'In-Reply-To:', 'References:']) expect(text).not.toContain(name);
    expect(text).toMatch(/Date: \w{3}, \d{2} \w{3} \d{4}/);
  });
});

describe('splitting', () => {
  it('reads headers with LF only line breaks, folded values and the first of repeated headers', () => {
    const parsed = parseEntity(bytesOf('Content-Type: text/plain;\n charset=utf-8\nX: 1\nX: 2\nnocolon\n\nbody'));
    expect(parsed.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(parsed.headers.get('x')).toBe('1');
    expect(textOf(parsed.body)).toBe('body');
  });

  it('takes the whole input for headers when there is no blank line', () => {
    const parsed = parseEntity(bytesOf('Subject: only headers'));
    expect(parsed.headers.get('subject')).toBe('only headers');
    expect(parsed.body).toHaveLength(0);
  });

  it('cuts the parts out of a multipart body byte for byte', () => {
    const body = bytesOf('preamble\r\n--B\r\nContent-Type: a\r\n\r\none\r\n--B\r\ntwo\n--B--\r\nepilogue');
    expect(splitMultipart(body, 'B').map(textOf)).toEqual(['Content-Type: a\r\n\r\none', 'two']);
    expect(splitMultipart(bytesOf('--B--\r\n'), 'B')).toEqual([]);
    expect(splitMultipart(bytesOf('no markers'), 'B')).toEqual([]);
    expect(splitMultipart(bytesOf('--B\r\nunfinished'), 'B')).toEqual([]);
  });

  it('decodes base64, quoted-printable (with soft breaks and stray equals signs) and leaves 7bit alone', () => {
    const entity = (encoding: string | null, body: string) => ({
      headers: new Map(encoding ? [['content-transfer-encoding', encoding]] : []),
      body: bytesOf(body),
    });
    expect(textOf(decodedBody(entity('Base64', 'aGVs\r\nbG8=')))).toBe('hello');
    expect(textOf(decodedBody(entity('quoted-printable', 'a=C4=85=\r\nb =ZZ c=\n')))).toBe('aąb =ZZ c');
    expect(textOf(decodedBody(entity('7bit', 'ąb')))).toBe('ąb');
    expect(textOf(decodedBody(entity(null, 'plain')))).toBe('plain');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
