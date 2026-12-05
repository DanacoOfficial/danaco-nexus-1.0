// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/protection.test.ts
// Responsibility:   Implements protection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EmailBodyStructure } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { contentTypeParameter, isEncrypted, messageProtection } from './protection.js';

const part = (type: string, subParts?: EmailBodyStructure[]): EmailBodyStructure => ({
  partId: subParts ? null : '1',
  blobId: null,
  size: 10,
  name: null,
  type,
  charset: null,
  disposition: null,
  cid: null,
  ...(subParts ? { subParts } : {}),
});

function email(
  structure: EmailBodyStructure | null,
  extra: { text?: string; header?: string; preview?: string } = {},
) {
  return {
    textBody: [{ ...part('text/plain'), partId: 't' }],
    htmlBody: [],
    attachments: [],
    bodyValues: { t: { value: extra.text ?? 'Dzień dobry', isEncodingProblem: false, isTruncated: false } },
    preview: extra.preview ?? '',
    bodyStructure: structure,
    'header:Content-Type:asText': extra.header ?? null,
  };
}

describe('messageProtection', () => {
  it('judges a copy kept before the structure was fetched by the types of its parts', () => {
    const copy = (types: string[]) => ({
      ...email(null),
      attachments: types.map((type) => part(type)),
    });
    expect(messageProtection(copy(['application/pgp-encrypted', 'application/octet-stream']))).toEqual({
      encryption: 'pgp-mime',
      signature: null,
    });
    expect(messageProtection(copy(['application/pkcs7-mime'])).encryption).toBe('smime');
    expect(messageProtection(copy([])).encryption).toBe('none');
  });

  it('finds armor in the HTML of a message without a plain-text alternative', () => {
    const html = {
      ...email(null),
      textBody: [],
      htmlBody: [{ ...part('text/html'), partId: 'h' }],
      bodyValues: {
        h: {
          value: '<pre>-----BEGIN PGP MESSAGE-----\n\nhQEMA...\n-----END PGP MESSAGE-----</pre>',
          isEncodingProblem: false,
          isTruncated: false,
        },
      },
    };
    expect(messageProtection(html).encryption).toBe('pgp-inline');
  });

  it('leaves an ordinary message alone', () => {
    const plain = email(part('multipart/alternative', [part('text/plain'), part('text/html')]));
    expect(messageProtection(plain)).toEqual({ encryption: 'none', signature: null });
    expect(isEncrypted(plain)).toBe(false);
  });

  it('recognises PGP/MIME encryption (RFC 3156)', () => {
    const encrypted = email(
      part('multipart/encrypted', [part('application/pgp-encrypted'), part('application/octet-stream')]),
    );
    expect(messageProtection(encrypted).encryption).toBe('pgp-mime');
    expect(isEncrypted(encrypted)).toBe(true);
  });

  it('recognises armor inside the text, also in the preview', () => {
    const armored = email(part('text/plain'), { text: 'x\n-----BEGIN PGP MESSAGE-----\nabc' });
    expect(messageProtection(armored).encryption).toBe('pgp-inline');
    const preview = email(null, { text: '', preview: '-----BEGIN PGP MESSAGE-----' });
    expect(messageProtection(preview).encryption).toBe('pgp-inline');
  });

  it('tells enveloped S/MIME data from an opaque signature, and counts the unclear case as encrypted', () => {
    const enveloped = email(part('application/pkcs7-mime'), {
      header: 'application/pkcs7-mime; smime-type=enveloped-data; name=smime.p7m',
    });
    expect(messageProtection(enveloped)).toEqual({ encryption: 'smime', signature: null });
    const opaque = email(part('application/pkcs7-mime'), {
      header: 'application/pkcs7-mime; smime-type="signed-data"',
    });
    expect(messageProtection(opaque)).toEqual({ encryption: 'none', signature: 'smime' });
    expect(messageProtection(email(part('application/x-pkcs7-mime'))).encryption).toBe('smime');
  });

  it('recognises detached signatures of both kinds and cleartext PGP signatures', () => {
    const pgp = email(part('multipart/signed', [part('text/plain'), part('application/pgp-signature')]), {
      header: 'multipart/signed; protocol="application/pgp-signature"; micalg=pgp-sha256',
    });
    expect(messageProtection(pgp)).toEqual({ encryption: 'none', signature: 'pgp' });
    const smime = email(
      part('multipart/signed', [part('text/plain'), part('application/pkcs7-signature')]),
      { header: 'multipart/signed; protocol="application/pkcs7-signature"' },
    );
    expect(messageProtection(smime).signature).toBe('smime');
    const cleartext = email(part('text/plain'), { text: '-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256' });
    expect(messageProtection(cleartext).signature).toBe('pgp');
  });

  it('judges a copy without structure by its attachments', () => {
    const copy = email(null);
    copy.attachments = [{ ...part('application/pgp-encrypted'), partId: 'a' }] as never;
    expect(messageProtection(copy).encryption).toBe('pgp-mime');
  });
});

describe('contentTypeParameter', () => {
  it('reads quoted and bare values without regard to case', () => {
    expect(contentTypeParameter('a/b; Protocol="X/Y"; micalg=sha', 'protocol')).toBe('x/y');
    expect(contentTypeParameter('a/b; micalg=sha', 'micalg')).toBe('sha');
    expect(contentTypeParameter('a/b', 'protocol')).toBeNull();
    expect(contentTypeParameter(null, 'protocol')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
