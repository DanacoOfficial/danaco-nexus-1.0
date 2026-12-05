// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/local-blobs.ts
// Responsibility:   Implements local-blobs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Bytes of attachments and pictures that stay on this device while a message is written (ADR-0096). An encrypted
 * message must not send its attachments to the server as separate blobs: they would sit there readable until the blob
 * expires. So while encryption is chosen a file is kept here under a `local:` id, and goes to the server only inside
 * the encrypted message. When the person turns encryption off, the local files are uploaded the ordinary way before
 * the message is stored or sent (`release`).
 *
 * Files uploaded while encryption was off are remembered here too (`remember`), so that turning encryption on later
 * does not download them again; the blob already on the server is simply not used by the encrypted message (the
 * protocol of JMAP has no way to delete a blob, the server drops an unused one when it expires).
 */
export const LOCAL_PREFIX = 'local:';

/** What a file reference of the composer holds, whichever client makes it. */
export interface BlobRef {
  blobId: string;
  type: string;
  name: string;
  size: number;
}

export class LocalBlobs {
  private readonly bytes = new Map<string, Uint8Array>();
  /** Local files already uploaded by `release`, so that the next release reuses the blob and does not send it again. */
  private readonly released = new Map<string, BlobRef>();

  /** Keeps the bytes of a file that is not uploaded; the id stands in for a blob id. */
  add(data: Uint8Array): string {
    const id = `${LOCAL_PREFIX}${crypto.randomUUID()}`;
    this.bytes.set(id, data);
    return id;
  }

  /** Keeps the bytes of a file that was uploaded (by its blob id). */
  remember(blobId: string, data: Uint8Array): void {
    this.bytes.set(blobId, data);
  }

  isLocal(blobId: string): boolean {
    return blobId.startsWith(LOCAL_PREFIX);
  }

  get(blobId: string): Uint8Array | undefined {
    return this.bytes.get(blobId);
  }

  /** Whether any reference of the fields is a file that is only here. */
  hasLocal(fields: { attachments: readonly BlobRef[]; inlineImages?: readonly BlobRef[] | undefined }): boolean {
    return [...fields.attachments, ...(fields.inlineImages ?? [])].some((ref) => this.isLocal(ref.blobId));
  }

  /** `loadBlob` for the protector: the bytes kept here first, the server only for a blob never seen here. */
  loader(download: (blobId: string) => Promise<Uint8Array>): (blobId: string) => Promise<Uint8Array> {
    return async (blobId) => {
      const kept = this.bytes.get(blobId);
      if (kept) return kept;
      if (this.isLocal(blobId)) throw new Error('a local file is no longer available');
      return download(blobId);
    };
  }

  /**
   * Uploads the local files of the fields and returns the references with real blob ids; null when nothing is local.
   * Called before a message that is not encrypted is stored or sent.
   */
  async release<A extends BlobRef, I extends BlobRef>(
    fields: { attachments: readonly A[]; inlineImages?: readonly I[] | undefined },
    upload: (bytes: Uint8Array, name: string, type: string) => Promise<BlobRef>,
  ): Promise<{ attachments: A[]; inlineImages: I[] } | null> {
    if (!this.hasLocal(fields)) return null;
    const move = async <T extends BlobRef>(ref: T): Promise<T> => {
      if (!this.isLocal(ref.blobId)) return ref;
      const done = this.released.get(ref.blobId);
      if (done) return { ...ref, blobId: done.blobId, size: done.size };
      const data = this.bytes.get(ref.blobId);
      if (!data) throw new Error('a local file is no longer available');
      const uploaded = await upload(data, ref.name, ref.type);
      this.released.set(ref.blobId, uploaded);
      this.bytes.set(uploaded.blobId, data);
      return { ...ref, blobId: uploaded.blobId, size: uploaded.size };
    };
    return {
      attachments: await Promise.all(fields.attachments.map(move)),
      inlineImages: await Promise.all((fields.inlineImages ?? []).map(move)),
    };
  }

  /** Forgets every file (the window of the message closed). */
  clear(): void {
    this.bytes.clear();
    this.released.clear();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
