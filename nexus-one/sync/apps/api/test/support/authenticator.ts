import {
  createHash,
  createSign,
  generateKeyPairSync,
  randomBytes,
  type KeyObject,
} from 'node:crypto';
import { encode } from './cbor';

const b64u = (bytes: Uint8Array | Buffer) => Buffer.from(bytes).toString('base64url');
const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest();

/**
 * Software FIDO2 authenticator (ES256, "none" attestation) that produces the same
 * `PublicKeyCredential` JSON a browser returns, so the server-side verification runs unmodified.
 */
export class VirtualAuthenticator {
  private readonly credentials = new Map<
    string,
    { privateKey: KeyObject; userHandle: string; counter: number }
  >();

  constructor(
    private readonly rpId: string,
    private readonly origin: string,
    private readonly userVerified = true,
  ) {}

  private authData(
    credentialId: Buffer | undefined,
    publicKey: Uint8Array | undefined,
    counter: number,
  ): Buffer {
    // Flags: UP (0x01), UV (0x04), BE (0x08), BS (0x10), AT (0x40) when attested credential data follows.
    let flags = 0x01 | 0x08 | 0x10 | (this.userVerified ? 0x04 : 0);
    const parts: Buffer[] = [sha256(this.rpId)];
    if (credentialId && publicKey) flags |= 0x40;
    const counterBytes = Buffer.alloc(4);
    counterBytes.writeUInt32BE(counter);
    parts.push(Buffer.from([flags]), counterBytes);
    if (credentialId && publicKey) {
      const length = Buffer.alloc(2);
      length.writeUInt16BE(credentialId.length);
      parts.push(Buffer.alloc(16), length, credentialId, Buffer.from(publicKey));
    }
    return Buffer.concat(parts);
  }

  create(options: { challenge: string; user: { id: string } }) {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = publicKey.export({ format: 'jwk' });
    const cose = encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(jwk.x!, 'base64url')],
        [-3, Buffer.from(jwk.y!, 'base64url')],
      ]),
    );
    const credentialId = randomBytes(32);
    const clientDataJSON = Buffer.from(
      JSON.stringify({
        type: 'webauthn.create',
        challenge: options.challenge,
        origin: this.origin,
        crossOrigin: false,
      }),
    );
    const attestationObject = encode(
      new Map<string, string | Uint8Array | Map<number, number>>([
        ['fmt', 'none'],
        ['attStmt', new Map<number, number>()],
        ['authData', this.authData(credentialId, cose, 0)],
      ]),
    );
    const id = b64u(credentialId);
    this.credentials.set(id, { privateKey, userHandle: options.user.id, counter: 0 });
    return {
      id,
      rawId: id,
      type: 'public-key' as const,
      response: {
        clientDataJSON: b64u(clientDataJSON),
        attestationObject: b64u(attestationObject),
        transports: ['internal'],
      },
      clientExtensionResults: {},
      authenticatorAttachment: 'platform',
    };
  }

  get(options: { challenge: string }, credentialId?: string) {
    const id = credentialId ?? [...this.credentials.keys()][0]!;
    const credential = this.credentials.get(id)!;
    credential.counter += 1;
    const authenticatorData = this.authData(undefined, undefined, credential.counter);
    const clientDataJSON = Buffer.from(
      JSON.stringify({
        type: 'webauthn.get',
        challenge: options.challenge,
        origin: this.origin,
        crossOrigin: false,
      }),
    );
    const signer = createSign('SHA256');
    signer.update(Buffer.concat([authenticatorData, sha256(clientDataJSON)]));
    const signature = signer.sign(credential.privateKey);
    return {
      id,
      rawId: id,
      type: 'public-key' as const,
      response: {
        clientDataJSON: b64u(clientDataJSON),
        authenticatorData: b64u(authenticatorData),
        signature: b64u(signature),
        userHandle: credential.userHandle,
      },
      clientExtensionResults: {},
      authenticatorAttachment: 'platform',
    };
  }
}
