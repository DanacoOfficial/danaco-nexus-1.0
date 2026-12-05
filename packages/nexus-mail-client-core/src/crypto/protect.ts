// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/protect.ts
// Responsibility:   Implements protect.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  bytesOf,
  base64Lines,
  type ContentFile,
  contentEntity,
  entityBytes,
  messageBytes,
  type MessageHeaders,
  type MimeEntity,
  multipartEntity,
} from './mime.js';
import { pgpEncrypt, pgpMicalg, pgpSignDetached, type SecretKeyInput } from './pgp.js';
import { smimeEncrypt, smimeSignDetached } from './smime.js';
import { CryptoError, type Protection } from './types.js';

/**
 * Builds the protected form of an outgoing message (RFC 3156 for OpenPGP, RFC 8551 for S/MIME). The headers that name
 * the people and the subject stay readable, as the servers need them; the content (text, HTML, pictures, attachments)
 * is what the signature covers and the encryption hides.
 */

export interface OutgoingMessage {
  headers: MessageHeaders;
  content: { text: string; html?: string | null; files: readonly ContentFile[] };
}

export interface PgpMaterial {
  /** Public keys of everyone who may read the message, the sender included (so that the Sent copy opens). */
  recipients: readonly string[];
  /** The secret key that signs, with its passphrase; absent when the message is not signed. */
  signer?: SecretKeyInput;
}

export interface SmimeMaterial {
  /** Certificates of everyone who may read the message, the sender included. */
  recipients: readonly string[];
  /** The identity that signs; absent when the message is not signed. */
  signer?: { certificates: string; privateKey: string };
}

function pgpEncryptedEntity(armored: string): MimeEntity {
  return multipartEntity(
    'encrypted',
    [
      {
        headers: [
          ['Content-Type', 'application/pgp-encrypted'],
          ['Content-Description', 'PGP/MIME version identification'],
        ],
        body: bytesOf('Version: 1\r\n'),
      },
      {
        headers: [
          ['Content-Type', 'application/octet-stream; name="encrypted.asc"'],
          ['Content-Description', 'OpenPGP encrypted message'],
          ['Content-Disposition', 'inline; filename="encrypted.asc"'],
        ],
        body: bytesOf(armored.replace(/\r?\n/g, '\r\n')),
      },
    ],
    { protocol: 'application/pgp-encrypted' },
  );
}

function signedEntity(signed: Uint8Array, signature: MimeEntity, protocol: string, micalg: string): MimeEntity {
  const boundary = `nexus-sig-${crypto.randomUUID().replace(/-/g, '')}`;
  const closing = bytesOf(`\r\n--${boundary}\r\n`);
  const head = bytesOf(`--${boundary}\r\n`);
  const tail = bytesOf(`\r\n--${boundary}--\r\n`);
  const sig = entityBytes(signature);
  const body = new Uint8Array(head.length + signed.length + closing.length + sig.length + tail.length);
  let at = 0;
  for (const piece of [head, signed, closing, sig, tail]) {
    body.set(piece, at);
    at += piece.length;
  }
  return {
    headers: [['Content-Type', `multipart/signed; protocol="${protocol}"; micalg=${micalg}; boundary="${boundary}"`]],
    body,
  };
}

/** The message as OpenPGP protects it: encrypted (and signed inside), or only signed with a detached signature. */
export async function protectWithPgp(
  message: OutgoingMessage,
  how: Pick<Protection, 'encrypt' | 'sign'>,
  material: PgpMaterial,
): Promise<Uint8Array> {
  const inner = entityBytes(contentEntity(message.content));
  if (how.encrypt) {
    if (how.sign && !material.signer) throw new CryptoError('no-key');
    const armored = await pgpEncrypt({
      data: inner,
      recipients: material.recipients,
      ...(how.sign && material.signer ? { sign: material.signer } : {}),
    });
    return messageBytes(message.headers, pgpEncryptedEntity(armored));
  }
  if (!material.signer) throw new CryptoError('no-key');
  const signature = await pgpSignDetached(inner, material.signer);
  const part: MimeEntity = {
    headers: [
      ['Content-Type', 'application/pgp-signature; name="signature.asc"'],
      ['Content-Description', 'OpenPGP digital signature'],
    ],
    body: bytesOf(signature.replace(/\r?\n/g, '\r\n')),
  };
  return messageBytes(
    message.headers,
    signedEntity(inner, part, 'application/pgp-signature', await pgpMicalg(signature)),
  );
}

function pkcs7Part(data: Uint8Array, type: 'signed-data' | 'enveloped-data'): MimeEntity {
  const name = type === 'signed-data' ? 'smime.p7s' : 'smime.p7m';
  return {
    headers: [
      [
        'Content-Type',
        type === 'enveloped-data'
          ? `application/pkcs7-mime; smime-type=enveloped-data; name=${name}`
          : `application/pkcs7-signature; name=${name}`,
      ],
      ['Content-Transfer-Encoding', 'base64'],
      ['Content-Disposition', `attachment; filename=${name}`],
    ],
    body: bytesOf(base64Lines(data)),
  };
}

/** The message as S/MIME protects it: signed (detached), enveloped, or signed and then enveloped. */
export async function protectWithSmime(
  message: OutgoingMessage,
  how: Pick<Protection, 'encrypt' | 'sign'>,
  material: SmimeMaterial,
): Promise<Uint8Array> {
  let inner = entityBytes(contentEntity(message.content));
  let entity: MimeEntity | null = null;
  if (how.sign) {
    if (!material.signer) throw new CryptoError('no-key');
    const signature = await smimeSignDetached(inner, material.signer);
    entity = signedEntity(inner, pkcs7Part(signature, 'signed-data'), 'application/pkcs7-signature', 'sha-256');
    inner = entityBytes(entity);
  }
  if (how.encrypt) {
    const enveloped = await smimeEncrypt(inner, material.recipients);
    entity = pkcs7Part(enveloped, 'enveloped-data');
  }
  if (!entity) throw new CryptoError('unsupported', ['nothing-to-do']);
  return messageBytes(message.headers, entity);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
